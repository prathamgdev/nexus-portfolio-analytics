
import numpy as np
import pandas as pd
import pytest

from src.benchmark import BenchmarkAnalytics


@pytest.fixture
def engine():
    return BenchmarkAnalytics(
        risk_free_rate=0.04,
        trading_days=252
    )


@pytest.fixture
def sample_returns():

    dates = pd.bdate_range(
        "2024-01-01",
        periods=6
    )

    portfolio = pd.Series(
        [0.02, -0.01, 0.03, -0.02, 0.01, 0.015],
        index=dates
    )

    benchmark = pd.Series(
        [0.01, -0.02, 0.02, -0.01, 0.005, 0.01],
        index=dates
    )

    return portfolio, benchmark



def test_total_return(engine, sample_returns):

    portfolio, _ = sample_returns

    expected = np.prod(1 + portfolio) - 1

    assert engine.total_return(
        portfolio
    ) == pytest.approx(expected)


def test_annualized_return(engine, sample_returns):

    portfolio, _ = sample_returns

    expected = (
        np.prod(1 + portfolio)
        ** (252 / len(portfolio))
    ) - 1

    assert engine.annualized_return(
        portfolio
    ) == pytest.approx(expected)


def test_annualized_volatility(engine, sample_returns):

    portfolio, _ = sample_returns

    expected = (
        np.std(portfolio, ddof=1)
        * np.sqrt(252)
    )

    assert engine.annualized_volatility(
        portfolio
    ) == pytest.approx(expected)



def test_beta(engine, sample_returns):

    portfolio, benchmark = sample_returns

    expected = (
        np.cov(portfolio, benchmark)[0, 1]
        / np.var(benchmark, ddof=1)
    )

    assert engine.beta(
        portfolio, benchmark
    ) == pytest.approx(expected)


def test_alpha(engine, sample_returns):

    portfolio, benchmark = sample_returns

    beta = engine.beta(portfolio, benchmark)

    assert beta is not None

    daily_rf = 1.04 ** (1 / 252) - 1

    expected = 252 * (
        portfolio.mean() - daily_rf
        - beta * (benchmark.mean() - daily_rf)
    )

    assert engine.alpha(
        portfolio, benchmark
    ) == pytest.approx(expected)


def test_tracking_error(engine, sample_returns):

    portfolio, benchmark = sample_returns

    expected = (
        np.std(portfolio - benchmark, ddof=1)
        * np.sqrt(252)
    )

    assert engine.tracking_error(
        portfolio, benchmark
    ) == pytest.approx(expected)


def test_information_ratio(engine, sample_returns):

    portfolio, benchmark = sample_returns

    active = portfolio - benchmark

    expected = (
        active.mean() * 252
        / (active.std(ddof=1) * np.sqrt(252))
    )

    assert engine.information_ratio(
        portfolio, benchmark
    ) == pytest.approx(expected)


def test_correlation(engine, sample_returns):

    portfolio, benchmark = sample_returns

    expected = np.corrcoef(
        portfolio, benchmark
    )[0, 1]

    assert engine.correlation(
        portfolio, benchmark
    ) == pytest.approx(expected)


def test_maximum_drawdown(engine):

    returns = pd.Series([
        -0.10,
        0.20,
        -0.25,
        0.10
    ])

    assert engine.maximum_drawdown(
        returns
    ) == pytest.approx(-0.25)


def test_initial_loss_drawdown(engine):

    returns = pd.Series([-0.10, 0.05])

    assert engine.maximum_drawdown(
        returns
    ) == pytest.approx(-0.10)



def test_identical_returns(engine, sample_returns):

    portfolio, _ = sample_returns

    result = engine.analyze(
        portfolio,
        portfolio
    )

    report = result["report"]

    assert report["Beta"] == pytest.approx(1)

    assert report["Alpha (%)"] == pytest.approx(0)

    assert report["Tracking Error (%)"] == pytest.approx(0)

    assert report["Excess Return (%)"] == pytest.approx(0)

    assert report["Information Ratio"] is None

    assert report["Correlation"] == pytest.approx(1)

    assert report["Outperformance Rate (%)"] == 0

    assert report["Underperformance Rate (%)"] == 0



def test_constant_benchmark(engine, sample_returns):

    portfolio, _ = sample_returns

    benchmark = pd.Series(
        0.01,
        index=portfolio.index
    )

    assert engine.beta(
        portfolio, benchmark
    ) is None

    assert engine.alpha(
        portfolio, benchmark
    ) is None

    assert engine.correlation(
        portfolio, benchmark
    ) is None


def test_constant_active_return(engine, sample_returns):

    _, benchmark = sample_returns

    portfolio = benchmark + 0.005

    assert engine.tracking_error(
        portfolio, benchmark
    ) == pytest.approx(0, abs=1e-12)

    assert engine.information_ratio(
        portfolio, benchmark
    ) is None



def test_final_wealth(engine, sample_returns):

    portfolio, benchmark = sample_returns

    result = engine.analyze(
        portfolio,
        benchmark,
        initial_capital=100000
    )

    report = result["report"]

    assert report["Portfolio Final Value"] == pytest.approx(
        100000 * np.prod(1 + portfolio)
    )

    assert report["Benchmark Final Value"] == pytest.approx(
        100000 * np.prod(1 + benchmark)
    )


def test_excess_return(engine, sample_returns):

    portfolio, benchmark = sample_returns

    report = engine.analyze(
        portfolio, benchmark
    )["report"]

    expected = (
        engine.total_return(portfolio)
        - engine.total_return(benchmark)
    ) * 100

    assert report["Excess Return (%)"] == pytest.approx(
        expected
    )


def test_history_length(engine, sample_returns):

    portfolio, benchmark = sample_returns

    result = engine.analyze(
        portfolio, benchmark
    )

    assert len(result["history"]) == len(portfolio)

    assert result["report"]["Observations"] == len(portfolio)


def test_history_final_values(engine, sample_returns):

    portfolio, benchmark = sample_returns

    result = engine.analyze(
        portfolio, benchmark
    )

    final = result["history"][-1]

    report = result["report"]

    assert final["Portfolio Value"] == pytest.approx(
        report["Portfolio Final Value"]
    )

    assert final["Benchmark Value"] == pytest.approx(
        report["Benchmark Final Value"]
    )


def test_outperformance_rate(engine, sample_returns):

    portfolio, benchmark = sample_returns

    report = engine.analyze(
        portfolio, benchmark
    )["report"]

    expected = (
        (portfolio - benchmark > 1e-12).mean()
        * 100
    )

    assert report["Outperformance Rate (%)"] == pytest.approx(
        expected
    )



def test_mismatched_dates(engine, sample_returns):

    portfolio, benchmark = sample_returns

    benchmark = benchmark.copy()

    benchmark.index = (
        benchmark.index + pd.Timedelta(days=1)
    )

    with pytest.raises(ValueError):
        engine.analyze(portfolio, benchmark)


def test_duplicate_dates(engine, sample_returns):

    portfolio, benchmark = sample_returns

    portfolio = portfolio.copy()
    benchmark = benchmark.copy()

    dates = [portfolio.index[0]] * len(portfolio)

    portfolio.index = dates
    benchmark.index = dates

    with pytest.raises(ValueError):
        engine.analyze(portfolio, benchmark)


@pytest.mark.parametrize(
    "invalid_return",
    [np.nan, np.inf, -np.inf, -1.01]
)
def test_invalid_returns(
    engine,
    sample_returns,
    invalid_return
):

    portfolio, benchmark = sample_returns

    portfolio = portfolio.copy()

    portfolio.iloc[0] = invalid_return

    with pytest.raises(ValueError):
        engine.analyze(portfolio, benchmark)


@pytest.mark.parametrize(
    "capital",
    [0, -100000, np.nan, np.inf]
)
def test_invalid_initial_capital(
    engine,
    sample_returns,
    capital
):

    portfolio, benchmark = sample_returns

    with pytest.raises(ValueError):
        engine.analyze(
            portfolio,
            benchmark,
            initial_capital=capital
        )


def test_insufficient_observations(engine):

    portfolio = pd.Series([0.01])

    benchmark = pd.Series([0.02])

    with pytest.raises(ValueError):
        engine.analyze(portfolio, benchmark)
