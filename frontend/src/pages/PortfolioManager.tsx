
import { useState } from 'react'

import {
  Wallet,
  DollarSign,
  TrendingUp,
  Plus,
  Trash2,
  Save,
  RotateCcw,
  AlertCircle,
  CheckCircle,
} from 'lucide-react'

import { useNavigate } from 'react-router-dom'

import { usePortfolio } from '../context/PortfolioContext'

import type { Holding } from '../services/api'

import MetricCard from '../components/MetricCard'
import AllocationChart from '../components/AllocationChart'

import {
  defaultHoldings,
  defaultRiskFreeRate,
} from '../data/defaultPortfolio'

const SUPPORTED_ASSETS = [
  'AAPL',
  'MSFT',
  'SPY',
  'BND',
  'GLD',
]

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

const inputClass =
  'w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm outline-none focus:border-primary transition-colors'

export default function PortfolioManager() {

  const {
    holdings,
    riskFreeRate,
    updatePortfolio,
  } = usePortfolio()

  const navigate = useNavigate()

  const [draft, setDraft] = useState<Holding[]>(
    () => holdings.map((holding) => ({ ...holding }))
  )

  const [rate, setRate] = useState(
    riskFreeRate * 100
  )

  const [error, setError] =
    useState<string | null>(null)

  const [success, setSuccess] =
    useState(false)

  const totalValue = draft.reduce(
    (sum, holding) => sum + holding.market_value,
    0
  )

  const totalCost = draft.reduce(
    (sum, holding) => sum + holding.cost_basis,
    0
  )

  const totalGain = totalValue - totalCost

  const weights: Record<string, number> = {}

  if (totalValue > 0) {

    for (const holding of draft) {

      weights[holding.ticker] =
        (weights[holding.ticker] || 0) +
        holding.market_value / totalValue

    }
  }

  const availableAssets = SUPPORTED_ASSETS.filter(
    (ticker) =>
      !draft.some(
        (holding) => holding.ticker === ticker
      )
  )

  const updateHolding = (
    index: number,
    changes: Partial<Holding>
  ) => {

    setDraft((previous) =>
      previous.map((holding, i) =>
        i === index
          ? { ...holding, ...changes }
          : holding
      )
    )

    setSuccess(false)
    setError(null)
  }

  const addHolding = () => {

    const ticker = availableAssets[0]

    if (!ticker) return

    setDraft((previous) => [
      ...previous,
      {
        ticker,
        market_value: 10000,
        cost_basis: 8000,
        holding_days: 365,
      },
    ])

    setSuccess(false)
    setError(null)
  }

  const removeHolding = (index: number) => {

    setDraft((previous) =>
      previous.filter((_, i) => i !== index)
    )

    setSuccess(false)
    setError(null)
  }

  const resetDraft = () => {

    setDraft(
      defaultHoldings.map((holding) => ({
        ...holding,
      }))
    )

    setRate(defaultRiskFreeRate * 100)
    setSuccess(false)
    setError(null)
  }

  const savePortfolio = (
    analyze = false
  ) => {

    try {

      if (
        draft.some(
          (holding) =>
            !SUPPORTED_ASSETS.includes(holding.ticker)
        )
      ) {
        throw new Error(
          'Portfolio contains an unsupported asset.'
        )
      }

      updatePortfolio(draft, rate / 100)

      setError(null)
      setSuccess(true)

      if (analyze) {
        navigate('/')
      }

    } catch (err) {

      setSuccess(false)

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save portfolio.'
      )

    }
  }

  return (

    <div className="space-y-7">


      <div className="flex items-start justify-between gap-4">

        <div>

          <p className="text-xs text-primary font-semibold tracking-widest uppercase">
            Portfolio Management
          </p>

          <h1 className="text-3xl font-bold mt-2">
            Portfolio Manager
          </h1>

          <p className="text-sm text-muted mt-2">
            Manage holdings, investment costs and portfolio
            assumptions.
          </p>

        </div>

        <button
          onClick={() => savePortfolio()}
          className="flex items-center gap-2 bg-primary text-background font-semibold rounded-lg px-4 py-2.5 text-sm hover:opacity-90"
        >

          <Save size={17} />

          Save Portfolio

        </button>

      </div>


      {error && (

        <div className="flex items-center gap-3 bg-negative/10 border border-negative/30 text-negative rounded-lg p-4 text-sm">

          <AlertCircle size={19} />

          {error}

        </div>

      )}

      {success && (

        <div className="flex items-center gap-3 bg-positive/10 border border-positive/30 text-positive rounded-lg p-4 text-sm">

          <CheckCircle size={19} />

          Portfolio saved successfully.

        </div>

      )}


      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">

        <MetricCard
          title="Market Value"
          value={currency(totalValue)}
          description="Total portfolio market value"
          icon={Wallet}
        />

        <MetricCard
          title="Cost Basis"
          value={currency(totalCost)}
          description="Original investment cost"
          icon={DollarSign}
        />

        <MetricCard
          title="Unrealized Gain / Loss"
          value={currency(totalGain)}
          description="Market value minus cost basis"
          icon={TrendingUp}
        />

      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <div className="flex items-center justify-between mb-6">

          <div>

            <h2 className="font-semibold">
              Manage Holdings
            </h2>

            <p className="text-xs text-muted mt-1">
              Edit individual investment positions
            </p>

          </div>

          <button
            onClick={addHolding}
            disabled={availableAssets.length === 0}
            className="flex items-center gap-2 border border-primary/30 text-primary rounded-lg px-3 py-2 text-sm hover:bg-primary/10 disabled:opacity-40"
          >

            <Plus size={16} />

            Add Holding

          </button>

        </div>

        <div className="overflow-x-auto">

          <table className="w-full text-sm">

            <thead>

              <tr className="text-muted text-left border-b border-border">

                <th className="pb-4 px-2 font-medium">
                  Asset
                </th>

                <th className="pb-4 px-2 font-medium">
                  Market Value ($)
                </th>

                <th className="pb-4 px-2 font-medium">
                  Cost Basis ($)
                </th>

                <th className="pb-4 px-2 font-medium">
                  Holding Days
                </th>

                <th className="pb-4 px-2 font-medium">
                  Weight
                </th>

                <th />

              </tr>

            </thead>

            <tbody>

              {draft.map((holding, index) => (

                <tr
                  key={holding.ticker}
                  className="border-b border-border"
                >

                  <td className="py-4 px-2 min-w-28">

                    <select
                      aria-label="Asset ticker"
                      className={inputClass}
                      value={holding.ticker}
                      onChange={(event) =>
                        updateHolding(index, {
                          ticker: event.target.value,
                        })
                      }
                    >

                      {SUPPORTED_ASSETS
                        .filter(
                          (ticker) =>
                            ticker === holding.ticker ||
                            availableAssets.includes(ticker)
                        )
                        .map((ticker) => (

                          <option
                            key={ticker}
                            value={ticker}
                          >
                            {ticker}
                          </option>

                        ))}

                    </select>

                  </td>

                  <td className="py-4 px-2 min-w-36">

                    <input
                      aria-label="Market value"
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={holding.market_value}
                      onChange={(event) =>
                        updateHolding(index, {
                          market_value: Number(
                            event.target.value
                          ),
                        })
                      }
                    />

                  </td>

                  <td className="py-4 px-2 min-w-36">

                    <input
                      aria-label="Cost basis"
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputClass}
                      value={holding.cost_basis}
                      onChange={(event) =>
                        updateHolding(index, {
                          cost_basis: Number(
                            event.target.value
                          ),
                        })
                      }
                    />

                  </td>

                  <td className="py-4 px-2 min-w-28">

                    <input
                      aria-label="Holding days"
                      type="number"
                      min="0"
                      step="1"
                      className={inputClass}
                      value={holding.holding_days}
                      onChange={(event) =>
                        updateHolding(index, {
                          holding_days: Number(
                            event.target.value
                          ),
                        })
                      }
                    />

                  </td>

                  <td className="py-4 px-2 text-primary tabular-nums">

                    {totalValue > 0
                      ? (
                          holding.market_value /
                          totalValue * 100
                        ).toFixed(2)
                      : '0.00'}%

                  </td>

                  <td className="py-4 px-2">

                    <button
                      aria-label={`Remove ${holding.ticker}`}
                      onClick={() =>
                        removeHolding(index)
                      }
                      disabled={draft.length <= 1}
                      className="p-2 rounded-lg text-negative hover:bg-negative/10 disabled:opacity-30"
                    >

                      <Trash2 size={17} />

                    </button>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        <p className="text-xs text-muted mt-4">
          Currently supported assets: AAPL, MSFT, SPY,
          BND and GLD.
        </p>

      </section>

      {/* Allocation and assumptions */}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        <section className="bg-surface border border-border rounded-xl p-6">

          <h2 className="font-semibold mb-5">
            Allocation Preview
          </h2>

          {totalValue > 0 &&
          draft.every(
            (holding) => holding.market_value >= 0
          ) ? (

            <AllocationChart weights={weights} />

          ) : (

            <p className="text-sm text-muted">
              Enter valid positive portfolio values.
            </p>

          )}

        </section>

        <section className="bg-surface border border-border rounded-xl p-6">

          <h2 className="font-semibold">
            Portfolio Assumptions
          </h2>

          <div className="mt-6">

            <label
              htmlFor="risk-free-rate"
              className="text-sm text-muted"
            >
              Annual Risk-Free Rate (%)
            </label>

            <input
              id="risk-free-rate"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={rate}
              onChange={(event) => {
                setRate(Number(event.target.value))
                setSuccess(false)
              }}
              className={`${inputClass} mt-2`}
            />

            <p className="text-xs text-muted mt-3 leading-relaxed">
              Used for risk-adjusted performance metrics
              and portfolio optimization.
            </p>

          </div>

          <div className="mt-6 border-t border-border pt-5">

            <p className="text-sm text-muted">
              Portfolio Currency
            </p>

            <p className="font-medium mt-2">
              USD — US Dollar
            </p>

          </div>

          <div className="mt-6 border-t border-border pt-5">

            <p className="text-sm text-muted">
              Storage
            </p>

            <p className="text-sm mt-2">
              Saved locally in your browser.
            </p>

          </div>

        </section>

      </div>


      <div className="flex items-center justify-between">

        <button
          onClick={resetDraft}
          className="flex items-center gap-2 border border-border rounded-lg px-4 py-2.5 text-sm text-muted hover:text-white hover:bg-panel"
        >

          <RotateCcw size={16} />

          Reset Demo Portfolio

        </button>

        <button
          onClick={() => savePortfolio(true)}
          className="flex items-center gap-2 bg-primary text-background font-semibold rounded-lg px-5 py-2.5 text-sm hover:opacity-90"
        >

          <TrendingUp size={17} />

          Save & Analyze

        </button>

      </div>

      <p className="text-xs text-muted">
        Research and simulation purposes only.
        Use synthetic portfolio data.
      </p>

    </div>
  )
}
