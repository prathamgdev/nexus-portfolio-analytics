
import numpy as np
import pandas as pd


class BenchmarkAnalytics:

    def __init__(
        self,
        risk_free_rate: float = 0.04,
        trading_days: int = 252
    ):
        if not np.isfinite(risk_free_rate) or risk_free_rate < 0:
            raise ValueError("Invalid risk-free rate")

        if trading_days <= 0:
            raise ValueError("Invalid trading days")

        self.risk_free_rate = risk_free_rate
        self.trading_days = trading_days


    def validate_returns(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series
    ) -> pd.DataFrame:

        if (
            portfolio_returns.index.has_duplicates
            or benchmark_returns.index.has_duplicates
        ):
            raise ValueError("Duplicate return dates")

        if not portfolio_returns.index.equals(
            benchmark_returns.index
        ):
            raise ValueError(
                "Portfolio and benchmark dates must match"
            )

        data = pd.DataFrame({
            "Portfolio": portfolio_returns,
            "Benchmark": benchmark_returns
        }).sort_index()

        if len(data) < 2:
            raise ValueError("Insufficient historical observations")

        values = data.to_numpy(dtype=float)

        if not np.isfinite(values).all():
            raise ValueError("Invalid return observations")

        if (values < -1).any():
            raise ValueError("Returns cannot be below -100%")

        return data


    def total_return(self, returns: pd.Series) -> float:

        return float((1 + returns).prod() - 1)

    def annualized_return(self, returns: pd.Series) -> float:

        growth = float((1 + returns).prod())

        return float(
            growth ** (self.trading_days / len(returns)) - 1
        )

    def annualized_volatility(
        self,
        returns: pd.Series
    ) -> float:

        return float(
            returns.std(ddof=1) * np.sqrt(self.trading_days)
        )


    def beta(
        self,
        portfolio: pd.Series,
        benchmark: pd.Series
    ) -> float | None:

        variance = float(benchmark.var(ddof=1))

        if variance <= 1e-15:
            return None

        covariance = float(portfolio.cov(benchmark))

        return covariance / variance


    def alpha(
        self,
        portfolio: pd.Series,
        benchmark: pd.Series
    ) -> float | None:

        beta = self.beta(portfolio, benchmark)

        if beta is None:
            return None

        daily_rf = (
            (1 + self.risk_free_rate)
            ** (1 / self.trading_days)
        ) - 1

        portfolio_excess = portfolio.mean() - daily_rf
        benchmark_excess = benchmark.mean() - daily_rf

        daily_alpha = (
            portfolio_excess
            - beta * benchmark_excess
        )

        return float(daily_alpha * self.trading_days)


    def tracking_error(
        self,
        portfolio: pd.Series,
        benchmark: pd.Series
    ) -> float:

        active_returns = portfolio - benchmark

        return float(
            active_returns.std(ddof=1)
            * np.sqrt(self.trading_days)
        )

    def information_ratio(
        self,
        portfolio: pd.Series,
        benchmark: pd.Series
    ) -> float | None:

        tracking_error = self.tracking_error(
            portfolio,
            benchmark
        )

        if tracking_error <= 1e-12:
            return None

        annualized_active_return = float(
            (portfolio - benchmark).mean()
            * self.trading_days
        )

        return annualized_active_return / tracking_error


    def correlation(
        self,
        portfolio: pd.Series,
        benchmark: pd.Series
    ) -> float | None:

        if (
            portfolio.std(ddof=1) <= 1e-12
            or benchmark.std(ddof=1) <= 1e-12
        ):
            return None

        return float(portfolio.corr(benchmark))


    def maximum_drawdown(
        self,
        returns: pd.Series
    ) -> float:

        wealth = (1 + returns).cumprod()

        running_max = wealth.cummax().clip(lower=1.0)

        drawdown = wealth / running_max - 1

        return float(drawdown.min())


    def analyze(
        self,
        portfolio_returns: pd.Series,
        benchmark_returns: pd.Series,
        initial_capital: float = 100000,
        benchmark_name: str = "SPY"
    ) -> dict:

        if (
            not np.isfinite(initial_capital)
            or initial_capital <= 0
        ):
            raise ValueError("Invalid initial capital")

        data = self.validate_returns(
            portfolio_returns,
            benchmark_returns
        )

        portfolio = data["Portfolio"]
        benchmark = data["Benchmark"]

        portfolio_growth = (1 + portfolio).cumprod()
        benchmark_growth = (1 + benchmark).cumprod()

        portfolio_value = initial_capital * portfolio_growth
        benchmark_value = initial_capital * benchmark_growth

        portfolio_total = self.total_return(portfolio)
        benchmark_total = self.total_return(benchmark)

        portfolio_annualized = self.annualized_return(
            portfolio
        )

        benchmark_annualized = self.annualized_return(
            benchmark
        )

        alpha = self.alpha(portfolio, benchmark)

        active_returns = portfolio - benchmark

        report = {
            "Benchmark": benchmark_name,

            "Initial Capital": initial_capital,

            "Portfolio Final Value":
                float(portfolio_value.iloc[-1]),

            "Benchmark Final Value":
                float(benchmark_value.iloc[-1]),

            "Portfolio Total Return (%)":
                portfolio_total * 100,

            "Benchmark Total Return (%)":
                benchmark_total * 100,

            "Excess Return (%)":
                (portfolio_total - benchmark_total) * 100,

            "Portfolio Annualized Return (%)":
                portfolio_annualized * 100,

            "Benchmark Annualized Return (%)":
                benchmark_annualized * 100,

            "Annualized Return Difference (%)":
                (
                    portfolio_annualized
                    - benchmark_annualized
                ) * 100,

            "Portfolio Volatility (%)":
                self.annualized_volatility(portfolio) * 100,

            "Benchmark Volatility (%)":
                self.annualized_volatility(benchmark) * 100,

            "Alpha (%)":
                alpha * 100 if alpha is not None else None,

            "Beta":
                self.beta(portfolio, benchmark),

            "Tracking Error (%)":
                self.tracking_error(portfolio, benchmark) * 100,

            "Information Ratio":
                self.information_ratio(portfolio, benchmark),

            "Correlation":
                self.correlation(portfolio, benchmark),

            "Portfolio Maximum Drawdown (%)":
                self.maximum_drawdown(portfolio) * 100,

            "Benchmark Maximum Drawdown (%)":
                self.maximum_drawdown(benchmark) * 100,

            "Outperformance Rate (%)":
                float((active_returns > 1e-12).mean() * 100),

            "Underperformance Rate (%)":
                float((active_returns < -1e-12).mean() * 100),

            "Observations": len(data)
        }

        history = pd.DataFrame({
            "Portfolio Value": portfolio_value,

            "Benchmark Value": benchmark_value,

            "Portfolio Daily Return": portfolio,

            "Benchmark Daily Return": benchmark,

            "Portfolio Cumulative Return":
                portfolio_growth - 1,

            "Benchmark Cumulative Return":
                benchmark_growth - 1,

            "Cumulative Excess Return":
                portfolio_growth - benchmark_growth,

            "Active Daily Return": active_returns
        })

        history.index.name = "Date"

        return {
            "report": report,

            "history": history.reset_index().to_dict(
                orient="records"
            )
        }
