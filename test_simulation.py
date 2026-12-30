
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import plotly.graph_objects as go

from src.optimization import PortfolioOptimizer
from src.transition import TransitionEngine
from src.partial_transition import PartialTransitionOptimizer
from src.simulation import MonteCarloEngine



DATA_DIR = Path(__file__).resolve().parent / "data"

INITIAL_VALUE = 100000
GOAL = 250000
YEARS = 10
SIMULATIONS = 5000


def validate_dictionary(value: Any) -> dict[str, Any]:

    if not isinstance(value, dict):
        raise TypeError("Expected a dictionary")

    return dict(value)


def main():


    returns = pd.read_csv(
        DATA_DIR / "daily_returns.csv",
        index_col=0,
        parse_dates=True
    ).sort_index().dropna()

    print("\nFinancial data loaded successfully!")


    holdings = pd.DataFrame({
        "Ticker": ["AAPL", "MSFT", "SPY", "BND", "GLD"],
        "Market Value": [25000, 25000, 25000, 15000, 10000],
        "Cost Basis": [15000, 18000, 20000, 14000, 8000],
        "Holding Days": [800, 500, 200, 600, 900]
    })

    current_values = (
        holdings.set_index("Ticker")["Market Value"]
        .reindex(returns.columns, fill_value=0)
    )

    current_weights = (
        current_values / current_values.sum()
    ).to_numpy()


    optimizer = PortfolioOptimizer(
        returns,
        risk_free_rate=0.04
    )

    maximum_sharpe_weights = np.asarray(
        optimizer.maximum_sharpe(),
        dtype=float
    )

    minimum_variance_weights = np.asarray(
        optimizer.minimum_variance(),
        dtype=float
    )


    transition_engine = TransitionEngine(
        short_term_tax_rate=0.30,
        long_term_tax_rate=0.15,
        transaction_fee_rate=0.001,
        exit_charge_rate=0.005
    )

    partial_optimizer = PartialTransitionOptimizer(
        returns,
        holdings,
        transition_engine=transition_engine
    )

    # Illustrative 50% transition towards
    # the maximum Sharpe portfolio.

    partial_weights = (
        0.50 * current_weights
        + 0.50 * maximum_sharpe_weights
    )


    strategies = {
        "Retain Portfolio": current_weights,
        "Partial Transition": partial_weights,
        "Full Transition": maximum_sharpe_weights,
        "Minimum Variance": minimum_variance_weights
    }


    engine = MonteCarloEngine(
        returns,
        seed=42
    )

    scenarios = engine.generate_market_scenarios(
        years=YEARS,
        simulations=SIMULATIONS
    )

    print("\nMarket scenarios generated successfully!")

    reports: list[dict[str, Any]] = []

    all_paths: dict[str, Any] = {}


    for name, weights in strategies.items():

        print("\n" + "=" * 60)
        print(name.upper())
        print("=" * 60)

        if name == "Retain Portfolio":

            total_cost = 0.0

        else:

            costs = validate_dictionary(
                partial_optimizer.calculate_costs(weights)
            )

            total_cost = float(costs["Total Cost"])

        if not 0 <= total_cost < INITIAL_VALUE:

            raise ValueError(
                f"Invalid transition cost for {name}"
            )

        paths = engine.simulate_portfolio(
            scenarios=scenarios,
            weights=weights,
            initial_value=INITIAL_VALUE,
            transition_cost=total_cost
        )

        report = validate_dictionary(
            engine.generate_report(
                wealth_paths=paths,
                initial_value=INITIAL_VALUE,
                goal=GOAL
            )
        )

        report["Strategy"] = name
        report["Transition Cost"] = total_cost

        reports.append(report)

        all_paths[name] = paths

        for metric, value in report.items():

            if isinstance(value, (int, float)):
                print(f"{metric}: {value:,.4f}")

            else:
                print(f"{metric}: {value}")


    results = pd.DataFrame(reports)

    results = results.set_index("Strategy")

    print("\n" + "=" * 60)
    print("MONTE CARLO STRATEGY COMPARISON")
    print("=" * 60)

    print(results.round(4).to_string())

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    results.to_csv(
        DATA_DIR / "simulation_results.csv"
    )


    fig = go.Figure()

    for name, paths in all_paths.items():

        percentile_data = engine.percentile_paths(paths)

        percentile_data.to_csv(
            DATA_DIR / (
                name.lower().replace(" ", "_")
                + "_percentiles.csv"
            ),
            index=False
        )

        median_column = next(
            (
                column
                for column in percentile_data.columns
                if str(column).strip().lower() in {
                    "median",
                    "50%",
                    "50",
                    "p50",
                    "50th percentile",
                    "50th",
                    "percentile 50"
                }
            ),
            None
        )

        if median_column is None:

            print(
                f"Median column not recognized for {name}. "
                "Percentile data saved separately."
            )

            continue

        median_values = percentile_data[median_column]

        time_axis = np.linspace(
            0,
            YEARS,
            len(median_values)
        )

        fig.add_trace(
            go.Scatter(
                x=time_axis,
                y=median_values,
                mode="lines",
                name=name
            )
        )

    fig.add_hline(
        y=GOAL,
        line_dash="dash",
        annotation_text="Financial Goal"
    )

    fig.update_layout(
        title="QuantShift - Monte Carlo Wealth Projection",
        xaxis_title="Years",
        yaxis_title="Portfolio Value ($)",
        template="plotly_dark",
        hovermode="x unified"
    )

    if fig.to_dict().get("data"):

        fig.write_html(
            str(DATA_DIR / "monte_carlo_simulation.html")
        )

        fig.show()


    print("\nMonte Carlo simulation completed successfully!")

    print("Simulation results saved in data folder.")


if __name__ == "__main__":

    main()
