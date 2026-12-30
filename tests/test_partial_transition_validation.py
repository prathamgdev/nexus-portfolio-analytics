
import numpy as np
import pandas as pd
import pytest

from src.transition import TransitionEngine

from src.partial_transition import (
    PartialTransitionOptimizer
)


@pytest.fixture
def optimizer():

    rng = np.random.default_rng(42)

    returns = pd.DataFrame({
        "AAPL": rng.normal(
            0.0003, 0.015, 500
        ),
        "MSFT": rng.normal(
            0.0010, 0.012, 500
        ),
        "SPY": rng.normal(
            0.0007, 0.010, 500
        )
    })

    holdings = pd.DataFrame({
        "Ticker": ["AAPL", "MSFT"],
        "Market Value": [60000.0, 40000.0],
        "Cost Basis": [40000.0, 30000.0],
        "Holding Days": [800, 200]
    })

    engine = TransitionEngine(
        short_term_tax_rate=0.30,
        long_term_tax_rate=0.15,
        transaction_fee_rate=0.001,
        exit_charge_rate=0.005
    )

    return PartialTransitionOptimizer(
        returns,
        holdings,
        transition_engine=engine,
        risk_free_rate=0.04
    )


@pytest.fixture
def target_weights():

    return np.array([0.20, 0.30, 0.50])



def test_current_weights(optimizer):

    np.testing.assert_allclose(
        optimizer.current_weights,
        [0.60, 0.40, 0.0]
    )


def test_zero_transition(
    optimizer, target_weights
):

    weights = optimizer.interpolate_weights(
        0, target_weights
    )

    np.testing.assert_allclose(
        weights,
        optimizer.current_weights
    )


def test_full_transition(
    optimizer, target_weights
):

    weights = optimizer.interpolate_weights(
        1, target_weights
    )

    np.testing.assert_allclose(
        weights,
        target_weights
    )


def test_half_transition(
    optimizer, target_weights
):

    weights = optimizer.interpolate_weights(
        0.5, target_weights
    )

    np.testing.assert_allclose(
        weights,
        [0.40, 0.35, 0.25]
    )

    assert weights.sum() == pytest.approx(1)



def test_retain_costs(optimizer):

    costs = optimizer.calculate_costs(
        optimizer.current_weights
    )

    assert costs["Total Cost"] == (
        pytest.approx(0, abs=1e-7)
    )

    assert costs["Net Value"] == (
        pytest.approx(100000)
    )

    assert costs["Turnover"] == (
        pytest.approx(0, abs=1e-10)
    )


def test_cost_components(
    optimizer, target_weights
):

    costs = optimizer.calculate_costs(
        target_weights
    )

    expected = (
        costs["Tax"]
        + costs["Fees"]
        + costs["Exit Charges"]
    )

    assert costs["Total Cost"] == (
        pytest.approx(expected)
    )


def test_self_financing_budget(
    optimizer, target_weights
):

    costs = optimizer.calculate_costs(
        target_weights
    )

    assert (
        costs["Net Value"]
        + costs["Total Cost"]
    ) == pytest.approx(
        optimizer.initial_value,
        abs=1e-6
    )

    assert (
        costs["Sell Amount"]
        - costs["Buy Amount"]
    ) == pytest.approx(
        costs["Total Cost"],
        abs=1e-6
    )


def test_independent_cost_calculation(
    optimizer, target_weights
):

    costs = optimizer.calculate_costs(
        target_weights
    )

    net_value = costs["Net Value"]

    desired = net_value * target_weights

    trades = desired - np.array([
        60000, 40000, 0
    ])

    buys = np.maximum(trades, 0)

    sells = np.maximum(-trades, 0)

    expected_tax = (
        sells[0] / 60000 * 20000 * 0.15
        + sells[1] / 40000 * 10000 * 0.30
    )

    expected_fees = (
        buys.sum() + sells.sum()
    ) * 0.001

    expected_exit = sells.sum() * 0.005

    assert costs["Tax"] == (
        pytest.approx(expected_tax)
    )

    assert costs["Fees"] == (
        pytest.approx(expected_fees)
    )

    assert costs["Exit Charges"] == (
        pytest.approx(expected_exit)
    )

    assert costs["Total Cost"] == (
        pytest.approx(
            expected_tax
            + expected_fees
            + expected_exit
        )
    )


def test_turnover_calculation(
    optimizer, target_weights
):

    costs = optimizer.calculate_costs(
        target_weights
    )

    expected_turnover = (
        costs["Sell Amount"]
        / optimizer.initial_value
    )

    assert costs["Turnover"] == (
        pytest.approx(expected_turnover)
    )



def test_projected_wealth(
    optimizer, target_weights
):

    strategy = optimizer.evaluate_strategy(
        alpha=0.5,
        target_weights=target_weights,
        years=5,
        risk_aversion=3
    )

    expected_return = (
        strategy["Expected Return (%)"] / 100
    )

    expected_wealth = (
        strategy["Net Portfolio Value"]
        * (1 + expected_return) ** 5
    )

    assert strategy["Projected Wealth"] == (
        pytest.approx(expected_wealth)
    )


def test_objective_score(
    optimizer, target_weights
):

    strategy = optimizer.evaluate_strategy(
        alpha=0.5,
        target_weights=target_weights,
        years=5,
        risk_aversion=3
    )

    annual_return = (
        strategy["Expected Return (%)"] / 100
    )

    volatility = (
        strategy["Volatility (%)"] / 100
    )

    expected = (
        np.log(
            strategy["Net Portfolio Value"]
            / optimizer.initial_value
        )
        + 5 * (
            annual_return
            - 0.5 * 3 * volatility ** 2
        )
    )

    assert strategy["Objective Score"] == (
        pytest.approx(expected)
    )



def test_optimization_grid(
    optimizer, target_weights
):

    best, results = optimizer.optimize(
        target_weights,
        steps=21
    )

    assert len(results) == 21

    assert results.iloc[0][
        "Transition Fraction"
    ] == pytest.approx(0)

    assert results.iloc[-1][
        "Transition Fraction"
    ] == pytest.approx(1)

    assert 0 <= best[
        "Transition Fraction"
    ] <= 1


def test_turnover_constraint(
    optimizer, target_weights
):

    best, results = optimizer.optimize(
        target_weights,
        max_turnover=0.30,
        steps=51
    )

    assert best["Turnover (%)"] <= (
        30 + 1e-8
    )

    feasible = results[
        results["Turnover (%)"]
        <= 30 + 1e-8
    ]

    assert best["Objective Score"] == (
        pytest.approx(
            feasible["Objective Score"].max()
        )
    )


def test_zero_turnover_constraint(
    optimizer, target_weights
):

    best, _ = optimizer.optimize(
        target_weights,
        max_turnover=0,
        steps=21
    )

    assert best["Transition Fraction"] == (
        pytest.approx(0)
    )

    assert best["Transition Cost"] == (
        pytest.approx(0, abs=1e-7)
    )



@pytest.mark.parametrize(
    "alpha",
    [-0.1, 1.1]
)
def test_invalid_alpha(
    optimizer, target_weights, alpha
):

    with pytest.raises(ValueError):

        optimizer.interpolate_weights(
            alpha,
            target_weights
        )


@pytest.mark.parametrize(
    "weights",
    [
        [0.5, 0.5],
        [0.3, 0.3, 0.3],
        [-0.1, 0.6, 0.5],
        [np.nan, 0.5, 0.5],
    ]
)
def test_invalid_weights(
    optimizer, weights
):

    with pytest.raises(ValueError):

        optimizer.validate_weights(weights)


@pytest.mark.parametrize(
    "limit",
    [-0.1, 1.1]
)
def test_invalid_turnover_limit(
    optimizer, target_weights, limit
):

    with pytest.raises(ValueError):

        optimizer.optimize(
            target_weights,
            max_turnover=limit
        )


def test_invalid_steps(
    optimizer, target_weights
):

    with pytest.raises(ValueError):

        optimizer.optimize(
            target_weights,
            steps=1
        )
