
import numpy as np
import pandas as pd


class PortfolioAnalytics:

    def __init__(self, risk_free_rate=0.04):
        self.risk_free_rate = risk_free_rate
        self.trading_days = 252

    def calculate_portfolio_returns(self, returns, weights):

        weights = np.asarray(weights, dtype=float)

        if len(weights) != returns.shape[1]:
            raise ValueError("Number of weights must match assets")

        if not np.isfinite(weights).all():
            raise ValueError("Weights must be finite")

        if np.any(weights < 0):
            raise ValueError("Negative weights are not supported")

        if not np.isclose(weights.sum(), 1):
            raise ValueError("Weights must sum to 1")

        if returns.empty or not np.isfinite(returns.to_numpy()).all():
            raise ValueError("Invalid return data")

        return returns.dot(weights)

    def annualized_return(self, returns):

        return (
            (1 + returns).prod()
            ** (self.trading_days / len(returns))
        ) - 1

    def annualized_volatility(self, returns):

        return returns.std() * np.sqrt(self.trading_days)

    def sharpe_ratio(self, returns):

        daily_rf = (1 + self.risk_free_rate) ** (
            1 / self.trading_days
        ) - 1

        excess_returns = returns - daily_rf

        volatility = returns.std()

        if volatility == 0:
            return np.nan

        return (
            excess_returns.mean() / volatility
        ) * np.sqrt(self.trading_days)

    def sortino_ratio(self, returns):

        daily_rf = (1 + self.risk_free_rate) ** (
            1 / self.trading_days
        ) - 1

        excess_returns = returns - daily_rf

        downside = np.minimum(excess_returns, 0)

        downside_deviation = np.sqrt(
            np.mean(downside ** 2)
        )

        if downside_deviation == 0:
            return np.nan

        return (
            excess_returns.mean() / downside_deviation
        ) * np.sqrt(self.trading_days)

    def cumulative_returns(self, returns):

        return (1 + returns).cumprod() - 1

    def maximum_drawdown(self, returns):

        wealth = (1 + returns).cumprod()

        running_max = wealth.cummax().clip(lower=1)

        drawdown = wealth / running_max - 1

        return drawdown.min()

    def value_at_risk(self, returns, confidence=0.95):

        return -np.percentile(
            returns, (1 - confidence) * 100
        )

    def conditional_value_at_risk(
        self, returns, confidence=0.95
    ):

        threshold = np.percentile(
            returns, (1 - confidence) * 100
        )

        tail_returns = returns[returns <= threshold]

        return -tail_returns.mean()

    def covariance_matrix(self, returns):

        return returns.cov() * self.trading_days

    def correlation_matrix(self, returns):

        return returns.corr()

    def generate_report(self, returns, weights):

        portfolio_returns = self.calculate_portfolio_returns(
            returns, weights
        )

        return {
            "Annualized Return (%)":
                self.annualized_return(portfolio_returns) * 100,

            "Annualized Volatility (%)":
                self.annualized_volatility(portfolio_returns) * 100,

            "Sharpe Ratio":
                self.sharpe_ratio(portfolio_returns),

            "Sortino Ratio":
                self.sortino_ratio(portfolio_returns),

            "Maximum Drawdown (%)":
                self.maximum_drawdown(portfolio_returns) * 100,

            "Daily VaR 95% (%)":
                self.value_at_risk(portfolio_returns) * 100,

            "Daily CVaR 95% (%)":
                self.conditional_value_at_risk(portfolio_returns) * 100,

            "Total Return (%)":
                self.cumulative_returns(portfolio_returns).iloc[-1] * 100
        }
