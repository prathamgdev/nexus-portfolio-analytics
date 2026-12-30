
import numpy as np
import pandas as pd
import pytest

from src.simulation import (
    MonteCarloEngine,
    StressTestingEngine
)



@pytest.fixture
def historical_returns():

    rng = np.random.default_rng(42)

    return pd.DataFrame({
        "AAPL": rng.normal(0.001, 0.02, 500),
        "MSFT": rng.normal(0.0008, 0.015, 500),
        "SPY": rng.normal(0.0006, 0.01, 500)
    })


@pytest.fixture
def engine(historical_returns):

    return MonteCarloEngine(
        historical_returns,
        seed=42
    )


@pytest.fixture
def weights():

    return np.array([0.40, 0.35, 0.25])


@pytest.fixture
def scenarios(engine):

    return engine.generate_market_scenarios(
        years=2,
        simulations=1000
    )


@pytest.fixture
def stress_engine():

    return StressTestingEngine(
        ["AAPL", "MSFT", "SPY"]
    )



def test_annual_mean(
    engine, historical_returns
):

    expected = np.log1p(
        historical_returns.to_numpy()
    ).mean(axis=0) * 252

    np.testing.assert_allclose(
        engine.annual_mean,
        expected
    )


def test_annual_covariance(
    engine, historical_returns
):

    expected = np.cov(
        np.log1p(
            historical_returns.to_numpy()
        ),
        rowvar=False,
        ddof=1
    ) * 252

    np.testing.assert_allclose(
        engine.annual_covariance,
        expected
    )


def test_covariance_positive_semidefinite(
    engine
):

    eigenvalues = np.linalg.eigvalsh(
        engine.annual_covariance
    )

    assert np.all(eigenvalues >= -1e-10)


def test_scenario_dimensions(scenarios):

    assert scenarios.shape == (
        1000, 24, 3
    )


def test_scenario_validity(scenarios):

    assert np.isfinite(scenarios).all()

    assert (scenarios > -1).all()


def test_reproducibility(engine):

    first = engine.generate_market_scenarios(
        years=2,
        simulations=1000
    )

    second = engine.generate_market_scenarios(
        years=2,
        simulations=1000
    )

    np.testing.assert_array_equal(
        first, second
    )


def test_different_seeds(
    engine, historical_returns
):

    other = MonteCarloEngine(
        historical_returns,
        seed=100
    )

    first = engine.generate_market_scenarios(
        years=1,
        simulations=100
    )

    second = other.generate_market_scenarios(
        years=1,
        simulations=100
    )

    assert not np.array_equal(
        first, second
    )


def test_simulated_market_distribution(engine):

    scenarios = engine.generate_market_scenarios(
        years=1,
        simulations=10000
    )

    monthly_logs = np.log1p(
        scenarios
    ).reshape(-1, engine.n_assets)

    observed_mean = monthly_logs.mean(axis=0)

    observed_covariance = np.cov(
        monthly_logs,
        rowvar=False
    )

    expected_mean = engine.annual_mean / 12

    expected_covariance = (
        engine.annual_covariance / 12
    )

    standard_error = np.sqrt(
        np.diag(expected_covariance)
        / len(monthly_logs)
    )

    assert np.all(
        np.abs(observed_mean - expected_mean)
        <= 6 * standard_error
    )

    np.testing.assert_allclose(
        observed_covariance,
        expected_covariance,
        rtol=0.05,
        atol=0.0001
    )



def test_wealth_path_dimensions(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios, weights
    )

    assert paths.shape == (1000, 25)


def test_initial_value(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000
    )

    np.testing.assert_allclose(
        paths[:, 0],
        100000
    )


def test_transition_cost(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000,
        transition_cost=5000
    )

    np.testing.assert_allclose(
        paths[:, 0],
        95000
    )


def test_zero_market_returns(engine, weights):

    scenarios = np.zeros((10, 12, 3))

    paths = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000,
        transition_cost=2000
    )

    np.testing.assert_allclose(
        paths,
        98000
    )


def test_constant_positive_returns(
    engine, weights
):

    scenarios = np.full(
        (10, 12, 3),
        0.01
    )

    paths = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000
    )

    expected = 100000 * 1.01 ** 12

    np.testing.assert_allclose(
        paths[:, -1],
        expected
    )


def test_constant_negative_returns(
    engine, weights
):

    scenarios = np.full(
        (10, 12, 3),
        -0.02
    )

    paths = engine.simulate_portfolio(
        scenarios,
        weights
    )

    expected = 100000 * 0.98 ** 12

    np.testing.assert_allclose(
        paths[:, -1],
        expected
    )


def test_weighted_portfolio_compounding(
    engine, weights
):

    scenarios = np.array([
        [
            [0.10, -0.05, 0.02],
            [-0.02, 0.03, 0.01]
        ]
    ])

    paths = engine.simulate_portfolio(
        scenarios,
        weights
    )

    first_return = (
        0.40 * 0.10
        + 0.35 * -0.05
        + 0.25 * 0.02
    )

    second_return = (
        0.40 * -0.02
        + 0.35 * 0.03
        + 0.25 * 0.01
    )

    expected = [
        100000,
        100000 * (1 + first_return),
        100000
        * (1 + first_return)
        * (1 + second_return)
    ]

    np.testing.assert_allclose(
        paths[0],
        expected
    )


def test_transition_cost_scaling(
    engine, scenarios, weights
):

    retain = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000
    )

    switched = engine.simulate_portfolio(
        scenarios,
        weights,
        initial_value=100000,
        transition_cost=5000
    )

    np.testing.assert_allclose(
        switched,
        retain * 0.95
    )



@pytest.fixture
def known_paths():

    terminal = np.array([
        80000,
        90000,
        100000,
        120000,
        150000
    ])

    return np.column_stack([
        np.full(5, 100000),
        terminal
    ])


def test_mean_terminal_wealth(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths
    )

    assert report[
        "Mean Terminal Wealth"
    ] == pytest.approx(108000)


def test_median_terminal_wealth(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths
    )

    assert report[
        "Median Terminal Wealth"
    ] == pytest.approx(100000)


def test_terminal_percentiles(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths
    )

    assert report[
        "5th Percentile Wealth"
    ] == pytest.approx(82000)

    assert report[
        "95th Percentile Wealth"
    ] == pytest.approx(144000)


def test_probability_of_loss(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths,
        initial_value=100000
    )

    assert report[
        "Probability of Loss (%)"
    ] == pytest.approx(40)


def test_probability_of_goal(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths,
        goal=120000
    )

    assert report[
        "Probability of Reaching Goal (%)"
    ] == pytest.approx(40)


def test_value_at_risk(engine, known_paths):

    report = engine.generate_report(
        known_paths
    )

    assert report[
        "Terminal VaR 95% ($)"
    ] == pytest.approx(18000)


def test_expected_shortfall(
    engine, known_paths
):

    report = engine.generate_report(
        known_paths
    )

    assert report[
        "Terminal Expected Shortfall ($)"
    ] == pytest.approx(20000)

    assert (
        report["Terminal Expected Shortfall ($)"]
        >= report["Terminal VaR 95% ($)"]
    )


def test_negative_var_when_all_paths_profit(
    engine
):

    paths = np.array([
        [100000, 120000],
        [100000, 130000],
        [100000, 150000]
    ])

    report = engine.generate_report(paths)

    assert report[
        "Terminal VaR 95% ($)"
    ] < 0

    assert report[
        "Probability of Loss (%)"
    ] == 0



def test_percentile_path_structure(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios, weights
    )

    percentiles = engine.percentile_paths(
        paths
    )

    assert len(percentiles) == 25

    assert list(percentiles.columns) == [
        "Year",
        "P5",
        "P25",
        "Median",
        "P75",
        "P95"
    ]

    assert percentiles.iloc[0][
        "Year"
    ] == 0

    assert percentiles.iloc[-1][
        "Year"
    ] == 2


def test_percentile_ordering(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios, weights
    )

    percentiles = engine.percentile_paths(
        paths
    )

    values = percentiles[
        ["P5", "P25", "Median", "P75", "P95"]
    ].to_numpy()

    assert np.all(
        np.diff(values, axis=1) >= -1e-8
    )


def test_percentile_report_consistency(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios, weights
    )

    report = engine.generate_report(paths)

    percentiles = engine.percentile_paths(
        paths
    )

    final = percentiles.iloc[-1]

    assert final["Median"] == pytest.approx(
        report["Median Terminal Wealth"]
    )

    assert final["P5"] == pytest.approx(
        report["5th Percentile Wealth"]
    )

    assert final["P95"] == pytest.approx(
        report["95th Percentile Wealth"]
    )



def test_probability_of_outperformance(engine):

    strategy = np.array([
        [100000, 120000],
        [100000, 90000],
        [100000, 150000],
        [100000, 110000]
    ])

    benchmark = np.array([
        [100000, 110000],
        [100000, 100000],
        [100000, 140000],
        [100000, 110000]
    ])

    probability = (
        engine.probability_of_outperformance(
            strategy, benchmark
        )
    )

    # Two wins, one loss and one tie.

    assert probability == pytest.approx(50)


def test_identical_strategy_outperformance(
    engine, scenarios, weights
):

    paths = engine.simulate_portfolio(
        scenarios, weights
    )

    assert (
        engine.probability_of_outperformance(
            paths, paths
        ) == 0
    )



def test_market_shock(
    stress_engine, weights
):

    result = stress_engine.evaluate_shock(
        weights,
        {
            "AAPL": -0.30,
            "MSFT": -0.20,
            "SPY": -0.10
        },
        portfolio_value=100000
    )

    assert result[
        "Portfolio Impact (%)"
    ] == pytest.approx(-21.5)

    assert result[
        "Profit/Loss ($)"
    ] == pytest.approx(-21500)

    assert result[
        "Post-Shock Value ($)"
    ] == pytest.approx(78500)


def test_positive_market_shock(
    stress_engine, weights
):

    result = stress_engine.evaluate_shock(
        weights,
        {
            "AAPL": 0.10,
            "MSFT": 0.10,
            "SPY": 0.10
        }
    )

    assert result[
        "Portfolio Impact (%)"
    ] == pytest.approx(10)

    assert result[
        "Post-Shock Value ($)"
    ] == pytest.approx(110000)


def test_zero_market_shock(
    stress_engine, weights
):

    result = stress_engine.evaluate_shock(
        weights,
        {
            "AAPL": 0,
            "MSFT": 0,
            "SPY": 0
        }
    )

    assert result[
        "Profit/Loss ($)"
    ] == 0

    assert result[
        "Post-Shock Value ($)"
    ] == pytest.approx(100000)


def test_multiple_stress_scenarios(
    stress_engine, weights
):

    scenarios = {
        "Market Crash": {
            "AAPL": -0.30,
            "MSFT": -0.25,
            "SPY": -0.20
        },
        "Market Rally": {
            "AAPL": 0.20,
            "MSFT": 0.15,
            "SPY": 0.10
        }
    }

    results = stress_engine.run_stress_tests(
        weights,
        scenarios
    )

    assert len(results) == 2

    assert list(results.index) == [
        "Market Crash",
        "Market Rally"
    ]

    assert results.loc[
        "Market Crash",
        "Portfolio Impact (%)"
    ] < 0

    assert results.loc[
        "Market Rally",
        "Portfolio Impact (%)"
    ] > 0



@pytest.mark.parametrize(
    "invalid_weights",
    [
        [0.5, 0.5],
        [-0.1, 0.6, 0.5],
        [0.2, 0.2, 0.2],
        [np.nan, 0.5, 0.5]
    ]
)
def test_invalid_weights(
    engine, invalid_weights
):

    with pytest.raises(ValueError):

        engine.validate_weights(
            invalid_weights
        )


@pytest.mark.parametrize(
    "years",
    [0, -1, 1.5]
)
def test_invalid_years(engine, years):

    with pytest.raises(ValueError):

        engine.generate_market_scenarios(
            years=years
        )


@pytest.mark.parametrize(
    "simulations",
    [0, 1, -10, 2.5]
)
def test_invalid_simulation_count(
    engine, simulations
):

    with pytest.raises(ValueError):

        engine.generate_market_scenarios(
            simulations=simulations
        )


@pytest.mark.parametrize(
    "initial_value",
    [0, -1000, np.nan, np.inf]
)
def test_invalid_initial_value(
    engine, scenarios, weights,
    initial_value
):

    with pytest.raises(ValueError):

        engine.simulate_portfolio(
            scenarios,
            weights,
            initial_value=initial_value
        )


@pytest.mark.parametrize(
    "cost",
    [-100, 100000, 150000]
)
def test_invalid_transition_cost(
    engine, scenarios, weights, cost
):

    with pytest.raises(ValueError):

        engine.simulate_portfolio(
            scenarios,
            weights,
            transition_cost=cost
        )


def test_invalid_scenario_dimensions(
    engine, weights
):

    with pytest.raises(ValueError):

        engine.simulate_portfolio(
            np.zeros((100, 12)),
            weights
        )


@pytest.mark.parametrize(
    "invalid_return",
    [np.nan, np.inf, -1.0, -1.1]
)
def test_invalid_historical_returns(
    historical_returns, invalid_return
):

    invalid = historical_returns.copy()

    invalid.iloc[0, 0] = invalid_return

    with pytest.raises(ValueError):

        MonteCarloEngine(invalid)


def test_insufficient_historical_data(
    historical_returns
):

    with pytest.raises(ValueError):

        MonteCarloEngine(
            historical_returns.iloc[:1]
        )


def test_invalid_comparison_dimensions(engine):

    with pytest.raises(ValueError):

        engine.probability_of_outperformance(
            np.zeros((10, 12)),
            np.zeros((20, 12))
        )


def test_invalid_market_shock(
    stress_engine, weights
):

    with pytest.raises(ValueError):

        stress_engine.evaluate_shock(
            weights,
            {
                "AAPL": -1.5,
                "MSFT": -0.20,
                "SPY": -0.10
            }
        )
