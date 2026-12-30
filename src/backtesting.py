
import numpy as np
import pandas as pd

from scipy.optimize import brentq
from src.analytics import PortfolioAnalytics


class BacktestingEngine:

    def __init__(
        self,
        initial_capital=100000,
        transaction_fee_rate=0.001,
        risk_free_rate=0.04
    ):

        if not np.isfinite(initial_capital) or initial_capital <= 0:
            raise ValueError("Invalid initial capital")

        if not 0 <= transaction_fee_rate < 1:
            raise ValueError("Invalid transaction fee")

        self.initial_capital = initial_capital
        self.transaction_fee_rate = transaction_fee_rate

        self.analytics = PortfolioAnalytics(
            risk_free_rate=risk_free_rate
        )

    def split_data(
        self,
        returns,
        split_date="2024-01-01"
    ):

        returns = returns.sort_index()

        split_date = pd.Timestamp(split_date)

        train = returns[returns.index < split_date]

        test = returns[returns.index >= split_date]

        if len(train) < 2 or len(test) < 2:
            raise ValueError("Insufficient training or testing data")

        return train, test

    def validate_weights(self, weights, n_assets):

        weights = np.asarray(weights, dtype=float)

        if weights.shape != (n_assets,):
            raise ValueError("Invalid weight dimensions")

        if not np.isfinite(weights).all():
            raise ValueError("Invalid weights")

        if (weights < -1e-8).any():
            raise ValueError("Negative weights not supported")

        if not np.isclose(weights.sum(), 1):
            raise ValueError("Weights must sum to one")

        weights = np.maximum(weights, 0)

        return weights / weights.sum()

    def rebalance(self, positions, target_weights):

        total_value = positions.sum()

        if total_value <= 0:
            raise ValueError("Portfolio value must be positive")

        def budget_equation(net_value):

            target_positions = net_value * target_weights

            traded_value = np.abs(
                target_positions - positions
            ).sum()

            fees = traded_value * self.transaction_fee_rate

            return net_value + fees - total_value

        net_value = brentq(
            budget_equation,
            0,
            total_value
        )

        new_positions = net_value * target_weights

        fees = total_value - net_value

        return new_positions, fees

    def run(
        self,
        returns,
        weights,
        rebalance_frequency="monthly",
        initial_transition_cost=0.0
    ):

        returns = returns.sort_index()

        if len(returns) < 2:
            raise ValueError("Insufficient returns")

        values = returns.to_numpy(dtype=float)

        if not np.isfinite(values).all():
            raise ValueError("Invalid returns")

        if (values < -1).any():
            raise ValueError("Returns cannot be below -100%")

        weights = self.validate_weights(
            weights,
            returns.shape[1]
        )

        frequencies = {
            "monthly": "M",
            "quarterly": "Q",
            "annual": "Y",
            "none": None
        }

        if rebalance_frequency not in frequencies:
            raise ValueError("Invalid rebalancing frequency")

        if not 0 <= initial_transition_cost < self.initial_capital:
            raise ValueError("Invalid transition cost")

        starting_value = (
            self.initial_capital - initial_transition_cost
        )

        positions = starting_value * weights

        previous_value = self.initial_capital

        total_fees = 0.0

        records = []

        previous_period = None

        frequency = frequencies[rebalance_frequency]

        for date, daily_returns in returns.iterrows():

            current_period = (
                date.to_period(frequency)
                if frequency is not None
                else None
            )

            fees = 0.0

            # Rebalance before applying today's returns.

            if (
                frequency is not None
                and previous_period is not None
                and current_period != previous_period
            ):

                positions, fees = self.rebalance(
                    positions,
                    weights
                )

                total_fees += fees

            positions = positions * (
                1 + daily_returns.to_numpy()
            )

            portfolio_value = positions.sum()

            if previous_value <= 0:
                raise ValueError("Portfolio exhausted")

            daily_return = (
                portfolio_value / previous_value
            ) - 1

            records.append({
                "Date": date,
                "Portfolio Value": portfolio_value,
                "Daily Return": daily_return,
                "Rebalancing Fee": fees
            })

            previous_value = portfolio_value
            previous_period = current_period

        results = pd.DataFrame(records)

        results = results.set_index("Date")

        results["Cumulative Return"] = (
            results["Portfolio Value"]
            / self.initial_capital
        ) - 1

        running_max = (
            results["Portfolio Value"]
            .cummax()
            .clip(lower=self.initial_capital)
        )

        results["Drawdown"] = (
            results["Portfolio Value"]
            / running_max
        ) - 1

        portfolio_returns = results["Daily Return"]

        report = {
            "Initial Capital": self.initial_capital,

            "Final Portfolio Value":
                float(results["Portfolio Value"].iloc[-1]),

            "Total Return (%)":
                float(results["Cumulative Return"].iloc[-1] * 100),

            "Annualized Return (%)":
                self.analytics.annualized_return(
                    portfolio_returns
                ) * 100,

            "Annualized Volatility (%)":
                self.analytics.annualized_volatility(
                    portfolio_returns
                ) * 100,

            "Sharpe Ratio":
                self.analytics.sharpe_ratio(portfolio_returns),

            "Sortino Ratio":
                self.analytics.sortino_ratio(portfolio_returns),

            "Maximum Drawdown (%)":
                results["Drawdown"].min() * 100,

            "Initial Transition Cost":
                initial_transition_cost,

            "Rebalancing Fees":
                total_fees,

            "Total Costs":
                initial_transition_cost + total_fees
        }

        return results, report
