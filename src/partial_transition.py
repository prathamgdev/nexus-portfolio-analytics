
import numpy as np
import pandas as pd

from scipy.optimize import brentq
from src.optimization import PortfolioOptimizer
from src.transition import TransitionEngine


class PartialTransitionOptimizer:

    def __init__(
        self,
        returns,
        holdings,
        transition_engine=None,
        risk_free_rate=0.04
    ):

        self.optimizer = PortfolioOptimizer(
            returns,
            risk_free_rate=risk_free_rate
        )

        self.engine = (
            transition_engine
            if transition_engine is not None
            else TransitionEngine()
        )

        self.holdings = holdings.copy()
        self.assets = self.optimizer.assets

        self.initial_value = float(
            holdings["Market Value"].sum()
        )

        if self.initial_value <= 0:
            raise ValueError("Invalid portfolio value")

        if holdings["Ticker"].duplicated().any():
            raise ValueError("Duplicate tickers")

        numeric = holdings[
            ["Market Value", "Cost Basis", "Holding Days"]
        ].to_numpy(dtype=float)

        if not np.isfinite(numeric).all() or (numeric < 0).any():
            raise ValueError("Invalid holdings")

        unknown = set(holdings["Ticker"]) - set(self.assets)

        if unknown:
            raise ValueError(f"Missing market data: {unknown}")

        current = holdings.set_index("Ticker")["Market Value"]

        self.current_values = (
            current.reindex(self.assets, fill_value=0)
            .to_numpy(dtype=float)
        )

        self.current_weights = (
            self.current_values / self.initial_value
        )

    def validate_weights(self, weights):

        weights = np.asarray(weights, dtype=float)

        if weights.shape != self.current_weights.shape:
            raise ValueError("Invalid weight dimensions")

        if not np.isfinite(weights).all():
            raise ValueError("Invalid weights")

        if (weights < -1e-8).any():
            raise ValueError("Negative weights")

        if not np.isclose(weights.sum(), 1):
            raise ValueError("Weights must sum to one")

        weights = np.maximum(weights, 0)

        return weights / weights.sum()

    def interpolate_weights(self, alpha, target_weights):

        if not 0 <= alpha <= 1:
            raise ValueError("Alpha must be between 0 and 1")

        target_weights = self.validate_weights(target_weights)

        return (
            (1 - alpha) * self.current_weights
            + alpha * target_weights
        )

    def calculate_costs(self, weights):

        weights = self.validate_weights(weights)

        current = self.holdings.set_index("Ticker")

        def costs_at_value(net_value):

            desired_values = net_value * weights

            trades = desired_values - self.current_values

            buys = np.maximum(trades, 0)
            sells = np.maximum(-trades, 0)

            tax = 0.0

            for i, ticker in enumerate(self.assets):

                if sells[i] > 1e-8:

                    row = current.loc[ticker]

                    fraction = min(
                        sells[i] / self.current_values[i],
                        1.0
                    )

                    tax += self.engine.calculate_capital_gains_tax(
                        market_value=float(row["Market Value"]),
                        cost_basis=float(row["Cost Basis"]),
                        holding_days=int(row["Holding Days"]),
                        sell_fraction=fraction
                    )

            fees = (
                buys.sum() + sells.sum()
            ) * self.engine.transaction_fee_rate

            exit_charges = (
                sells.sum() * self.engine.exit_charge_rate
            )

            total_cost = tax + fees + exit_charges

            return {
                "Tax": float(tax),
                "Fees": float(fees),
                "Exit Charges": float(exit_charges),
                "Total Cost": float(total_cost),
                "Buy Amount": float(buys.sum()),
                "Sell Amount": float(sells.sum())
            }

        def budget_equation(net_value):

            costs = costs_at_value(net_value)

            return (
                net_value
                + costs["Total Cost"]
                - self.initial_value
            )

        if budget_equation(0) >= 0:
            raise ValueError("Transition costs exhaust portfolio")

        net_value = brentq(
            budget_equation,
            0,
            self.initial_value
        )

        result = costs_at_value(net_value)

        result["Net Value"] = net_value

        result["Turnover"] = (
            result["Sell Amount"] / self.initial_value
        )

        return result

    def evaluate_strategy(
        self,
        alpha,
        target_weights,
        years=5,
        risk_aversion=3.0
    ):

        if years <= 0 or risk_aversion < 0:
            raise ValueError("Invalid investment preferences")

        weights = self.interpolate_weights(
            alpha,
            target_weights
        )

        costs = self.calculate_costs(weights)

        expected_return = self.optimizer.portfolio_return(
            weights
        )

        volatility = self.optimizer.portfolio_volatility(
            weights
        )

        sharpe = self.optimizer.portfolio_sharpe(weights)

        net_value = costs["Net Value"]

        projected_wealth = net_value * (
            1 + expected_return
        ) ** years

        objective = (
            np.log(net_value / self.initial_value)
            + years * (
                expected_return
                - 0.5 * risk_aversion * volatility ** 2
            )
        )

        return {
            "Transition Fraction": float(alpha),
            "Transition (%)": float(alpha * 100),
            "Expected Return (%)": expected_return * 100,
            "Volatility (%)": volatility * 100,
            "Sharpe Ratio": sharpe,
            "Capital Gains Tax": costs["Tax"],
            "Transaction Fees": costs["Fees"],
            "Exit Charges": costs["Exit Charges"],
            "Transition Cost": costs["Total Cost"],
            "Net Portfolio Value": net_value,
            "Turnover (%)": costs["Turnover"] * 100,
            "Projected Wealth": projected_wealth,
            "Objective Score": objective,
            "Weights": dict(zip(self.assets, weights))
        }

    def optimize(
        self,
        target_weights,
        years=5,
        risk_aversion=3.0,
        max_turnover=1.0,
        steps=101
    ):

        if steps < 2:
            raise ValueError("At least two steps required")

        if not 0 <= max_turnover <= 1:
            raise ValueError("Invalid turnover limit")

        results = []

        for alpha in np.linspace(0, 1, steps):

            strategy = self.evaluate_strategy(
                alpha=alpha,
                target_weights=target_weights,
                years=years,
                risk_aversion=risk_aversion
            )

            results.append(strategy)

        results = pd.DataFrame(results)

        feasible = results[
            results["Turnover (%)"]
            <= max_turnover * 100 + 1e-8
        ]

        if feasible.empty:
            raise ValueError("No feasible transition")

        best_index = feasible["Objective Score"].idxmax()

        best_strategy = feasible.loc[best_index].to_dict()

        return best_strategy, results
