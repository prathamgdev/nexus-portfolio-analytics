
import numpy as np
import pandas as pd
import pytest

from src.analytics import PortfolioAnalytics



TRADING_DAYS = 252
RISK_FREE_RATE = 0.04


@pytest.fixture
def analytics():
    return PortfolioAnalytics(
        risk_free_rate=RISK_FREE_RATE
    )


@pytest.fixture
def sample_returns():

    return pd.DataFrame(
        {
            "AAPL": [
                0.02, -0.01, 0.03,
                -0.02, 0.01, 0.015
            ],
            "MSFT": [
                0.01, -0.02, 0.02,
                -0.01, 0.005, 0.01
            ],
            "SPY": [
                0.015, -0.005, 0.01,
                -0.015, 0.02, 0.005
            ],
        },
        index=pd.bdate_range(
            "2025-01-01",
            periods=6
        )
    )


@pytest.fixture
def weights():
    return [0.40, 0.35, 0.25]



def test_report_structure(
    analytics, sample_returns, weights
):

    report = analytics.generate_report(
        sample_returns, weights
    )

    expected_metrics = [
        "Annualized Return (%)",
        "Annualized Volatility (%)",
        "Sharpe Ratio",
        "Sortino Ratio",
        "Maximum Drawdown (%)",
        "Daily VaR 95% (%)",
        "Daily CVaR 95% (%)",
        "Total Return (%)",
    ]

    for metric in expected_metrics:
        assert metric in report



def test_metrics_are_finite(
    analytics, sample_returns, weights
):

    report = analytics.generate_report(
        sample_returns, weights
    )

    for metric, value in report.items():

        assert np.isfinite(value), (
            f"{metric} is not finite: {value}"
        )



def test_total_return(
    analytics, sample_returns, weights
):

    portfolio_returns = (
        sample_returns.to_numpy()
        @ np.array(weights)
    )

    expected_return = (
        np.prod(1 + portfolio_returns) - 1
    ) * 100

    report = analytics.generate_report(
        sample_returns, weights
    )

    assert report["Total Return (%)"] == (
        pytest.approx(
            expected_return,
            rel=1e-6,
            abs=1e-8
        )
    )



def test_annualized_volatility(
    analytics, sample_returns, weights
):

    portfolio_returns = (
        sample_returns.to_numpy()
        @ np.array(weights)
    )

    expected_volatility = (
        np.std(portfolio_returns, ddof=1)
        * np.sqrt(TRADING_DAYS)
        * 100
    )

    report = analytics.generate_report(
        sample_returns, weights
    )

    assert report["Annualized Volatility (%)"] == (
        pytest.approx(
            expected_volatility,
            rel=1e-6
        )
    )



def test_maximum_drawdown(
    analytics, sample_returns, weights
):

    portfolio_returns = (
        sample_returns.to_numpy()
        @ np.array(weights)
    )

    wealth = np.concatenate(
        (
            [1.0],
            np.cumprod(1 + portfolio_returns)
        )
    )

    running_peak = np.maximum.accumulate(
        wealth
    )

    drawdown = wealth / running_peak - 1

    expected_drawdown = (
        np.min(drawdown) * 100
    )

    report = analytics.generate_report(
        sample_returns, weights
    )

    assert report["Maximum Drawdown (%)"] == (
        pytest.approx(
            expected_drawdown,
            abs=1e-8
        )
    )



def test_correlation_matrix(
    analytics, sample_returns
):

    actual = analytics.correlation_matrix(
        sample_returns
    )

    expected = np.corrcoef(
        sample_returns.to_numpy(),
        rowvar=False
    )

    np.testing.assert_allclose(
        actual.to_numpy(),
        expected,
        rtol=1e-7,
        atol=1e-8
    )



def test_covariance_matrix(
    analytics, sample_returns
):

    actual = analytics.covariance_matrix(
        sample_returns
    )

    expected = (
        np.cov(
            sample_returns.to_numpy(),
            rowvar=False,
            ddof=1
        )
        * TRADING_DAYS
    )

    np.testing.assert_allclose(
        actual.to_numpy(),
        expected,
        rtol=1e-7,
        atol=1e-8
    )



def test_covariance_positive_semidefinite(
    analytics, sample_returns
):

    covariance = analytics.covariance_matrix(
        sample_returns
    )

    eigenvalues = np.linalg.eigvalsh(
        covariance.to_numpy()
    )

    assert np.all(eigenvalues >= -1e-10)



def test_var_cvar_consistency(
    analytics, sample_returns, weights
):

    report = analytics.generate_report(
        sample_returns, weights
    )

    var = report["Daily VaR 95% (%)"]
    cvar = report["Daily CVaR 95% (%)"]

    assert var >= 0

    assert cvar >= var



def test_single_asset_portfolio(
    analytics, sample_returns
):

    weights = [1.0, 0.0, 0.0]

    expected_return = (
        np.prod(
            1 + sample_returns["AAPL"].to_numpy()
        ) - 1
    ) * 100

    report = analytics.generate_report(
        sample_returns, weights
    )

    assert report["Total Return (%)"] == (
        pytest.approx(
            expected_return,
            rel=1e-6,
            abs=1e-8
        )
    )
