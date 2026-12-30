
import numpy as np
import pandas as pd



class MonteCarloEngine:

    def __init__(self, returns, seed=42):

        if len(returns) < 2 or returns.shape[1] == 0:
            raise ValueError("Insufficient historical data")

        values = returns.to_numpy(dtype=float)

        if not np.isfinite(values).all():
            raise ValueError("Invalid historical returns")

        if (values <= -1).any():
            raise ValueError("Returns must exceed -100%")

        self.assets = returns.columns.tolist()
        self.n_assets = len(self.assets)
        self.seed = seed

        log_returns = np.log1p(returns)

        self.annual_mean = (
            log_returns.mean().to_numpy() * 252
        )

        self.annual_covariance = (
            log_returns.cov().to_numpy() * 252
        )

    def validate_weights(self, weights):

        weights = np.asarray(weights, dtype=float)

        if weights.shape != (self.n_assets,):
            raise ValueError("Invalid weight dimensions")

        if not np.isfinite(weights).all():
            raise ValueError("Invalid weights")

        if (weights < -1e-8).any():
            raise ValueError("Negative weights not supported")

        if not np.isclose(weights.sum(), 1):
            raise ValueError("Weights must sum to one")

        weights = np.maximum(weights, 0)

        return weights / weights.sum()

    def generate_market_scenarios(
        self,
        years=10,
        simulations=10000
    ):

        if not isinstance(years, int) or years <= 0:
            raise ValueError("Years must be a positive integer")

        if not isinstance(simulations, int) or simulations < 2:
            raise ValueError("At least two simulations required")

        rng = np.random.default_rng(self.seed)

        months = years * 12

        monthly_mean = self.annual_mean / 12

        monthly_covariance = (
            self.annual_covariance / 12
        )

        scenarios = rng.multivariate_normal(
            mean=monthly_mean,
            cov=monthly_covariance,
            size=(simulations, months)
        )

        return np.expm1(scenarios)

    def simulate_portfolio(
        self,
        scenarios,
        weights,
        initial_value: float = 100000.0,
        transition_cost: float = 0.0
    ):

        weights = self.validate_weights(weights)

        if not np.isfinite(initial_value) or initial_value <= 0:
            raise ValueError("Invalid initial value")

        if not 0 <= transition_cost < initial_value:
            raise ValueError("Invalid transition cost")

        if (
            scenarios.ndim != 3
            or scenarios.shape[2] != self.n_assets
        ):
            raise ValueError("Invalid scenario dimensions")

        starting_value = (
            initial_value - transition_cost
        )

        portfolio_returns = scenarios @ weights

        wealth_paths = starting_value * np.cumprod(
            1 + portfolio_returns,
            axis=1
        )

        initial_column = np.full(
            (scenarios.shape[0], 1),
            starting_value
        )

        return np.concatenate(
            [initial_column, wealth_paths],
            axis=1
        )

    def generate_report(
        self,
        wealth_paths,
        initial_value: float = 100000.0,
        goal: float = 250000.0
    ):

        terminal_wealth = wealth_paths[:, -1]

        losses = initial_value - terminal_wealth

        var_95 = np.percentile(losses, 95)

        expected_shortfall = losses[
            losses >= var_95
        ].mean()

        return {
            "Mean Terminal Wealth":
                float(terminal_wealth.mean()),

            "Median Terminal Wealth":
                float(np.median(terminal_wealth)),

            "5th Percentile Wealth":
                float(np.percentile(terminal_wealth, 5)),

            "95th Percentile Wealth":
                float(np.percentile(terminal_wealth, 95)),

            "Probability of Loss (%)":
                float(np.mean(
                    terminal_wealth < initial_value
                ) * 100),

            "Probability of Reaching Goal (%)":
                float(np.mean(
                    terminal_wealth >= goal
                ) * 100),

            "Terminal VaR 95% ($)":
                float(var_95),

            "Terminal Expected Shortfall ($)":
                float(expected_shortfall)
        }

    def percentile_paths(self, wealth_paths):

        return pd.DataFrame({
            "Year": np.arange(
                wealth_paths.shape[1]
            ) / 12,

            "P5": np.percentile(
                wealth_paths, 5, axis=0
            ),

            "P25": np.percentile(
                wealth_paths, 25, axis=0
            ),

            "Median": np.percentile(
                wealth_paths, 50, axis=0
            ),

            "P75": np.percentile(
                wealth_paths, 75, axis=0
            ),

            "P95": np.percentile(
                wealth_paths, 95, axis=0
            )
        })

    def probability_of_outperformance(
        self,
        strategy_paths,
        benchmark_paths
    ):

        if strategy_paths.shape != benchmark_paths.shape:
            raise ValueError("Scenario dimensions must match")

        return float(
            np.mean(
                strategy_paths[:, -1]
                > benchmark_paths[:, -1]
            ) * 100
        )



class StressTestingEngine:

    def __init__(self, assets):

        self.assets = list(assets)

    def evaluate_shock(
        self,
        weights,
        shocks,
        portfolio_value: float = 100000.0
    ):

        weights = np.asarray(weights, dtype=float)


        if weights.shape != (len(self.assets),):
            raise ValueError("Invalid weights")


        if (
            not np.isfinite(weights).all()
            or (weights < 0).any()
            or not np.isclose(weights.sum(), 1)
        ):
            raise ValueError("Invalid portfolio allocation")


        if (
            not np.isfinite(portfolio_value)
            or portfolio_value <= 0
        ):
            raise ValueError("Invalid portfolio value")


        if set(shocks) != set(self.assets):
            raise ValueError(
                "Shocks must match portfolio assets"
            )


        shock_vector = np.array([
            shocks[asset]
            for asset in self.assets
        ], dtype=float)


        if (
            not np.isfinite(shock_vector).all()
            or (shock_vector < -1).any()
        ):
            raise ValueError("Invalid market shock")


        portfolio_impact = float(
            np.dot(weights, shock_vector)
        )

        return {
            "Portfolio Impact (%)":
                portfolio_impact * 100,

            "Profit/Loss ($)":
                portfolio_value * portfolio_impact,

            "Post-Shock Value ($)":
                portfolio_value * (1 + portfolio_impact)
        }

    def run_stress_tests(
        self,
        weights,
        scenarios,
        portfolio_value: float = 100000.0
    ):

        reports = []

        for name, shocks in scenarios.items():

            result = self.evaluate_shock(
                weights,
                shocks,
                portfolio_value
            )

            result["Scenario"] = name

            reports.append(result)

        return pd.DataFrame(reports).set_index(
            "Scenario"
        )
