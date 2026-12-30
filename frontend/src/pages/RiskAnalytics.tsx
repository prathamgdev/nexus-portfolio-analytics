
import { useEffect, useState } from 'react'

import {
  Activity,
  TrendingDown,
  ShieldAlert,
  Shield,
  Gauge,
  TrendingUp,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react'

import { usePortfolio } from '../context/PortfolioContext'

import { financialAPI } from '../services/api'

import MetricCard from '../components/MetricCard'
import CorrelationHeatmap from '../components/CorrelationHeatmap'
import DrawdownChart from '../components/DrawdownChart'

import type {
  DrawdownPoint,
} from '../components/DrawdownChart'

interface AnalyticsResponse {
  metrics: Record<string, number>
  correlation: Record<string, Record<string, number>>
}

interface BacktestResponse {
  report: Record<string, number>
  test_start: string
  test_end: string
  history: DrawdownPoint[]
}

const formatMetric = (
  value: number | undefined,
  suffix = '',
  digits = 2
) => {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value)
  ) {
    return '—'
  }

  return `${value.toFixed(digits)}${suffix}`
}

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

export default function RiskAnalytics() {

  const {
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio()

  const [analytics, setAnalytics] =
    useState<AnalyticsResponse | null>(null)

  const [backtest, setBacktest] =
    useState<BacktestResponse | null>(null)

  const [loading, setLoading] = useState(true)

  const [error, setError] =
    useState<string | null>(null)

  const [refreshKey, setRefreshKey] =
    useState(0)

  useEffect(() => {

    let active = true

    const loadRiskData = async () => {

      setLoading(true)
      setError(null)
      setAnalytics(null)
      setBacktest(null)

      try {

        const request = {
          weights,
          risk_free_rate: riskFreeRate,
        }

        const [
          analyticsResponse,
          backtestResponse,
        ] = await Promise.all([

          financialAPI.analyzePortfolio(request),

          financialAPI.backtestPortfolio(request),

        ])

        if (active) {
          setAnalytics(analyticsResponse)
          setBacktest(backtestResponse)
        }

      } catch (err) {

        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load risk analytics.'
          )
        }

      } finally {

        if (active) {
          setLoading(false)
        }

      }
    }

    void loadRiskData()

    return () => {
      active = false
    }

  }, [weights, riskFreeRate, refreshKey])

  const metrics = analytics?.metrics

  const var95 = metrics?.['Daily VaR 95% (%)']

  const cvar95 = metrics?.['Daily CVaR 95% (%)']

  const dollarVaR =
    typeof var95 === 'number' &&
    Number.isFinite(var95)
      ? portfolioValue * var95 / 100
      : null

  const dollarCVaR =
    typeof cvar95 === 'number' &&
    Number.isFinite(cvar95)
      ? portfolioValue * cvar95 / 100
      : null

  return (

    <div className="space-y-7">


      <div className="flex items-start justify-between gap-4">

        <div>

          <p className="text-xs text-primary font-semibold tracking-widest uppercase">
            Risk Intelligence
          </p>

          <h1 className="text-3xl font-bold mt-2">
            Risk Analytics
          </h1>

          <p className="text-sm text-muted mt-2">
            Analyze portfolio volatility, downside risk,
            asset correlations and risk-adjusted performance.
          </p>

        </div>

        <button
          disabled={loading}
          onClick={() =>
            setRefreshKey((previous) => previous + 1)
          }
          className="flex items-center gap-2 bg-surface border border-border rounded-lg px-4 py-2 text-sm hover:bg-panel disabled:opacity-50"
        >

          <RefreshCw
            size={16}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh

        </button>

      </div>


      <div className="flex flex-wrap items-center gap-3 text-xs text-muted">

        <span className="bg-primary/10 text-primary px-3 py-1.5 rounded-md">
          Active Portfolio
        </span>

        <span>
          Portfolio Value: {currency(portfolioValue)}
        </span>

        <span>•</span>

        <span>
          Risk-Free Rate: {(riskFreeRate * 100).toFixed(2)}%
        </span>

      </div>


      {loading && (

        <div className="flex items-center gap-2 text-sm text-muted">

          <LoaderCircle
            size={17}
            className="animate-spin text-primary"
          />

          Calculating portfolio risk...

        </div>

      )}

      {error && (

        <div className="flex items-center gap-3 bg-negative/10 border border-negative/30 text-negative rounded-lg p-4 text-sm">

          <AlertCircle size={20} />

          {error}

        </div>

      )}


      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">

        <MetricCard
          title="Annualized Volatility"
          value={formatMetric(
            metrics?.['Annualized Volatility (%)'],
            '%'
          )}
          description="Historical return variability"
          icon={Activity}
        />

        <MetricCard
          title="Maximum Drawdown"
          value={formatMetric(
            metrics?.['Maximum Drawdown (%)'],
            '%'
          )}
          description="Largest historical decline"
          icon={TrendingDown}
        />

        <MetricCard
          title="Daily VaR (95%)"
          value={formatMetric(var95, '%')}
          description="Estimated daily loss threshold"
          icon={ShieldAlert}
        />

        <MetricCard
          title="Daily CVaR (95%)"
          value={formatMetric(cvar95, '%')}
          description="Average loss in worst 5% of outcomes"
          icon={Shield}
        />

      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <h2 className="font-semibold">
          Monetary Risk Exposure
        </h2>

        <p className="text-xs text-muted mt-1">
          Estimated downside exposure based on current
          portfolio value
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-6">

          <div className="bg-panel border border-border rounded-xl p-5">

            <p className="text-sm text-muted">
              Daily Value at Risk
            </p>

            <p className="text-3xl font-semibold text-negative mt-3 tabular-nums">

              {dollarVaR !== null
                ? currency(dollarVaR)
                : '—'}

            </p>

            <p className="text-xs text-muted mt-3 leading-relaxed">
              Estimated daily loss threshold at the
              95% confidence level. Larger losses
              remain possible.
            </p>

          </div>

          <div className="bg-panel border border-border rounded-xl p-5">

            <p className="text-sm text-muted">
              Daily Conditional Value at Risk
            </p>

            <p className="text-3xl font-semibold text-negative mt-3 tabular-nums">

              {dollarCVaR !== null
                ? currency(dollarCVaR)
                : '—'}

            </p>

            <p className="text-xs text-muted mt-3 leading-relaxed">
              Estimated average loss in the worst
              5% of daily return outcomes.
            </p>

          </div>

        </div>

      </section>


      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        <section className="xl:col-span-2 bg-surface border border-border rounded-xl p-6">

          <h2 className="font-semibold">
            Asset Correlation Matrix
          </h2>

          <p className="text-xs text-muted mt-1 mb-6">
            Historical relationships between asset returns
          </p>

          {analytics?.correlation ? (

            <CorrelationHeatmap
              correlation={analytics.correlation}
            />

          ) : (

            <div className="h-64 flex items-center justify-center text-sm text-muted">
              {loading
                ? 'Loading correlation matrix...'
                : 'Correlation data unavailable'}
            </div>

          )}

        </section>

        <section className="bg-surface border border-border rounded-xl p-6">

          <h2 className="font-semibold">
            Risk-Adjusted Performance
          </h2>

          <p className="text-xs text-muted mt-1">
            Return efficiency relative to risk
          </p>

          <div className="space-y-5 mt-6">

            <div className="bg-panel rounded-lg p-5">

              <div className="flex items-center justify-between">

                <p className="text-sm text-muted">
                  Sharpe Ratio
                </p>

                <Gauge
                  size={19}
                  className="text-primary"
                />

              </div>

              <p className="text-3xl font-semibold mt-3">

                {formatMetric(
                  metrics?.['Sharpe Ratio'],
                  '',
                  4
                )}

              </p>

              <p className="text-xs text-muted mt-3">
                Excess return per unit of total risk
              </p>

            </div>

            <div className="bg-panel rounded-lg p-5">

              <div className="flex items-center justify-between">

                <p className="text-sm text-muted">
                  Sortino Ratio
                </p>

                <TrendingUp
                  size={19}
                  className="text-primary"
                />

              </div>

              <p className="text-3xl font-semibold mt-3">

                {formatMetric(
                  metrics?.['Sortino Ratio'],
                  '',
                  4
                )}

              </p>

              <p className="text-xs text-muted mt-3">
                Excess return relative to downside risk
              </p>

            </div>

          </div>

        </section>

      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <h2 className="font-semibold">
          Historical Drawdown
        </h2>

        <p className="text-xs text-muted mt-1">

          {backtest
            ? `${backtest.test_start.slice(0, 10)} — ${backtest.test_end.slice(0, 10)}`
            : 'Portfolio decline from historical peaks'}

        </p>

        <div className="mt-5 mb-4">

          <p className="text-xs text-muted">
            Maximum Backtested Drawdown
          </p>

          <p className="text-3xl font-semibold text-negative mt-2">

            {formatMetric(
              backtest?.report['Maximum Drawdown (%)'],
              '%'
            )}

          </p>

        </div>

        {backtest?.history?.length ? (

          <DrawdownChart history={backtest.history} />

        ) : (

          <div className="h-80 flex items-center justify-center text-sm text-muted">

            {loading
              ? 'Loading drawdown history...'
              : 'Drawdown history unavailable'}

          </div>

        )}

      </section>


      <section className="bg-surface border border-border rounded-xl p-6">

        <h2 className="font-semibold">
          Risk Methodology
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">

          <div>

            <p className="text-sm font-medium">
              Historical Risk
            </p>

            <p className="text-xs text-muted mt-2 leading-relaxed">
              Volatility, drawdown and tail-risk metrics
              are calculated from historical portfolio
              return data.
            </p>

          </div>

          <div>

            <p className="text-sm font-medium">
              Confidence Level
            </p>

            <p className="text-xs text-muted mt-2 leading-relaxed">
              Daily VaR and CVaR are reported at the
              95% confidence level.
            </p>

          </div>

          <div>

            <p className="text-sm font-medium">
              Correlation Analysis
            </p>

            <p className="text-xs text-muted mt-2 leading-relaxed">
              Correlation coefficients range from -1
              to +1 and describe historical relationships
              between asset returns.
            </p>

          </div>

          <div>

            <p className="text-sm font-medium">
              Backtesting
            </p>

            <p className="text-xs text-muted mt-2 leading-relaxed">
              The drawdown chart uses the backtesting
              period, which may differ from the broader
              analytics dataset.
            </p>

          </div>

        </div>

      </section>

      <p className="text-xs text-muted pb-4">
        Research and educational purposes only.
        Historical risk estimates do not guarantee
        future outcomes.
      </p>

    </div>
  )
}
