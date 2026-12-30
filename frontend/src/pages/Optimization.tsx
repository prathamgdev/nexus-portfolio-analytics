
import { useEffect, useState } from 'react'
import {
  TrendingUp,
  Shield,
  Target,
  PieChart,
  RefreshCw,
  ArrowLeftRight,
  Activity,
  AlertCircle,
} from 'lucide-react'

import { usePortfolio } from '../context/PortfolioContext'

import { optimizationAPI } from '../services/api'

import type {
  OptimizationStrategy,
  OptimizationResponse,
  EfficientFrontierResponse,
} from '../services/api'

import MetricCard from '../components/MetricCard'
import EfficientFrontierChart from '../components/EfficientFrontierChart'
import AllocationComparison from '../components/AllocationComparison'
import AllocationChart from '../components/AllocationChart'

const strategies = [
  {
    id: 'maximum_sharpe',
    name: 'Maximum Sharpe',
    description: 'Maximize risk-adjusted returns',
    icon: TrendingUp,
  },
  {
    id: 'minimum_variance',
    name: 'Minimum Variance',
    description: 'Minimize portfolio volatility',
    icon: Shield,
  },
  {
    id: 'maximum_return',
    name: 'Maximum Return',
    description: 'Maximize estimated returns',
    icon: Target,
  },
  {
    id: 'equal_weight',
    name: 'Equal Weight',
    description: 'Equal allocation across assets',
    icon: PieChart,
  },
] as const

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

export default function Optimization() {
  const {
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio()

  const [strategy, setStrategy] =
    useState<OptimizationStrategy>('maximum_sharpe')

  const [result, setResult] =
    useState<OptimizationResponse | null>(null)

  const [frontier, setFrontier] =
    useState<EfficientFrontierResponse | null>(null)

  const [loading, setLoading] = useState(true)
  const [frontierLoading, setFrontierLoading] =
    useState(true)

  const [error, setError] = useState('')
  const [frontierError, setFrontierError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  const [previousRefreshKey, setPreviousRefreshKey] =
    useState(refreshKey)

  const [previousOptimization, setPreviousOptimization] =
    useState({ strategy, riskFreeRate, refreshKey })

  if (previousRefreshKey !== refreshKey) {
    setPreviousRefreshKey(refreshKey)
    setFrontierLoading(true)
    setFrontierError('')
  }

  if (
    previousOptimization.strategy !== strategy ||
    previousOptimization.riskFreeRate !== riskFreeRate ||
    previousOptimization.refreshKey !== refreshKey
  ) {
    setPreviousOptimization({
      strategy,
      riskFreeRate,
      refreshKey,
    })

    setLoading(true)
    setError('')
    setResult(null)
  }


  useEffect(() => {
    let active = true

    optimizationAPI
      .getEfficientFrontier()
      .then((data) => {
        if (active) setFrontier(data)
      })
      .catch((err) => {
        if (active) {
          setFrontierError(
            err instanceof Error
              ? err.message
              : 'Unable to load efficient frontier'
          )
        }
      })
      .finally(() => {
        if (active) setFrontierLoading(false)
      })

    return () => {
      active = false
    }
  }, [refreshKey])


  useEffect(() => {
    let active = true

    optimizationAPI
      .optimize(strategy, riskFreeRate)
      .then((data) => {
        if (active) setResult(data)
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : 'Optimization failed'
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [strategy, riskFreeRate, refreshKey])

  const optimizedWeights = result?.weights ?? {}

  const assets = Array.from(
    new Set([
      ...Object.keys(weights),
      ...Object.keys(optimizedWeights),
    ])
  ).sort()

  const trades = assets.map((ticker) => {
    const currentWeight = weights[ticker] ?? 0
    const targetWeight = optimizedWeights[ticker] ?? 0

    const currentValue =
      currentWeight * portfolioValue

    const targetValue =
      targetWeight * portfolioValue

    const tradeValue =
      targetValue - currentValue

    return {
      ticker,
      currentWeight,
      targetWeight,
      currentValue,
      targetValue,
      tradeValue,
      action:
        Math.abs(tradeValue) < 1
          ? 'HOLD'
          : tradeValue > 0
            ? 'BUY'
            : 'SELL',
    }
  })

  const turnover =
    trades.reduce(
      (sum, trade) =>
        sum +
        Math.abs(
          trade.targetWeight - trade.currentWeight
        ),
      0
    ) / 2

  const estimatedBuy = trades.reduce(
    (sum, trade) =>
      sum + Math.max(0, trade.tradeValue),
    0
  )

  const estimatedSell = trades.reduce(
    (sum, trade) =>
      sum + Math.max(0, -trade.tradeValue),
    0
  )

  const report = result?.report

  return (
    <div className="space-y-6">


      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Portfolio Optimization
          </h1>

          <p className="mt-1 text-sm text-muted">
            Quantitative asset allocation and
            risk-return optimization
          </p>
        </div>

        <button
          onClick={() =>
            setRefreshKey((previous) => previous + 1)
          }
          disabled={loading || frontierLoading}
          className="flex items-center gap-2 rounded-lg
                     border border-border bg-surface
                     px-4 py-2 text-sm text-white
                     hover:bg-panel disabled:opacity-50"
        >
          <RefreshCw
            size={16}
            className={
              loading || frontierLoading
                ? 'animate-spin'
                : ''
            }
          />
          Refresh Analysis
        </button>
      </div>


      <div>
        <h2 className="mb-3 text-lg font-semibold text-white">
          Optimization Strategy
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

          {strategies.map((item) => {
            const Icon = item.icon
            const selected = strategy === item.id

            return (
              <button
                key={item.id}
                onClick={() => setStrategy(item.id)}
                className={`rounded-xl border p-4
                  text-left transition-all
                  ${
                    selected
                      ? 'border-cyan-500 bg-cyan-500/10'
                      : 'border-border bg-surface hover:border-cyan-500/50'
                  }`}
              >
                <Icon
                  size={22}
                  className={
                    selected
                      ? 'text-cyan-400'
                      : 'text-muted'
                  }
                />

                <h3 className="mt-3 font-semibold text-white">
                  {item.name}
                </h3>

                <p className="mt-1 text-xs text-muted">
                  {item.description}
                </p>

                {selected && (
                  <span className="mt-3 inline-block rounded-full bg-cyan-500/10 px-2 py-1 text-xs text-cyan-400">
                    Active Strategy
                  </span>
                )}
              </button>
            )
          })}

        </div>
      </div>


      <div className="flex flex-wrap gap-6 rounded-xl border border-border bg-surface p-4">

        <div>
          <p className="text-xs text-muted">
            Active Portfolio Value
          </p>
          <p className="mt-1 font-semibold text-white">
            {formatCurrency(portfolioValue)}
          </p>
        </div>

        <div>
          <p className="text-xs text-muted">
            Risk-Free Rate
          </p>
          <p className="mt-1 font-semibold text-white">
            {(riskFreeRate * 100).toFixed(2)}%
          </p>
        </div>

        <div>
          <p className="text-xs text-muted">
            Current Holdings
          </p>
          <p className="mt-1 font-semibold text-white">
            {Object.keys(weights).length}
          </p>
        </div>

      </div>


      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-400">
          <AlertCircle size={20} />
          {error}
        </div>
      )}


      {loading && (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">

          <RefreshCw
            size={28}
            className="mx-auto animate-spin text-cyan-400"
          />

          <p className="mt-3 text-sm text-muted">
            Computing optimal portfolio allocation...
          </p>

        </div>
      )}


      {!loading && result && report && (
        <>


          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

            <MetricCard
              title="Expected Return"
              value={`${report['Expected Return (%)'].toFixed(2)}%`}
              description="Estimated annualized return"
              icon={TrendingUp}
            />

            <MetricCard
              title="Portfolio Volatility"
              value={`${report['Volatility (%)'].toFixed(2)}%`}
              description="Estimated annualized risk"
              icon={Activity}
            />

            <MetricCard
              title="Sharpe Ratio"
              value={report['Sharpe Ratio'].toFixed(3)}
              description="Risk-adjusted performance"
              icon={Target}
            />

            <MetricCard
              title="Estimated Turnover"
              value={`${(turnover * 100).toFixed(2)}%`}
              description="One-way portfolio turnover"
              icon={ArrowLeftRight}
            />

          </div>


          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

            <div className="rounded-xl border border-border bg-surface p-5 xl:col-span-2">

              <h2 className="text-lg font-semibold text-white">
                Efficient Frontier
              </h2>

              <p className="mb-4 mt-1 text-xs text-muted">
                Estimated risk-return trade-off
                across feasible portfolios
              </p>

              {frontierLoading ? (
                <p className="py-12 text-center text-muted">
                  Loading efficient frontier...
                </p>
              ) : frontierError ? (
                <p className="py-12 text-center text-red-400">
                  {frontierError}
                </p>
              ) : frontier ? (
                <EfficientFrontierChart
                  frontier={frontier.frontier}
                  optimized={{
                    expectedReturn:
                      report['Expected Return (%)'],
                    volatility:
                      report['Volatility (%)'],
                  }}
                />
              ) : null}

            </div>

            <div className="rounded-xl border border-border bg-surface p-5">

              <h2 className="text-lg font-semibold text-white">
                Optimized Allocation
              </h2>

              <p className="mb-4 mt-1 text-xs text-muted">
                Target portfolio composition
              </p>

              <AllocationChart
                weights={optimizedWeights}
              />

            </div>

          </div>


          <div className="rounded-xl border border-border bg-surface p-5">

            <h2 className="text-lg font-semibold text-white">
              Current vs Optimized Allocation
            </h2>

            <p className="mb-4 mt-1 text-xs text-muted">
              Compare existing holdings against
              the selected target portfolio
            </p>

            <AllocationComparison
              currentWeights={weights}
              optimizedWeights={optimizedWeights}
              portfolioValue={portfolioValue}
            />

          </div>


          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-sm text-muted">
                Estimated Buy Orders
              </p>
              <p className="mt-2 text-2xl font-bold text-green-400">
                {formatCurrency(estimatedBuy)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-sm text-muted">
                Estimated Sell Orders
              </p>
              <p className="mt-2 text-2xl font-bold text-red-400">
                {formatCurrency(estimatedSell)}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-sm text-muted">
                Gross Trading Volume
              </p>
              <p className="mt-2 text-2xl font-bold text-white">
                {formatCurrency(
                  estimatedBuy + estimatedSell
                )}
              </p>
            </div>

          </div>


          <div className="rounded-xl border border-border bg-surface p-5">

            <h2 className="text-lg font-semibold text-white">
              Illustrative Rebalancing Trades
            </h2>

            <p className="mb-4 mt-1 text-xs text-muted">
              Estimated trades required to reach
              the target allocation before taxes and fees
            </p>

            <div className="overflow-x-auto">

              <table className="w-full whitespace-nowrap text-sm">

                <thead>
                  <tr className="border-b border-border text-left text-muted">

                    <th className="p-3">Asset</th>
                    <th className="p-3">Current Weight</th>
                    <th className="p-3">Target Weight</th>
                    <th className="p-3">Current Value</th>
                    <th className="p-3">Target Value</th>
                    <th className="p-3">Trade Amount</th>
                    <th className="p-3">Action</th>

                  </tr>
                </thead>

                <tbody>

                  {trades.map((trade) => (
                    <tr
                      key={trade.ticker}
                      className="border-b border-border/50 text-white"
                    >

                      <td className="p-3 font-semibold">
                        {trade.ticker}
                      </td>

                      <td className="p-3">
                        {(trade.currentWeight * 100).toFixed(2)}%
                      </td>

                      <td className="p-3">
                        {(trade.targetWeight * 100).toFixed(2)}%
                      </td>

                      <td className="p-3">
                        {formatCurrency(trade.currentValue)}
                      </td>

                      <td className="p-3">
                        {formatCurrency(trade.targetValue)}
                      </td>

                      <td className={`p-3 ${
                        trade.tradeValue > 0
                          ? 'text-green-400'
                          : trade.tradeValue < 0
                            ? 'text-red-400'
                            : 'text-muted'
                      }`}>
                        {formatCurrency(trade.tradeValue)}
                      </td>

                      <td className="p-3">

                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          trade.action === 'BUY'
                            ? 'bg-green-500/10 text-green-400'
                            : trade.action === 'SELL'
                              ? 'bg-red-500/10 text-red-400'
                              : 'bg-gray-500/10 text-gray-400'
                        }`}>
                          {trade.action}
                        </span>

                      </td>

                    </tr>
                  ))}

                </tbody>

              </table>

            </div>

          </div>


          <div className="rounded-xl border border-border bg-surface p-5">

            <h2 className="font-semibold text-white">
              Optimization Methodology
            </h2>

            <div className="mt-3 space-y-2 text-sm text-muted">

              <p>
                Portfolio optimization uses historical
                asset return estimates and covariance
                relationships to calculate target weights.
              </p>

              <p>
                The efficient frontier represents the
                estimated risk-return trade-off across
                feasible portfolios.
              </p>

              <p>
                Turnover is calculated as half the sum
                of absolute allocation changes.
              </p>

              <p>
                Expected returns are model estimates,
                not guaranteed future performance.
              </p>

            </div>

            <div className="mt-4 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-4">

              <p className="text-sm font-medium text-cyan-400">
                Next Step: Transition Analysis
              </p>

              <p className="mt-1 text-xs text-muted">
                Optimization does not account for individual
                capital gains taxes, exit charges or transaction
                fees. Use the Transition Lab to evaluate
                whether rebalancing is economically beneficial.
              </p>

            </div>

          </div>

        </>
      )}

    </div>
  )
}
