
import pandas as pd

from src.backtesting import BacktestingEngine
from src.benchmark import BenchmarkAnalytics



returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
).sort_index()



allocation = {
    "AAPL": 0.25,
    "MSFT": 0.25,
    "SPY": 0.25,
    "BND": 0.15,
    "GLD": 0.10
}

weights = [
    allocation.get(asset, 0.0)
    for asset in returns.columns
]



engine = BacktestingEngine(
    initial_capital=100000,
    risk_free_rate=0.04
)

_, test = engine.split_data(
    returns,
    split_date="2024-01-01"
)

results, backtest_report = engine.run(
    returns=test,
    weights=weights,
    rebalance_frequency="monthly"
)



benchmark = BenchmarkAnalytics(
    risk_free_rate=0.04
)

comparison = benchmark.analyze(
    portfolio_returns=results["Daily Return"],
    benchmark_returns=test["SPY"],
    initial_capital=100000,
    benchmark_name="SPY"
)



print("\n" + "=" * 65)
print("QUANTSHIFT - BENCHMARK ANALYSIS")
print("=" * 65)

for metric, value in comparison["report"].items():

    if value is None:
        print(f"{metric:<42} N/A")

    elif isinstance(value, float):
        print(f"{metric:<42} {value:,.4f}")

    else:
        print(f"{metric:<42} {value}")



assert abs(
    comparison["report"]["Portfolio Final Value"]
    - backtest_report["Final Portfolio Value"]
) < 0.01

print("\nPortfolio wealth consistency: PASSED")



pd.DataFrame(
    comparison["history"]
).to_csv(
    "data/benchmark_comparison.csv",
    index=False
)

print("Benchmark comparison exported successfully.")
