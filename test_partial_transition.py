
import pandas as pd
import plotly.graph_objects as go

from plotly.subplots import make_subplots

from src.transition import TransitionEngine
from src.partial_transition import PartialTransitionOptimizer


returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
)

holdings = pd.DataFrame({
    "Ticker": ["AAPL", "MSFT", "SPY", "BND", "GLD"],
    "Market Value": [25000, 25000, 25000, 15000, 10000],
    "Cost Basis": [15000, 18000, 20000, 14000, 8000],
    "Holding Days": [800, 500, 200, 600, 900]
})

engine = TransitionEngine(
    short_term_tax_rate=0.30,
    long_term_tax_rate=0.15,
    transaction_fee_rate=0.001,
    exit_charge_rate=0.005
)

partial_optimizer = PartialTransitionOptimizer(
    returns,
    holdings,
    transition_engine=engine
)

target_weights = (
    partial_optimizer.optimizer.maximum_sharpe()
)

best, results = partial_optimizer.optimize(
    target_weights=target_weights,
    years=5,
    risk_aversion=3.0,
    max_turnover=0.30,
    steps=101
)

print("\n" + "=" * 60)
print("QUANTSHIFT - OPTIMAL TRANSITION STRATEGY")
print("=" * 60)

for metric, value in best.items():

    if metric == "Weights":

        print("\nOptimized Asset Allocation:")

        for ticker, weight in value.items():
            print(f"{ticker}: {weight * 100:.2f}%")

    else:

        print(f"{metric:<30}: {value:,.4f}")



comparison = pd.DataFrame([
    results.iloc[0].to_dict(),
    best,
    results.iloc[-1].to_dict()
])

comparison.index = [
    "Retain",
    "Optimal Feasible Transition",
    "Full Transition"
]

columns = [
    "Transition (%)",
    "Transition Cost",
    "Expected Return (%)",
    "Volatility (%)",
    "Projected Wealth",
    "Objective Score"
]

print("\nSTRATEGY COMPARISON:")
print(comparison[columns].round(2).to_string())

results.drop(columns=["Weights"]).to_csv(
    "data/partial_transition_results.csv",
    index=False
)

comparison[columns].to_csv(
    "data/transition_comparison.csv"
)



fig = make_subplots(
    rows=2,
    cols=2,
    subplot_titles=[
        "Projected Portfolio Wealth",
        "Transition Costs",
        "Risk-Adjusted Objective",
        "Expected Return vs Risk"
    ]
)

metrics = [
    ("Projected Wealth", 1, 1),
    ("Transition Cost", 1, 2),
    ("Objective Score", 2, 1)
]

for metric, row, col in metrics:

    fig.add_trace(
        go.Scatter(
            x=results["Transition (%)"],
            y=results[metric],
            mode="lines",
            name=metric
        ),
        row=row,
        col=col
    )

    fig.add_trace(
        go.Scatter(
            x=[best["Transition (%)"]],
            y=[best[metric]],
            mode="markers",
            marker=dict(size=12, color="orange"),
            name="Optimal Feasible Transition",
            showlegend=False
        ),
        row=row,
        col=col
    )

    fig.update_xaxes(
        title_text="Transition (%)",
        row=row,
        col=col
    )

fig.add_trace(
    go.Scatter(
        x=results["Volatility (%)"],
        y=results["Expected Return (%)"],
        mode="lines",
        name="Risk-Return Tradeoff"
    ),
    row=2,
    col=2
)

fig.add_trace(
    go.Scatter(
        x=[best["Volatility (%)"]],
        y=[best["Expected Return (%)"]],
        mode="markers",
        marker=dict(size=12, color="orange"),
        showlegend=False
    ),
    row=2,
    col=2
)

fig.update_xaxes(
    title_text="Volatility (%)",
    row=2,
    col=2
)

fig.update_yaxes(
    title_text="Expected Return (%)",
    row=2,
    col=2
)

fig.update_layout(
    title="QuantShift - Cost-Aware Transition Optimizer",
    template="plotly_dark",
    height=800
)

fig.write_html(
    "data/partial_transition_analysis.html"
)

print("\nPartial transition optimization completed!")

fig.show()
