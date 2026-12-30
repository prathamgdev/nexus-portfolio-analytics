
import numpy as np
import pandas as pd
import pytest

from src.optimization import PortfolioOptimizer



TRADING_DAYS = 252
RISK_FREE_RATE = 0.04
TOLERANCE = 1e-6


@pytest.fixture
def sample_returns():

    rng = np.random.default_rng(42)

    returns = pd.DataFrame({
        "AAPL": rng.normal(
            0.0010, 0.020, 500
        ),
        "MSFT": rng.normal(
            0.0008, 0.015, 500
        ),
        "SPY": rng.normal(
            0.0006, 0.010, 500
        ),
        "BND": rng.normal(
            0.0002, 0.003, 500
        ),
        "GLD": rng.normal(
            0.0005, 0.012, 500
        ),
    })

    return returns


@pytest.fixture
def optimizer(sample_returns):

    return PortfolioOptimizer(
        sample_returns,
        risk_free_rate=RISK_FREE_RATE
    )



def assert_valid_weights(weights, n_assets):

    weights = np.asarray(weights)

    assert len(weights) == n_assets

    assert np.isfinite(weights).all()

    assert np.sum(weights) == pytest.approx(
        1.0, abs=TOLERANCE
    )

    assert np.all(weights >= -TOLERANCE)

    assert np.all(weights <= 1 + TOLERANCE)



def test_expected_returns(
    optimizer, sample_returns
):

    expected = (
        sample_returns.to_numpy().mean(axis=0)
        * TRADING_DAYS
    )

    np.testing.assert_allclose(
        optimizer.expected_returns,
        expected,
        rtol=1e-7,
        atol=1e-10
    )



def test_covariance_matrix(
    optimizer, sample_returns
):

    expected = np.cov(
        sample_returns.to_numpy(),
        rowvar=False,
        ddof=1
    ) * TRADING_DAYS

    np.testing.assert_allclose(
        optimizer.covariance,
        expected,
        rtol=1e-7,
        atol=1e-10
    )



def test_portfolio_return(
    optimizer, sample_returns
):

    weights = np.array([
        0.30, 0.25, 0.20, 0.15, 0.10
    ])

    daily_portfolio_returns = (
        sample_returns.to_numpy() @ weights
    )

    expected = (
        daily_portfolio_returns.mean()
        * TRADING_DAYS
    )

    actual = optimizer.portfolio_return(
        weights
    )

    assert actual == pytest.approx(
        expected, rel=1e-7
    )



def test_portfolio_volatility(
    optimizer, sample_returns
):

    weights = np.array([
        0.30, 0.25, 0.20, 0.15, 0.10
    ])

    daily_portfolio_returns = (
        sample_returns.to_numpy() @ weights
    )

    expected = (
        np.std(
            daily_portfolio_returns,
            ddof=1
        )
        * np.sqrt(TRADING_DAYS)
    )

    actual = optimizer.portfolio_volatility(
        weights
    )

    assert actual == pytest.approx(
        expected, rel=1e-7
    )



def test_sharpe_ratio(
    optimizer, sample_returns
):

    weights = np.full(5, 0.20)

    daily_returns = (
        sample_returns.to_numpy() @ weights
    )

    annual_return = (
        daily_returns.mean()
        * TRADING_DAYS
    )

    annual_volatility = (
        daily_returns.std(ddof=1)
        * np.sqrt(TRADING_DAYS)
    )

    expected = (
        annual_return - RISK_FREE_RATE
    ) / annual_volatility

    actual = optimizer.portfolio_sharpe(
        weights
    )

    assert actual == pytest.approx(
        expected, rel=1e-7
    )



def test_equal_weight(optimizer):

    weights = optimizer.equal_weight()

    assert_valid_weights(
        weights, optimizer.n_assets
    )

    expected = np.full(
        optimizer.n_assets,
        1 / optimizer.n_assets
    )

    np.testing.assert_allclose(
        weights,
        expected,
        atol=1e-10
    )



def test_maximum_return(
    optimizer, sample_returns
):

    weights = optimizer.maximum_return()

    assert_valid_weights(
        weights, optimizer.n_assets
    )

    expected_returns = (
        sample_returns.mean().to_numpy()
        * TRADING_DAYS
    )

    best_asset = np.argmax(
        expected_returns
    )

    assert weights[best_asset] == (
        pytest.approx(1.0)
    )

    assert optimizer.portfolio_return(
        weights
    ) == pytest.approx(
        expected_returns.max()
    )


# TEST 8: MINIMUM VARIANCE CONSTRAINTS

def test_minimum_variance_weights(optimizer):

    weights = optimizer.minimum_variance()

    assert_valid_weights(
        weights, optimizer.n_assets
    )



def test_minimum_variance_quality(optimizer):

    minimum_weights = (
        optimizer.minimum_variance()
    )

    minimum_volatility = (
        optimizer.portfolio_volatility(
            minimum_weights
        )
    )

    equal_volatility = (
        optimizer.portfolio_volatility(
            optimizer.equal_weight()
        )
    )

    assert minimum_volatility <= (
        equal_volatility + TOLERANCE
    )

    rng = np.random.default_rng(100)

    random_portfolios = rng.dirichlet(
        np.ones(optimizer.n_assets),
        size=2000
    )

    for weights in random_portfolios:

        random_volatility = (
            optimizer.portfolio_volatility(
                weights
            )
        )

        assert minimum_volatility <= (
            random_volatility + TOLERANCE
        )


# TEST 10: MAXIMUM SHARPE CONSTRAINTS

def test_maximum_sharpe_weights(optimizer):

    weights = optimizer.maximum_sharpe()

    assert_valid_weights(
        weights, optimizer.n_assets
    )



def test_maximum_sharpe_quality(optimizer):

    optimal_weights = (
        optimizer.maximum_sharpe()
    )

    optimal_sharpe = (
        optimizer.portfolio_sharpe(
            optimal_weights
        )
    )

    equal_sharpe = (
        optimizer.portfolio_sharpe(
            optimizer.equal_weight()
        )
    )

    assert optimal_sharpe >= (
        equal_sharpe - TOLERANCE
    )

    rng = np.random.default_rng(200)

    random_portfolios = rng.dirichlet(
        np.ones(optimizer.n_assets),
        size=2000
    )

    for weights in random_portfolios:

        random_sharpe = (
            optimizer.portfolio_sharpe(
                weights
            )
        )

        assert optimal_sharpe >= (
            random_sharpe - TOLERANCE
        )



def test_efficient_frontier_structure(
    optimizer
):

    frontier = optimizer.efficient_frontier(
        points=15
    )

    assert isinstance(
        frontier, pd.DataFrame
    )

    assert len(frontier) == 15

    assert list(frontier.columns) == [
        "Return",
        "Volatility",
        "Sharpe"
    ]

    assert np.isfinite(
        frontier.to_numpy()
    ).all()

    assert (
        frontier["Volatility"] >= 0
    ).all()



def test_efficient_frontier_endpoints(
    optimizer
):

    frontier = optimizer.efficient_frontier(
        points=15
    )

    minimum_weights = (
        optimizer.minimum_variance()
    )

    minimum_return = (
        optimizer.portfolio_return(
            minimum_weights
        )
    )

    minimum_volatility = (
        optimizer.portfolio_volatility(
            minimum_weights
        )
    )

    maximum_return = (
        optimizer.expected_returns.max()
    )

    assert frontier.iloc[0]["Return"] == (
        pytest.approx(
            minimum_return,
            abs=TOLERANCE
        )
    )

    assert frontier.iloc[0]["Volatility"] == (
        pytest.approx(
            minimum_volatility,
            abs=TOLERANCE
        )
    )

    assert frontier.iloc[-1]["Return"] == (
        pytest.approx(
            maximum_return,
            abs=TOLERANCE
        )
    )



def test_efficient_frontier_monotonicity(
    optimizer
):

    frontier = optimizer.efficient_frontier(
        points=15
    )

    returns = frontier["Return"].to_numpy()

    volatility = (
        frontier["Volatility"].to_numpy()
    )

    assert np.all(
        np.diff(returns) >= -TOLERANCE
    )

    assert np.all(
        np.diff(volatility) >= -TOLERANCE
    )

    expected_sharpe = (
        returns - RISK_FREE_RATE
    ) / volatility

    np.testing.assert_allclose(
        frontier["Sharpe"].to_numpy(),
        expected_sharpe,
        atol=TOLERANCE
    )



def test_generate_report(optimizer):

    weights = optimizer.maximum_sharpe()

    report = optimizer.generate_report(
        weights
    )

    assert report["Expected Return (%)"] == (
        pytest.approx(
            optimizer.portfolio_return(
                weights
            ) * 100
        )
    )

    assert report["Volatility (%)"] == (
        pytest.approx(
            optimizer.portfolio_volatility(
                weights
            ) * 100
        )
    )

    assert report["Sharpe Ratio"] == (
        pytest.approx(
            optimizer.portfolio_sharpe(
                weights
            )
        )
    )

    allocation = report["Allocation (%)"]

    assert list(allocation.keys()) == (
        optimizer.assets
    )

    for asset, weight in zip(
        optimizer.assets, weights
    ):

        assert allocation[asset] == (
            pytest.approx(
                round(float(weight) * 100, 2)
            )
        )

    assert sum(allocation.values()) == (
        pytest.approx(
            100,
            abs=0.005 * optimizer.n_assets
            + 1e-8
        )
    )



def test_insufficient_data():

    returns = pd.DataFrame({
        "AAPL": [0.01],
        "MSFT": [0.02]
    })

    with pytest.raises(
        ValueError,
        match="Insufficient historical returns"
    ):

        PortfolioOptimizer(returns)



@pytest.mark.parametrize(
    "invalid_value",
    [np.nan, np.inf, -np.inf]
)
def test_invalid_return_data(invalid_value):

    returns = pd.DataFrame({
        "AAPL": [0.01, invalid_value, 0.02],
        "MSFT": [0.02, 0.01, 0.03]
    })

    with pytest.raises(
        ValueError,
        match="Invalid return data"
    ):

        PortfolioOptimizer(returns)
