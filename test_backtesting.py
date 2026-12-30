
import numpy as np
import pandas as pd
import plotly.graph_objects as go

from plotly.subplots import make_subplots

from src.optimization import PortfolioOptimizer
from src.transition import TransitionEngine
from src.partial_transition import PartialTransitionOptimizer
from src.backtesting import BacktestingEngine



returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
)

assets = ["AAPL", "MSFT", "SPY", "BND", "GLD"]

returns = returns[assets]



backtester = BacktestingEngine(
    initial_capital=100000,
    transaction_fee_rate=0.001,
    risk_free_rate=0.04
)



train, test = backtester.split_data(
    returns,
    split_date="2024-01-01"
)

print("\nTraining Period:")
print(train.index.min(), "to", train.index.max())

print("\nTesting Period:")
print(test.index.min(), "to", test.index.max())



optimizer = PortfolioOptimizer(train)



holdings = pd.DataFrame({
    "Ticker": assets,
    "Market Value": [25000, 25000, 25000, 15000, 10000],
    "Cost Basis": [15000, 18000, 20000, 14000, 8000],
    "Holding Days": [800, 500, 200, 600, 900]
})

transition_engine = TransitionEngine(
    short_term_tax_rate=0.30,
    long_term_tax_rate=0.15,
    transaction_fee_rate=0.001,
    exit_charge_rate=0.005
)

partial_optimizer = PartialTransitionOptimizer(
    train,
    holdings,
    transition_engine=transition_engine
)

current_weights = partial_optimizer.current_weights

target_weights = optimizer.maximum_sharpe()



best, _ = partial_optimizer.optimize(
    target_weights=target_weights,
    years=5,
    risk_aversion=3.0,
    max_turnover=0.30,
    steps=101
)

partial_weights = np.array([
    best["Weights"][asset]
    for asset in assets
])



benchmark_weights = np.zeros(len(assets))

benchmark_weights[assets.index("SPY")] = 1



strategies = {
    "Current Portfolio": current_weights,
    "Equal Weight": optimizer.equal_weight(),
    "Minimum Variance": optimizer.minimum_variance(),
    "Maximum Sharpe": target_weights,
    "Cost-Aware Transition": partial_weights,
    "SPY Benchmark": benchmark_weights
}

reports = []

backtest_results = {}



for name, weights in strategies.items():

    costs = partial_optimizer.calculate_costs(
        weights
    )

    initial_cost = costs["Total Cost"]

    # SPY is an external reference benchmark,
    # not a proposed transition from existing holdings.

    if name == "SPY Benchmark":
        initial_cost = 0.0

    results, report = backtester.run(
        returns=test,
        weights=weights,
        rebalance_frequency="monthly",
        initial_transition_cost=initial_cost
    )

    report["Strategy"] = name

    reports.append(report)

    backtest_results[name] = results



comparison = pd.DataFrame(reports)

comparison = comparison.set_index("Strategy")

print("\n" + "=" * 70)
print("QUANTSHIFT - OUT-OF-SAMPLE BACKTEST")
print("=" * 70)

print(comparison.round(3).to_string())

comparison.to_csv(
    "data/backtest_comparison.csv"
)



fig = make_subplots(
    rows=2,
    cols=1,
    subplot_titles=[
        "Historical Portfolio Growth",
        "Portfolio Drawdowns"
    ],
    vertical_spacing=0.12
)

for name, results in backtest_results.items():

    fig.add_trace(
        go.Scatter(
            x=results.index,
            y=results["Portfolio Value"],
            mode="lines",
            name=name
        ),
        row=1,
        col=1
    )

    fig.add_trace(
        go.Scatter(
            x=results.index,
            y=results["Drawdown"] * 100,
            mode="lines",
            name=name,
            showlegend=False
        ),
        row=2,
        col=1
    )

fig.update_yaxes(
    title_text="Portfolio Value ($)",
    row=1,
    col=1
)

fig.update_yaxes(
    title_text="Drawdown (%)",
    row=2,
    col=1
)

fig.update_layout(
    title="QuantShift - Historical Strategy Backtesting",
    template="plotly_dark",
    height=850
)

fig.write_html(
    "data/backtest_analysis.html"
)

wealth_history = pd.DataFrame({
    name: result["Portfolio Value"]
    for name, result in backtest_results.items()
})

wealth_history.to_csv(
    "data/backtest_wealth_history.csv"
)

print("\nBacktesting completed successfully!")

fig.show()
