
import pandas as pd
from src.analytics import PortfolioAnalytics


returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
)

analytics = PortfolioAnalytics(
    risk_free_rate=0.04
)

weights = [
    0.25,  # AAPL
    0.25,  # MSFT
    0.25,  # SPY
    0.15,  # BND
    0.10   # GLD
]

returns = returns[["AAPL", "MSFT", "SPY", "BND", "GLD"]]

report = analytics.generate_report(
    returns,
    weights
)

print("\n" + "=" * 50)
print("QUANTSHIFT - PORTFOLIO ANALYTICS REPORT")
print("=" * 50)

for metric, value in report.items():
    print(f"{metric:<30}: {value:.4f}")

print("\nCorrelation Matrix:")
print(analytics.correlation_matrix(returns).round(3))

print("\nAnnualized Covariance Matrix:")
print(analytics.covariance_matrix(returns).round(4))

print("\nPortfolio analysis completed successfully!")
