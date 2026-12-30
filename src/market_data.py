
import yfinance as yf
import pandas as pd
import numpy as np


class MarketDataEngine:

    def download_prices(self, tickers, start_date, end_date):

        if isinstance(tickers, str):
            tickers = [tickers]

        if not tickers:
            raise ValueError("At least one ticker is required")

        data = yf.download(
            tickers,
            start=start_date,
            end=end_date,
            auto_adjust=True,
            progress=False
        )

        if data.empty:
            raise ValueError("No market data available")

        prices = data["Close"]

        if isinstance(prices, pd.Series):
            prices = prices.to_frame(name=tickers[0])

        missing = [
            ticker for ticker in tickers
            if ticker not in prices.columns
            or prices[ticker].isna().all()
        ]

        if missing:
            raise ValueError(f"Missing market data: {missing}")

        prices = prices[tickers]
        prices = prices.sort_index().dropna()

        if len(prices) < 2:
            raise ValueError("Insufficient historical data")

        return prices

    def calculate_daily_returns(self, prices):

        return prices.pct_change(fill_method=None).dropna()

    def calculate_log_returns(self, prices):

        return np.log(prices / prices.shift(1)).dropna()

    def calculate_cumulative_returns(self, daily_returns):

        return (1 + daily_returns).cumprod() - 1

    def calculate_annualized_returns(self, daily_returns):

        periods = len(daily_returns)

        if periods == 0:
            raise ValueError("Returns cannot be empty")

        return (
            (1 + daily_returns).prod()
            ** (252 / periods)
        ) - 1
