
import math

import numpy as np

from src.transition import TransitionEngine


class BreakEvenAnalytics:

    def __init__(self):

        self.engine = TransitionEngine()


    def validate_inputs(
        self,
        initial_value,
        transition_cost,
        current_return,
        proposed_return,
        years
    ):

        values = [
            initial_value,
            transition_cost,
            current_return,
            proposed_return,
            years
        ]

        if not all(math.isfinite(v) for v in values):
            raise ValueError("Inputs must be finite")

        if initial_value <= 0:
            raise ValueError(
                "Initial portfolio value must be positive"
            )

        if not 0 <= transition_cost < initial_value:
            raise ValueError("Invalid transition cost")

        if current_return <= -1:
            raise ValueError(
                "Current return must exceed -100%"
            )

        if proposed_return <= -1:
            raise ValueError(
                "Proposed return must exceed -100%"
            )

        if not 1 <= years <= 30 or int(years) != years:
            raise ValueError(
                "Investment horizon must be an integer "
                "between 1 and 30 years"
            )


    def calculate_required_return(
        self,
        initial_value,
        transition_cost,
        current_return,
        years
    ):

        self.validate_inputs(
            initial_value,
            transition_cost,
            current_return,
            current_return,
            years
        )

        net_value = initial_value - transition_cost

        required_return = (
            (1 + current_return)
            * (initial_value / net_value) ** (1 / years)
            - 1
        )

        return float(required_return)


    def analyze(
        self,
        initial_value,
        transition_cost,
        current_return,
        proposed_return,
        years=5
    ):

        self.validate_inputs(
            initial_value,
            transition_cost,
            current_return,
            proposed_return,
            years
        )

        net_value = initial_value - transition_cost

        break_even = self.engine.calculate_break_even(
            initial_value=initial_value,
            transition_cost=transition_cost,
            current_return=current_return,
            proposed_return=proposed_return
        )

        required_return = self.calculate_required_return(
            initial_value=initial_value,
            transition_cost=transition_cost,
            current_return=current_return,
            years=years
        )


        if not math.isfinite(break_even):

            status = "unachievable"

            break_even_years = None
            break_even_months = None

            within_horizon = False

        elif break_even == 0:

            status = "immediate"

            break_even_years = 0.0
            break_even_months = 0.0

            within_horizon = True

        elif break_even <= years + 1e-10:

            status = "within_horizon"

            break_even_years = float(break_even)

            break_even_months = float(
                break_even * 12
            )

            within_horizon = True

        else:

            status = "beyond_horizon"

            break_even_years = float(break_even)

            break_even_months = float(
                break_even * 12
            )

            within_horizon = False


        retain_wealth = (
            initial_value
            * (1 + current_return) ** years
        )

        proposed_wealth = (
            net_value
            * (1 + proposed_return) ** years
        )

        wealth_advantage = (
            proposed_wealth - retain_wealth
        )

        wealth_advantage_pct = (
            wealth_advantage / retain_wealth * 100
        )

        return_spread = (
            proposed_return - current_return
        )

        required_return_spread = (
            required_return - current_return
        )

        return_margin = (
            proposed_return - required_return
        )

        return {

            "initial_value": float(initial_value),

            "transition_cost": float(transition_cost),

            "transition_cost_pct": float(
                transition_cost / initial_value * 100
            ),

            "net_portfolio_value": float(net_value),

            "current_return_pct": float(
                current_return * 100
            ),

            "proposed_return_pct": float(
                proposed_return * 100
            ),

            "return_spread_pct": float(
                return_spread * 100
            ),

            "break_even_years": break_even_years,

            "break_even_months": break_even_months,

            "status": status,

            "within_horizon": within_horizon,

            "investment_horizon": int(years),

            "required_return_pct": float(
                required_return * 100
            ),

            "required_return_spread_pct": float(
                required_return_spread * 100
            ),

            "return_margin_pct": float(
                return_margin * 100
            ),

            "retain_terminal_wealth": float(
                retain_wealth
            ),

            "proposed_terminal_wealth": float(
                proposed_wealth
            ),

            "wealth_advantage": float(
                wealth_advantage
            ),

            "wealth_advantage_pct": float(
                wealth_advantage_pct
            )
        }


    def generate_wealth_projection(
        self,
        initial_value,
        current_return,
        optimal_cost,
        optimal_return,
        full_cost,
        full_return,
        years=5
    ):

        self.validate_inputs(
            initial_value,
            optimal_cost,
            current_return,
            optimal_return,
            years
        )

        self.validate_inputs(
            initial_value,
            full_cost,
            current_return,
            full_return,
            years
        )

        months = np.arange(
            int(years * 12) + 1
        )

        periods = months / 12

        retain = (
            initial_value
            * (1 + current_return) ** periods
        )

        optimal = (
            (initial_value - optimal_cost)
            * (1 + optimal_return) ** periods
        )

        full = (
            (initial_value - full_cost)
            * (1 + full_return) ** periods
        )

        projection = []

        for i in range(len(months)):

            projection.append({

                "month": int(months[i]),

                "year": float(periods[i]),

                "retain_wealth": float(retain[i]),

                "optimal_wealth": float(optimal[i]),

                "full_wealth": float(full[i]),

                "optimal_advantage": float(
                    optimal[i] - retain[i]
                ),

                "full_advantage": float(
                    full[i] - retain[i]
                )
            })

        return projection


    def compare_strategies(
        self,
        initial_value,
        retain_strategy,
        optimal_strategy,
        full_strategy,
        years=5
    ):

        current_return = (
            float(
                retain_strategy["Expected Return (%)"]
            ) / 100
        )

        optimal_return = (
            float(
                optimal_strategy["Expected Return (%)"]
            ) / 100
        )

        full_return = (
            float(
                full_strategy["Expected Return (%)"]
            ) / 100
        )

        optimal_cost = float(
            optimal_strategy["Transition Cost"]
        )

        full_cost = float(
            full_strategy["Transition Cost"]
        )

        # Analyze the model-selected strategy.

        optimal_analysis = self.analyze(
            initial_value=initial_value,
            transition_cost=optimal_cost,
            current_return=current_return,
            proposed_return=optimal_return,
            years=years
        )

        # Analyze the full transition strategy.

        full_analysis = self.analyze(
            initial_value=initial_value,
            transition_cost=full_cost,
            current_return=current_return,
            proposed_return=full_return,
            years=years
        )

        projection = self.generate_wealth_projection(
            initial_value=initial_value,
            current_return=current_return,
            optimal_cost=optimal_cost,
            optimal_return=optimal_return,
            full_cost=full_cost,
            full_return=full_return,
            years=years
        )

        return {

            "initial_value": float(initial_value),

            "investment_horizon": int(years),

            "retain_return_pct": float(
                current_return * 100
            ),

            "optimal_transition_pct": float(
                optimal_strategy["Transition (%)"]
            ),

            "optimal": optimal_analysis,

            "full": full_analysis,

            "wealth_projection": projection,

            "methodology": (
                "Deterministic compound wealth projections "
                "using estimated annual portfolio returns "
                "and upfront transition costs. "
                "Assumes constant returns, no additional "
                "contributions or withdrawals, and no "
                "subsequent taxes or fees. "
                "Break-even estimates are not guaranteed "
                "investment outcomes."
            )
        }
