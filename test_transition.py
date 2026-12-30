
import pandas as pd
import plotly.graph_objects as go

from src.transition import TransitionEngine
from src.optimization import PortfolioOptimizer


returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
)

optimizer = PortfolioOptimizer(returns)

# Hypothetical investor's existing portfolio

holdings = pd.DataFrame({
    "Ticker": ["AAPL", "MSFT", "SPY", "BND", "GLD"],
    "Market Value": [25000, 25000, 25000, 15000, 10000],
    "Cost Basis": [15000, 18000, 20000, 14000, 8000],
    "Holding Days": [800, 500, 200, 600, 900]
})

current_weights = (
    holdings.set_index("Ticker")["Market Value"]
    / holdings["Market Value"].sum()
)


optimal_weights = optimizer.maximum_sharpe()

target_weights = dict(
    zip(optimizer.assets, optimal_weights)
)

engine = TransitionEngine(
    short_term_tax_rate=0.30,
    long_term_tax_rate=0.15,
    transaction_fee_rate=0.001,
    exit_charge_rate=0.005
)

report = engine.calculate_transition_costs(
    holdings,
    target_weights
)

print("\n" + "=" * 55)
print("QUANTSHIFT - INVESTMENT TRANSITION REPORT")
print("=" * 55)

for metric, value in report.items():

    if metric == "Trade Details":
        continue

    print(f"{metric:<30}: {value:,.2f}")

print("\nProposed Trades:")
print(report["Trade Details"].round(2).to_string(index=False))

current_return = optimizer.portfolio_return(
    current_weights.reindex(optimizer.assets).to_numpy()
)

proposed_return = optimizer.portfolio_return(
    optimal_weights
)

break_even = engine.calculate_break_even(
    initial_value=report["Portfolio Value"],
    transition_cost=report["Total Transition Cost"],
    current_return=current_return,
    proposed_return=proposed_return
)

print(f"\nCurrent Expected Return: {current_return * 100:.2f}%")
print(f"Proposed Expected Return: {proposed_return * 100:.2f}%")
print(f"Break-even Period: {break_even:.2f} years")

projection = engine.project_wealth(
    initial_value=report["Portfolio Value"],
    transition_cost=report["Total Transition Cost"],
    current_return=current_return,
    proposed_return=proposed_return,
    years=10
)

print("\nWealth Projection:")
print(projection.round(2).to_string(index=False))

projection.to_csv(
    "data/transition_projection.csv",
    index=False
)

report["Trade Details"].to_csv(
    "data/transition_trades.csv",
    index=False
)

fig = go.Figure()

for strategy in [
    "Retain Portfolio",
    "Switch Portfolio"
]:

    fig.add_trace(
        go.Scatter(
            x=projection["Year"],
            y=projection[strategy],
            mode="lines+markers",
            name=strategy
        )
    )

fig.update_layout(
    title="QuantShift - Investment Transition Analysis",
    xaxis_title="Years",
    yaxis_title="Portfolio Value ($)",
    template="plotly_dark"
)

fig.write_html("data/transition_analysis.html")

print("\nTransition analysis completed successfully!")

fig.show()
