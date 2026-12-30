
import numpy as np
import pandas as pd
from scipy.optimize import minimize


class PortfolioOptimizer:

    def __init__(self, returns, risk_free_rate=0.04):

        if len(returns) < 2:
            raise ValueError("Insufficient historical returns")

        if not np.isfinite(returns.to_numpy()).all():
            raise ValueError("Invalid return data")

        self.returns = returns
        self.risk_free_rate = risk_free_rate
        self.assets = returns.columns.tolist()
        self.n_assets = len(self.assets)

        self.expected_returns = (
            returns.mean().to_numpy() * 252
        )

        self.covariance = (
            returns.cov().to_numpy() * 252
        )

        self.bounds = tuple(
            (0, 1) for _ in range(self.n_assets)
        )

        self.constraints = {
            "type": "eq",
            "fun": lambda w: np.sum(w) - 1
        }

        self.initial_weights = np.ones(
            self.n_assets
        ) / self.n_assets

    def portfolio_return(self, weights):

        return float(
            np.dot(weights, self.expected_returns)
        )

    def portfolio_volatility(self, weights):

        variance = np.dot(
            weights.T,
            np.dot(self.covariance, weights)
        )

        return float(np.sqrt(max(variance, 0)))

    def portfolio_sharpe(self, weights):

        volatility = self.portfolio_volatility(weights)

        if volatility < 1e-12:
            return 0.0

        return (
            self.portfolio_return(weights)
            - self.risk_free_rate
        ) / volatility

    def negative_sharpe(self, weights):

        return -self.portfolio_sharpe(weights)

    def _optimize(self, objective, constraints=None):

        if constraints is None:
            constraints = self.constraints

        result = minimize(
            objective,
            self.initial_weights,
            method="SLSQP",
            bounds=self.bounds,
            constraints=constraints,
            options={
                "maxiter": 1000,
                "ftol": 1e-10
            }
        )

        if not result.success:
            raise RuntimeError(
                f"Optimization failed: {result.message}"
            )

        return result.x

    def minimum_variance(self):

        return self._optimize(
            self.portfolio_volatility
        )

    def maximum_sharpe(self):

        return self._optimize(
            self.negative_sharpe
        )

    def maximum_return(self):

        weights = np.zeros(self.n_assets)

        weights[np.argmax(self.expected_returns)] = 1

        return weights

    def equal_weight(self):

        return self.initial_weights.copy()

    def efficient_frontier(self, points=50):

        min_weights = self.minimum_variance()

        min_return = self.portfolio_return(
            min_weights
        )

        max_return = self.expected_returns.max()

        target_returns = np.linspace(
            min_return,
            max_return,
            points
        )

        frontier = []

        for target in target_returns:

            constraints = [
                self.constraints,
                {
                    "type": "eq",
                    "fun": lambda w, t=target:
                        self.portfolio_return(w) - t
                }
            ]

            weights = self._optimize(
                self.portfolio_volatility,
                constraints
            )

            frontier.append({
                "Return": self.portfolio_return(weights),
                "Volatility": self.portfolio_volatility(weights),
                "Sharpe": self.portfolio_sharpe(weights)
            })

        return pd.DataFrame(frontier)

    def generate_report(self, weights):

        return {
            "Expected Return (%)":
                self.portfolio_return(weights) * 100,

            "Volatility (%)":
                self.portfolio_volatility(weights) * 100,

            "Sharpe Ratio":
                self.portfolio_sharpe(weights),

            "Allocation (%)": {
                asset: round(float(weight) * 100, 2)
                for asset, weight in zip(
                    self.assets, weights
                )
            }
        }
