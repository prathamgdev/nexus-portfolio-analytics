from pathlib import Path

from src.market_data import MarketDataEngine


def main():
    data_dir = Path(__file__).resolve().parent / "data"
    data_dir.mkdir(parents=True, exist_ok=True)

    engine = MarketDataEngine()

    tickers = ["AAPL", "MSFT", "SPY", "BND", "GLD"]

    prices = engine.download_prices(
        tickers=tickers,
        start_date="2020-01-01",
        end_date="2026-12-01"
    )

    daily_returns = engine.calculate_daily_returns(prices)

    annual_returns = engine.calculate_annualized_returns(
        daily_returns
    )

    prices.to_csv(data_dir / "historical_prices.csv")
    daily_returns.to_csv(data_dir / "daily_returns.csv")

    print("Assets:", ", ".join(tickers))
    print("Observations:", len(daily_returns))
    print("\nAnnualized Returns (%):")
    print((annual_returns * 100).round(2))
    print(f"\nMarket data saved to {data_dir}")


if __name__ == "__main__":
    main()
