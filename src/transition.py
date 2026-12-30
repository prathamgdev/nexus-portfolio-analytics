
import numpy as np
import pandas as pd


class TransitionEngine:

    def __init__(
        self,
        short_term_tax_rate=0.30,
        long_term_tax_rate=0.15,
        transaction_fee_rate=0.001,
        exit_charge_rate=0.0
    ):

        rates = [
            short_term_tax_rate,
            long_term_tax_rate,
            transaction_fee_rate,
            exit_charge_rate
        ]

        if any(not 0 <= rate <= 1 for rate in rates):
            raise ValueError("Rates must be between 0 and 1")

        self.short_term_tax_rate = short_term_tax_rate
        self.long_term_tax_rate = long_term_tax_rate
        self.transaction_fee_rate = transaction_fee_rate
        self.exit_charge_rate = exit_charge_rate

    def calculate_capital_gains_tax(
        self,
        market_value,
        cost_basis,
        holding_days,
        sell_fraction=1.0
    ):

        if market_value < 0 or cost_basis < 0:
            raise ValueError("Values cannot be negative")

        if not 0 <= sell_fraction <= 1:
            raise ValueError("Invalid sell fraction")

        capital_gain = (
            market_value - cost_basis
        ) * sell_fraction

        if capital_gain <= 0:
            return 0.0

        if holding_days > 365:
            tax_rate = self.long_term_tax_rate
        else:
            tax_rate = self.short_term_tax_rate

        return capital_gain * tax_rate

    def calculate_transition_costs(
        self,
        holdings,
        target_weights
    ):

        holdings = holdings.copy()

        required_columns = [
            "Ticker",
            "Market Value",
            "Cost Basis",
            "Holding Days"
        ]

        for column in required_columns:
            if column not in holdings.columns:
                raise ValueError(f"Missing column: {column}")

        if holdings["Ticker"].duplicated().any():
            raise ValueError("Duplicate tickers are not supported")

        target_weights = pd.Series(
            target_weights, dtype=float
        )

        if not np.isfinite(target_weights).all():
            raise ValueError("Invalid target weights")

        if (target_weights < 0).any():
            raise ValueError("Negative weights are not supported")

        if not np.isclose(target_weights.sum(), 1):
            raise ValueError("Target weights must sum to 1")

        total_value = holdings["Market Value"].sum()

        if total_value <= 0:
            raise ValueError("Portfolio value must be positive")

        total_tax = 0.0
        total_sells = 0.0
        total_buys = 0.0

        trade_details = []

        current = holdings.set_index("Ticker")

        tickers = current.index.union(
            target_weights.index
        )

        for ticker in tickers:

            if ticker in current.index:

                market_value = float(
                    current.loc[ticker, "Market Value"]
                )

                cost_basis = float(
                    current.loc[ticker, "Cost Basis"]
                )

                holding_days = int(
                    current.loc[ticker, "Holding Days"]
                )

            else:
                market_value = 0.0
                cost_basis = 0.0
                holding_days = 0

            target_value = total_value * target_weights.get(
                ticker, 0.0
            )

            trade_amount = target_value - market_value

            tax = 0.0

            if trade_amount < -1e-8:

                sell_amount = abs(trade_amount)

                sell_fraction = sell_amount / market_value

                tax = self.calculate_capital_gains_tax(
                    market_value,
                    cost_basis,
                    holding_days,
                    sell_fraction
                )

                total_sells += sell_amount
                action = "SELL"

            elif trade_amount > 1e-8:

                total_buys += trade_amount
                action = "BUY"

            else:
                action = "HOLD"

            total_tax += tax

            trade_details.append({
                "Ticker": ticker,
                "Current Value": market_value,
                "Target Value": target_value,
                "Action": action,
                "Trade Amount": abs(trade_amount),
                "Estimated Tax": tax
            })

        transaction_fees = (
            total_sells + total_buys
        ) * self.transaction_fee_rate

        exit_charges = (
            total_sells * self.exit_charge_rate
        )

        total_cost = (
            total_tax
            + transaction_fees
            + exit_charges
        )

        return {
            "Portfolio Value": total_value,
            "Capital Gains Tax": total_tax,
            "Transaction Fees": transaction_fees,
            "Exit Charges": exit_charges,
            "Total Transition Cost": total_cost,
            "Net Portfolio Value": total_value - total_cost,
            "Transition Cost (%)":
                total_cost / total_value * 100,
            "Turnover (%)":
                total_sells / total_value * 100,
            "Trade Details": pd.DataFrame(trade_details)
        }

    def calculate_break_even(
        self,
        initial_value,
        transition_cost,
        current_return,
        proposed_return
    ):

        if initial_value <= 0:
            raise ValueError("Invalid portfolio value")

        if not 0 <= transition_cost < initial_value:
            raise ValueError("Invalid transition cost")

        if current_return <= -1 or proposed_return <= -1:
            raise ValueError("Returns must exceed -100%")

        if transition_cost == 0 and proposed_return >= current_return:
            return 0.0

        if proposed_return <= current_return:
            return float("inf")

        return float(
            np.log(
                initial_value /
                (initial_value - transition_cost)
            )
            /
            np.log(
                (1 + proposed_return) /
                (1 + current_return)
            )
        )

    def project_wealth(
        self,
        initial_value,
        transition_cost,
        current_return,
        proposed_return,
        years=10
    ):

        periods = np.arange(years + 1)

        current_wealth = initial_value * (
            1 + current_return
        ) ** periods

        proposed_wealth = (
            initial_value - transition_cost
        ) * (1 + proposed_return) ** periods

        return pd.DataFrame({
            "Year": periods,
            "Retain Portfolio": current_wealth,
            "Switch Portfolio": proposed_wealth,
            "Difference": proposed_wealth - current_wealth
        })
