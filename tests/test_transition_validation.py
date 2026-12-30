
import numpy as np
import pandas as pd
import pytest

from src.transition import TransitionEngine


@pytest.fixture
def engine():

    return TransitionEngine(
        short_term_tax_rate=0.30,
        long_term_tax_rate=0.15,
        transaction_fee_rate=0.001,
        exit_charge_rate=0.005
    )


@pytest.fixture
def holdings():

    return pd.DataFrame({
        "Ticker": ["AAPL", "MSFT"],
        "Market Value": [60000.0, 40000.0],
        "Cost Basis": [40000.0, 30000.0],
        "Holding Days": [800, 200]
    })



def test_short_term_tax(engine):

    tax = engine.calculate_capital_gains_tax(
        market_value=10000,
        cost_basis=6000,
        holding_days=200
    )

    assert tax == pytest.approx(1200)


def test_long_term_tax(engine):

    tax = engine.calculate_capital_gains_tax(
        market_value=10000,
        cost_basis=6000,
        holding_days=800
    )

    assert tax == pytest.approx(600)


def test_partial_sale_tax(engine):

    tax = engine.calculate_capital_gains_tax(
        market_value=10000,
        cost_basis=6000,
        holding_days=800,
        sell_fraction=0.25
    )

    assert tax == pytest.approx(150)


def test_capital_loss(engine):

    tax = engine.calculate_capital_gains_tax(
        market_value=6000,
        cost_basis=10000,
        holding_days=800
    )

    assert tax == 0


def test_zero_sale(engine):

    tax = engine.calculate_capital_gains_tax(
        market_value=10000,
        cost_basis=6000,
        holding_days=800,
        sell_fraction=0
    )

    assert tax == 0


@pytest.mark.parametrize(
    "days, expected_tax",
    [(365, 1200), (366, 600)]
)
def test_holding_period_boundary(
    engine, days, expected_tax
):

    tax = engine.calculate_capital_gains_tax(
        market_value=10000,
        cost_basis=6000,
        holding_days=days
    )

    assert tax == pytest.approx(expected_tax)



def test_retain_portfolio(engine, holdings):

    result = engine.calculate_transition_costs(
        holdings,
        {"AAPL": 0.60, "MSFT": 0.40}
    )

    assert result["Capital Gains Tax"] == 0

    assert result["Transaction Fees"] == 0

    assert result["Exit Charges"] == 0

    assert result["Total Transition Cost"] == 0

    assert result["Turnover (%)"] == 0

    assert result["Net Portfolio Value"] == (
        pytest.approx(100000)
    )


def test_full_transition_costs(
    engine, holdings
):

    result = engine.calculate_transition_costs(
        holdings,
        {"SPY": 1.0}
    )

    # AAPL tax: 20000 * 15% = 3000
    # MSFT tax: 10000 * 30% = 3000
    # Fees: 200000 * 0.1% = 200
    # Exit charges: 100000 * 0.5% = 500

    assert result["Capital Gains Tax"] == (
        pytest.approx(6000)
    )

    assert result["Transaction Fees"] == (
        pytest.approx(200)
    )

    assert result["Exit Charges"] == (
        pytest.approx(500)
    )

    assert result["Total Transition Cost"] == (
        pytest.approx(6700)
    )

    assert result["Net Portfolio Value"] == (
        pytest.approx(93300)
    )

    assert result["Transition Cost (%)"] == (
        pytest.approx(6.7)
    )

    assert result["Turnover (%)"] == (
        pytest.approx(100)
    )


def test_partial_transition_costs(
    engine, holdings
):

    result = engine.calculate_transition_costs(
        holdings,
        {"AAPL": 0.30, "MSFT": 0.70}
    )

    # Sell 30000 AAPL and buy 30000 MSFT.
    # Realized gain = 10000
    # Tax = 1500
    # Fees = 60
    # Exit charges = 150

    assert result["Capital Gains Tax"] == (
        pytest.approx(1500)
    )

    assert result["Transaction Fees"] == (
        pytest.approx(60)
    )

    assert result["Exit Charges"] == (
        pytest.approx(150)
    )

    assert result["Total Transition Cost"] == (
        pytest.approx(1710)
    )

    assert result["Net Portfolio Value"] == (
        pytest.approx(98290)
    )

    assert result["Turnover (%)"] == (
        pytest.approx(30)
    )


def test_trade_details(engine, holdings):

    result = engine.calculate_transition_costs(
        holdings,
        {"AAPL": 0.30, "MSFT": 0.70}
    )

    trades = result["Trade Details"].set_index(
        "Ticker"
    )

    assert trades.loc["AAPL", "Action"] == "SELL"

    assert trades.loc["MSFT", "Action"] == "BUY"

    assert trades.loc[
        "AAPL", "Trade Amount"
    ] == pytest.approx(30000)

    assert trades.loc[
        "MSFT", "Trade Amount"
    ] == pytest.approx(30000)



def test_break_even_accuracy(engine):

    years = engine.calculate_break_even(
        initial_value=100000,
        transition_cost=5000,
        current_return=0.06,
        proposed_return=0.10
    )

    assert years > 0

    retain = 100000 * (1.06 ** years)

    switch = 95000 * (1.10 ** years)

    assert retain == pytest.approx(
        switch, rel=1e-9
    )


def test_immediate_break_even(engine):

    years = engine.calculate_break_even(
        initial_value=100000,
        transition_cost=0,
        current_return=0.06,
        proposed_return=0.10
    )

    assert years == 0


def test_unreachable_break_even(engine):

    years = engine.calculate_break_even(
        initial_value=100000,
        transition_cost=5000,
        current_return=0.10,
        proposed_return=0.06
    )

    assert np.isinf(years)



def test_wealth_projection(engine):

    projection = engine.project_wealth(
        initial_value=100000,
        transition_cost=5000,
        current_return=0.06,
        proposed_return=0.10,
        years=10
    )

    assert len(projection) == 11

    assert projection.iloc[0][
        "Retain Portfolio"
    ] == pytest.approx(100000)

    assert projection.iloc[0][
        "Switch Portfolio"
    ] == pytest.approx(95000)

    assert projection.iloc[-1][
        "Retain Portfolio"
    ] == pytest.approx(
        100000 * 1.06 ** 10
    )

    assert projection.iloc[-1][
        "Switch Portfolio"
    ] == pytest.approx(
        95000 * 1.10 ** 10
    )

    np.testing.assert_allclose(
        projection["Difference"],
        projection["Switch Portfolio"]
        - projection["Retain Portfolio"]
    )



@pytest.mark.parametrize(
    "fraction",
    [-0.1, 1.1]
)
def test_invalid_sell_fraction(
    engine, fraction
):

    with pytest.raises(ValueError):

        engine.calculate_capital_gains_tax(
            10000,
            6000,
            800,
            fraction
        )


@pytest.mark.parametrize(
    "weights",
    [
        {"AAPL": 0.5, "MSFT": 0.3},
        {"AAPL": -0.2, "MSFT": 1.2},
        {"AAPL": np.nan, "MSFT": 1.0},
    ]
)
def test_invalid_target_weights(
    engine, holdings, weights
):

    with pytest.raises(ValueError):

        engine.calculate_transition_costs(
            holdings,
            weights
        )


def test_duplicate_tickers(engine, holdings):

    duplicate = pd.concat(
        [holdings, holdings.iloc[[0]]],
        ignore_index=True
    )

    with pytest.raises(
        ValueError,
        match="Duplicate tickers"
    ):

        engine.calculate_transition_costs(
            duplicate,
            {"AAPL": 1.0}
        )


@pytest.mark.parametrize(
    "rate",
    [-0.01, 1.01]
)
def test_invalid_tax_rate(rate):

    with pytest.raises(ValueError):

        TransitionEngine(
            short_term_tax_rate=rate
        )
