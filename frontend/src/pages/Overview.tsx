import { useEffect, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  Activity,
  Gauge,
  RefreshCw,
  AlertCircle,
  LoaderCircle,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import MetricCard from '../components/MetricCard'
import AllocationChart from '../components/AllocationChart'
import PerformanceChart from '../components/PerformanceChart'
import HoldingsTable from '../components/HoldingsTable'

import type { PerformancePoint } from '../components/PerformanceChart'
import { financialAPI } from '../services/api'
import { usePortfolio } from '../context/PortfolioContext'

interface AnalyticsResponse {
  metrics: Record<string, number>
  correlation: Record<string, Record<string, number>>
}

interface BacktestResponse {
  report: Record<string, number>
  test_start: string
  test_end: string
  history: PerformancePoint[]
}

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

function formatMetric(
  value: number | undefined,
  suffix = '',
  digits = 2
) {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${value.toFixed(digits)}${suffix}`
    : 'N/A'
}

export default function Overview() {
  const {
    holdings,
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio()

  const [analytics, setAnalytics] =
    useState<AnalyticsResponse | null>(null)

  const [backtest, setBacktest] =
    useState<BacktestResponse | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      setLoading(true)
      setError(null)
      setAnalytics(null)
      setBacktest(null)

      try {
        const request = {
          weights,
          risk_free_rate: riskFreeRate,
        }

        const [analyticsResponse, backtestResponse] =
          await Promise.all([
            financialAPI.analyzePortfolio(request),
            financialAPI.backtestPortfolio(request),
          ])

        if (active) {
          setAnalytics(analyticsResponse)
          setBacktest(backtestResponse)
        }
      } catch {
        if (active) {
          setError('Unable to load portfolio analytics.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadDashboard()

    return () => {
      active = false
    }
  }, [refreshKey, weights, riskFreeRate])

  const metrics = analytics?.metrics
  const report = backtest?.report

  const riskMetrics = [
    {
      title: 'Maximum Drawdown',
      value: formatMetric(metrics?.['Maximum Drawdown (%)'], '%'),
    },
    {
      title: 'Daily VaR (95%)',
      value: formatMetric(metrics?.['Daily VaR 95% (%)'], '%'),
    },
    {
      title: 'Daily CVaR (95%)',
      value: formatMetric(metrics?.['Daily CVaR 95% (%)'], '%'),
    },
    {
      title: 'Sortino Ratio',
      value: formatMetric(metrics?.['Sortino Ratio'], '', 4),
    },
  ]

  const finalValue = report?.['Final Portfolio Value']
  const totalReturn = report?.['Total Return (%)']

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Portfolio Overview
          </h1>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            <span>Demo Portfolio</span>
            <span>USD</span>
            <span>
              Risk-free rate: {(riskFreeRate * 100).toFixed(2)}%
            </span>
            <span>Historical market data</span>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => setRefreshKey(previous => previous + 1)}
          className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-sm hover:bg-panel disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-md border border-negative/30 bg-negative/10 p-3 text-sm text-negative">
          <AlertCircle size={17} />
          {error}
        </div>
      )}

      {loading && (
        <div role="status" className="flex items-center gap-2 text-sm text-muted">
          <LoaderCircle size={15} className="animate-spin text-primary" />
          Loading portfolio analytics
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Portfolio Value"
          value={currency(portfolioValue)}
          description="Current holdings"
          icon={Wallet}
        />

        <MetricCard
          title="Annualized Return"
          value={formatMetric(metrics?.['Annualized Return (%)'], '%')}
          description="Historical return"
          icon={TrendingUp}
        />

        <MetricCard
          title="Volatility"
          value={formatMetric(metrics?.['Annualized Volatility (%)'], '%')}
          description="Annualized standard deviation"
          icon={Activity}
        />

        <MetricCard
          title="Sharpe Ratio"
          value={formatMetric(metrics?.['Sharpe Ratio'], '', 4)}
          description="Risk-adjusted return"
          icon={Gauge}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <section className="min-w-0 rounded-lg border border-border bg-surface p-5 xl:col-span-2">
          <h2 className="font-semibold">
            Historical Performance
          </h2>

          <p className="mt-1 text-xs text-muted">
            {backtest
              ? `${backtest.test_start.slice(0, 10)} to ${backtest.test_end.slice(0, 10)}`
              : 'Historical backtest'}
            {' | $100,000 initial capital'}
          </p>

          <div className="mb-4 mt-5 grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-muted">
                Final Portfolio Value
              </p>

              <p className="mt-1 text-xl font-semibold tabular-nums">
                {typeof finalValue === 'number' && Number.isFinite(finalValue)
                  ? currency(finalValue)
                  : 'N/A'}
              </p>
            </div>

            <div>
              <p className="text-xs text-muted">Total Return</p>

              <p className={`mt-1 text-xl font-semibold tabular-nums ${
                typeof totalReturn !== 'number' || !Number.isFinite(totalReturn)
                  ? 'text-muted'
                  : totalReturn < 0
                    ? 'text-negative'
                    : 'text-positive'
              }`}>
                {formatMetric(totalReturn, '%')}
              </p>
            </div>
          </div>

          {backtest?.history?.length ? (
            <PerformanceChart history={backtest.history} />
          ) : (
            <div className="flex h-80 items-center justify-center text-sm text-muted">
              {loading ? 'Loading performance' : 'No historical data available'}
            </div>
          )}
        </section>

        <section className="min-w-0 rounded-lg border border-border bg-surface p-5">
          <h2 className="mb-4 font-semibold">Asset Allocation</h2>
          <AllocationChart weights={weights} />
        </section>
      </div>

      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="font-semibold">Risk Metrics</h2>

        <div className="mt-5 grid grid-cols-2 gap-5 xl:grid-cols-4">
          {riskMetrics.map(metric => (
            <div key={metric.title}>
              <p className="text-xs text-muted">{metric.title}</p>
              <p className="mt-2 text-xl font-semibold tabular-nums">
                {metric.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="min-w-0 rounded-lg border border-border bg-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-semibold">Portfolio Holdings</h2>

          <Link
            to="/portfolio"
            className="text-sm text-primary hover:underline"
          >
            Manage holdings
          </Link>
        </div>

        <div className="overflow-x-auto">
          <HoldingsTable holdings={holdings} />
        </div>
      </section>

      <p className="text-xs leading-relaxed text-muted">
        For research and educational purposes.
        Historical performance does not guarantee future results.
      </p>
    </div>
  )
}
