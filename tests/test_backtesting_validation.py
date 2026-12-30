
import numpy as np
import pandas as pd
import pytest

from src.backtesting import BacktestingEngine



@pytest.fixture
def engine():

    return BacktestingEngine(
        initial_capital=100000,
        transaction_fee_rate=0.001,
        risk_free_rate=0.04
    )


@pytest.fixture
def sample_returns():

    return pd.DataFrame({
        "AAPL": [
            0.02, -0.01, 0.03,
            -0.02, 0.01, 0.015
        ],
        "MSFT": [
            0.01, -0.02, 0.02,
            -0.01, 0.005, 0.01
        ]
    }, index=pd.to_datetime([
        "2023-12-28",
        "2023-12-29",
        "2024-01-02",
        "2024-01-03",
        "2024-02-01",
        "2024-02-02"
    ]))


@pytest.fixture
def weights():

    return np.array([0.60, 0.40])



def test_train_test_split(
    engine, sample_returns
):

    train, test = engine.split_data(
        sample_returns,
        split_date="2024-01-01"
    )

    assert len(train) == 2
    assert len(test) == 4

    assert train.index.max() < test.index.min()

    assert train.index.intersection(
        test.index
    ).empty

    pd.testing.assert_frame_equal(
        pd.concat([train, test]),
        sample_returns
    )



def test_valid_weights(engine, weights):

    validated = engine.validate_weights(
        weights, 2
    )

    np.testing.assert_allclose(
        validated, weights
    )

    assert validated.sum() == pytest.approx(1)



def test_buy_and_hold(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="none"
    )

    initial_positions = 100000 * weights

    asset_growth = np.cumprod(
        1 + sample_returns.to_numpy(),
        axis=0
    )

    expected_values = (
        asset_growth * initial_positions
    ).sum(axis=1)

    np.testing.assert_allclose(
        results["Portfolio Value"],
        expected_values,
        rtol=1e-9
    )

    assert report["Final Portfolio Value"] == (
        pytest.approx(expected_values[-1])
    )



def test_no_rebalancing_fees(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="none"
    )

    assert report["Rebalancing Fees"] == 0

    assert report["Total Costs"] == 0

    assert (
        results["Rebalancing Fee"] == 0
    ).all()



def test_rebalance_budget(engine):

    positions = np.array([
        70000.0, 30000.0
    ])

    target_weights = np.array([
        0.50, 0.50
    ])

    new_positions, fees = engine.rebalance(
        positions,
        target_weights
    )

    assert fees == pytest.approx(40)

    assert new_positions.sum() == (
        pytest.approx(99960)
    )

    np.testing.assert_allclose(
        new_positions,
        [49980, 49980]
    )

    assert (
        new_positions.sum() + fees
    ) == pytest.approx(
        positions.sum()
    )



def test_already_balanced(engine):

    positions = np.array([
        60000.0, 40000.0
    ])

    target_weights = np.array([
        0.60, 0.40
    ])

    new_positions, fees = engine.rebalance(
        positions,
        target_weights
    )

    assert fees == pytest.approx(
        0, abs=1e-8
    )

    np.testing.assert_allclose(
        new_positions,
        positions
    )



def test_zero_transaction_fee():

    engine = BacktestingEngine(
        initial_capital=100000,
        transaction_fee_rate=0
    )

    positions = np.array([
        70000.0, 30000.0
    ])

    target_weights = np.array([
        0.50, 0.50
    ])

    new_positions, fees = engine.rebalance(
        positions,
        target_weights
    )

    assert fees == pytest.approx(0)

    np.testing.assert_allclose(
    np.asarray(new_positions, dtype=float),
    np.array([50000.0, 50000.0])
)

def test_monthly_rebalancing(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="monthly"
    )

    rebalance_dates = results.index[
        results["Rebalancing Fee"] > 1e-8
    ]

    expected_dates = pd.to_datetime([
        "2024-01-02",
        "2024-02-01"
    ])

    assert list(rebalance_dates) == (
        list(expected_dates)
    )

    assert report["Rebalancing Fees"] > 0



def test_quarterly_rebalancing(
    engine, sample_returns, weights
):

    results, _ = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="quarterly"
    )

    rebalance_dates = results.index[
        results["Rebalancing Fee"] > 1e-8
    ]

    assert list(rebalance_dates) == [
        pd.Timestamp("2024-01-02")
    ]



def test_annual_rebalancing(
    engine, sample_returns, weights
):

    results, _ = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="annual"
    )

    rebalance_dates = results.index[
        results["Rebalancing Fee"] > 1e-8
    ]

    assert list(rebalance_dates) == [
        pd.Timestamp("2024-01-02")
    ]



def test_initial_transition_cost(
    engine, sample_returns, weights
):

    cost = 5000

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="none",
        initial_transition_cost=cost
    )

    expected_first_value = (
        (100000 - cost)
        * weights
        * (1 + sample_returns.iloc[0].to_numpy())
    ).sum()

    assert results.iloc[0][
        "Portfolio Value"
    ] == pytest.approx(
        expected_first_value
    )

    assert report[
        "Initial Transition Cost"
    ] == cost

    assert report["Total Costs"] == cost



def test_daily_return_accounting(
    engine, sample_returns, weights
):

    results, _ = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="monthly",
        initial_transition_cost=5000
    )

    values = results[
        "Portfolio Value"
    ].to_numpy()

    previous_values = np.concatenate(
        ([100000], values[:-1])
    )

    expected = (
        values / previous_values - 1
    )

    np.testing.assert_allclose(
        results["Daily Return"],
        expected,
        atol=1e-10
    )



def test_cumulative_return(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="monthly"
    )

    expected = (
        np.cumprod(
            1 + results["Daily Return"].to_numpy()
        ) - 1
    )

    np.testing.assert_allclose(
        results["Cumulative Return"],
        expected,
        atol=1e-10
    )

    assert report["Total Return (%)"] == (
        pytest.approx(expected[-1] * 100)
    )



def test_maximum_drawdown(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        initial_transition_cost=5000
    )

    values = np.concatenate((
        [100000],
        results["Portfolio Value"].to_numpy()
    ))

    peaks = np.maximum.accumulate(values)

    expected = (
        values / peaks - 1
    )[1:]

    np.testing.assert_allclose(
        results["Drawdown"],
        expected,
        atol=1e-10
    )

    assert report["Maximum Drawdown (%)"] == (
        pytest.approx(expected.min() * 100)
    )



def test_total_cost_accounting(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights,
        rebalance_frequency="monthly",
        initial_transition_cost=2500
    )

    fees = results["Rebalancing Fee"].sum()

    assert report["Rebalancing Fees"] == (
        pytest.approx(fees)
    )

    assert report["Total Costs"] == (
        pytest.approx(2500 + fees)
    )



def test_annualized_volatility(
    engine, sample_returns, weights
):

    results, report = engine.run(
        sample_returns,
        weights
    )

    expected = (
        results["Daily Return"].std(ddof=1)
        * np.sqrt(252)
        * 100
    )

    assert report[
        "Annualized Volatility (%)"
    ] == pytest.approx(expected)



def test_no_future_return_leakage(
    engine, sample_returns, weights
):

    original, _ = engine.run(
        sample_returns,
        weights
    )

    modified_returns = sample_returns.copy()

    # Change only the final day's returns.
    modified_returns.iloc[-1] = [
        0.50, -0.40
    ]

    modified, _ = engine.run(
        modified_returns,
        weights
    )

    # Earlier results must remain unchanged.
    pd.testing.assert_frame_equal(
        original.iloc[:-1],
        modified.iloc[:-1]
    )

    assert original.iloc[-1][
        "Portfolio Value"
    ] != pytest.approx(
        modified.iloc[-1]["Portfolio Value"]
    )



def test_date_sorting(
    engine, sample_returns, weights
):

    shuffled = sample_returns.sample(
        frac=1,
        random_state=42
    )

    results, _ = engine.run(
        shuffled,
        weights
    )

    expected, _ = engine.run(
        sample_returns,
        weights
    )

    assert results.index.is_monotonic_increasing

    pd.testing.assert_frame_equal(
        results,
        expected
    )



@pytest.mark.parametrize(
    "invalid_weights",
    [
        [0.5, 0.3],
        [-0.2, 1.2],
        [np.nan, 1.0],
        [1.0],
    ]
)
def test_invalid_weights(
    engine, sample_returns, invalid_weights
):

    with pytest.raises(ValueError):

        engine.run(
            sample_returns,
            invalid_weights
        )



@pytest.mark.parametrize(
    "invalid_return",
    [np.nan, np.inf, -1.01]
)
def test_invalid_returns(
    engine, sample_returns, weights,
    invalid_return
):

    invalid = sample_returns.copy()

    invalid.iloc[0, 0] = invalid_return

    with pytest.raises(ValueError):

        engine.run(invalid, weights)



@pytest.mark.parametrize(
    "capital",
    [0, -1000, np.nan, np.inf]
)
def test_invalid_initial_capital(capital):

    with pytest.raises(ValueError):

        BacktestingEngine(
            initial_capital=capital
        )



@pytest.mark.parametrize(
    "fee",
    [-0.01, 1.0, 1.1]
)
def test_invalid_transaction_fee(fee):

    with pytest.raises(ValueError):

        BacktestingEngine(
            transaction_fee_rate=fee
        )



@pytest.mark.parametrize(
    "cost",
    [-100, 100000, 150000]
)
def test_invalid_transition_cost(
    engine, sample_returns, weights, cost
):

    with pytest.raises(ValueError):

        engine.run(
            sample_returns,
            weights,
            initial_transition_cost=cost
        )



def test_invalid_frequency(
    engine, sample_returns, weights
):

    with pytest.raises(
        ValueError,
        match="Invalid rebalancing frequency"
    ):

        engine.run(
            sample_returns,
            weights,
            rebalance_frequency="weekly"
        )



def test_insufficient_returns(
    engine, sample_returns, weights
):

    with pytest.raises(ValueError):

        engine.run(
            sample_returns.iloc[:1],
            weights
        )



def test_insufficient_split_data(
    engine, sample_returns
):

    with pytest.raises(ValueError):

        engine.split_data(
            sample_returns,
            split_date="2020-01-01"
        )
