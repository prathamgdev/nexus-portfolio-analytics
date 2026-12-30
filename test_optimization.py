
import pandas as pd
import plotly.graph_objects as go

from src.optimization import PortfolioOptimizer


returns = pd.read_csv(
    "data/daily_returns.csv",
    index_col=0,
    parse_dates=True
)

optimizer = PortfolioOptimizer(
    returns,
    risk_free_rate=0.04
)

strategies = {
    "Equal Weight": optimizer.equal_weight(),
    "Minimum Variance": optimizer.minimum_variance(),
    "Maximum Sharpe": optimizer.maximum_sharpe(),
    "Maximum Return": optimizer.maximum_return()
}

for name, weights in strategies.items():

    report = optimizer.generate_report(weights)

    print("\n" + "=" * 50)
    print(name.upper())
    print("=" * 50)

    for metric, value in report.items():

        if isinstance(value, dict):

            print("\nAsset Allocation:")

            for asset, weight in value.items():
                print(f"{asset}: {weight:.2f}%")

        else:

            print(f"{metric}: {value:.4f}")



frontier = optimizer.efficient_frontier(
    points=50
)

frontier.to_csv(
    "data/efficient_frontier.csv",
    index=False
)

fig = go.Figure()

fig.add_trace(
    go.Scatter(
        x=frontier["Volatility"] * 100,
        y=frontier["Return"] * 100,
        mode="lines",
        name="Efficient Frontier",
        line=dict(width=3)
    )
)

for name, weights in strategies.items():

    fig.add_trace(
        go.Scatter(
            x=[
                optimizer.portfolio_volatility(weights)
                * 100
            ],
            y=[
                optimizer.portfolio_return(weights)
                * 100
            ],
            mode="markers+text",
            name=name,
            text=[name],
            textposition="top center",
            marker=dict(size=12)
        )
    )

fig.update_layout(
    title="QuantShift - Portfolio Efficient Frontier",
    xaxis_title="Annualized Volatility (%)",
    yaxis_title="Expected Annual Return (%)",
    template="plotly_dark",
    height=650
)

fig.write_html(
    "data/efficient_frontier.html"
)

print("\nOptimization completed successfully!")
print("Efficient frontier saved in data folder.")

fig.show()
