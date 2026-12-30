
import { useState } from 'react'

import {
  Clock,
  TrendingUp,
  Target,
  Download,
  Info,
  AlertTriangle,
  ChartNoAxesCombined,
} from 'lucide-react'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts'

import type {
  BreakEvenAnalysis as BreakEvenMetrics,
  BreakEvenResponse,
} from '../services/api'


interface Props {
  analysis: BreakEvenResponse
  fullTransitionFeasible: boolean
}


type ChartMode = 'wealth' | 'advantage'


const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)


const signedCurrency = (value: number) =>
  `${value > 0 ? '+' : ''}${currency(value)}`


const percent = (value: number) =>
  `${value.toFixed(2)}%`


const signedPercent = (value: number) =>
  `${value > 0 ? '+' : ''}${value.toFixed(2)}%`


const valueColor = (value: number) =>
  value > 0
    ? 'text-positive'
    : value < 0
      ? 'text-negative'
      : 'text-muted'


function breakEvenLabel(
  metrics: BreakEvenMetrics
) {

  if (metrics.status === 'unachievable') {
    return 'Not achievable'
  }

  if (metrics.status === 'immediate') {
    return 'Immediate'
  }

  if (metrics.break_even_years === null) {
    return 'Unavailable'
  }

  return `${metrics.break_even_years.toFixed(2)} years`
}


function statusLabel(
  status: BreakEvenMetrics['status']
) {

  switch (status) {

    case 'immediate':
      return 'No initial recovery period'

    case 'within_horizon':
      return 'Within investment horizon'

    case 'beyond_horizon':
      return 'Beyond investment horizon'

    case 'unachievable':
      return 'Cannot recover under assumed returns'
  }
}


function statusColor(
  status: BreakEvenMetrics['status']
) {

  if (
    status === 'immediate' ||
    status === 'within_horizon'
  ) {
    return 'text-positive'
  }

  if (status === 'beyond_horizon') {
    return 'text-amber-400'
  }

  return 'text-negative'
}



function StrategyCard({
  title,
  metrics,
  feasible,
}: {
  title: string
  metrics: BreakEvenMetrics
  feasible: boolean
}) {

  return (

    <div className="rounded-xl border border-border bg-panel p-5">

      <div className="flex items-center justify-between gap-3">

        <p className="text-sm font-medium text-muted">
          {title}
        </p>

        <Clock size={19} className="text-primary" />

      </div>

      <h3 className={`mt-4 text-2xl font-bold ${
        statusColor(metrics.status)
      }`}>
        {breakEvenLabel(metrics)}
      </h3>

      {metrics.break_even_months !== null && (

        <p className="mt-1 text-sm text-muted">

          {metrics.break_even_months.toFixed(1)} months

        </p>

      )}

      <p className={`mt-3 text-xs ${
        statusColor(metrics.status)
      }`}>

        {statusLabel(metrics.status)}

      </p>

      <div className="mt-5 space-y-3 border-t border-border pt-4">

        <div className="flex justify-between text-sm">

          <span className="text-muted">
            Transition cost
          </span>

          <span>
            {currency(metrics.transition_cost)}
          </span>

        </div>

        <div className="flex justify-between text-sm">

          <span className="text-muted">
            Expected return
          </span>

          <span>
            {percent(metrics.proposed_return_pct)}
          </span>

        </div>

        <div className="flex justify-between text-sm">

          <span className="text-muted">
            Required return
          </span>

          <span>
            {percent(metrics.required_return_pct)}
          </span>

        </div>

      </div>

      {!feasible && (

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3">

          <AlertTriangle
            size={16}
            className="mt-0.5 shrink-0 text-amber-400"
          />

          <p className="text-xs text-amber-400">

            Exceeds the selected turnover constraint.
            Shown for comparison only.

          </p>

        </div>

      )}

    </div>
  )
}



export default function BreakEvenAnalysis({
  analysis,
  fullTransitionFeasible,
}: Props) {

  const [chartMode, setChartMode] =
    useState<ChartMode>('wealth')

  const optimal = analysis.optimal

  const full = analysis.full

  const projection = analysis.wealth_projection

  const horizon = analysis.investment_horizon



  function exportCSV() {

    const headers = [
      'Month',
      'Year',
      'Retain Wealth',
      'Optimal Wealth',
      'Full Wealth',
      'Optimal Advantage',
      'Full Advantage',
    ]

    const rows = projection.map(point => [

      point.month,

      point.year,

      point.retain_wealth,

      point.optimal_wealth,

      point.full_wealth,

      point.optimal_advantage,

      point.full_advantage,

    ].join(','))

    const csv = [
      headers.join(','),
      ...rows,
    ].join('\n')

    const blob = new Blob(
      [csv],
      { type: 'text/csv;charset=utf-8;' }
    )

    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')

    link.href = url

    link.download =
      'nexus-break-even-analysis.csv'

    document.body.appendChild(link)

    link.click()

    link.remove()

    URL.revokeObjectURL(url)
  }



  const comparisonRows = [

    {
      label: 'Transition cost',
      optimal: currency(optimal.transition_cost),
      full: currency(full.transition_cost),
    },

    {
      label: 'Transition cost (%)',
      optimal: percent(optimal.transition_cost_pct),
      full: percent(full.transition_cost_pct),
    },

    {
      label: 'Net invested capital',
      optimal: currency(optimal.net_portfolio_value),
      full: currency(full.net_portfolio_value),
    },

    {
      label: 'Expected annual return',
      optimal: percent(optimal.proposed_return_pct),
      full: percent(full.proposed_return_pct),
    },

    {
      label: 'Return improvement',
      optimal: `${optimal.return_spread_pct.toFixed(2)} pp`,
      full: `${full.return_spread_pct.toFixed(2)} pp`,
    },

    {
      label: 'Break-even period',
      optimal: breakEvenLabel(optimal),
      full: breakEvenLabel(full),
    },

    {
      label: 'Required annual return',
      optimal: percent(optimal.required_return_pct),
      full: percent(full.required_return_pct),
    },

    {
      label: 'Projected terminal wealth',
      optimal: currency(optimal.proposed_terminal_wealth),
      full: currency(full.proposed_terminal_wealth),
    },

    {
      label: 'Wealth advantage',
      optimal: signedCurrency(optimal.wealth_advantage),
      full: signedCurrency(full.wealth_advantage),
    },

    {
      label: 'Relative wealth advantage',
      optimal: signedPercent(optimal.wealth_advantage_pct),
      full: signedPercent(full.wealth_advantage_pct),
    },

    {
      label: 'Break-even within horizon',
      optimal: optimal.within_horizon ? 'Yes' : 'No',
      full: full.within_horizon ? 'Yes' : 'No',
    },

    {
      label: 'Turnover constraint',
      optimal: 'Satisfied',
      full: fullTransitionFeasible
        ? 'Satisfied'
        : 'Exceeded',
    },
  ]


  return (

    <section className="space-y-6">


      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <div className="flex items-center gap-3">

            <ChartNoAxesCombined
              size={24}
              className="text-primary"
            />

            <h2 className="text-xl font-bold">

              Transition Break-even Analysis

            </h2>

          </div>

          <p className="mt-2 text-sm text-muted">

            Evaluate transition cost recovery and
            long-term wealth outcomes.

          </p>

        </div>

        <button
          onClick={exportCSV}
          className="flex items-center gap-2 rounded-lg border border-border bg-panel px-4 py-2 text-sm transition hover:border-primary"
        >

          <Download size={16} />

          Export CSV

        </button>

      </div>



      <div className="grid gap-4 lg:grid-cols-2">

        <StrategyCard

          title={`Optimal transition (${analysis.optimal_transition_pct.toFixed(0)}%)`}

          metrics={optimal}

          feasible={true}

        />

        <StrategyCard

          title="Full transition (100%)"

          metrics={full}

          feasible={fullTransitionFeasible}

        />

      </div>



      <div className="grid gap-4 md:grid-cols-3">

        <div className="rounded-xl border border-border bg-panel p-5">

          <div className="flex items-center justify-between">

            <p className="text-sm text-muted">

              Optimal wealth advantage

            </p>

            <TrendingUp
              size={18}
              className="text-primary"
            />

          </div>

          <p className={`mt-4 text-2xl font-bold ${
            valueColor(optimal.wealth_advantage)
          }`}>

            {signedCurrency(optimal.wealth_advantage)}

          </p>

          <p className="mt-2 text-xs text-muted">

            Relative to retaining after {horizon} years

          </p>

        </div>


        <div className="rounded-xl border border-border bg-panel p-5">

          <div className="flex items-center justify-between">

            <p className="text-sm text-muted">

              Required annual return

            </p>

            <Target
              size={18}
              className="text-primary"
            />

          </div>

          <p className="mt-4 text-2xl font-bold">

            {percent(optimal.required_return_pct)}

          </p>

          <p className="mt-2 text-xs text-muted">

            Minimum return for optimal transition
            to break even by year {horizon}

          </p>

        </div>


        <div className="rounded-xl border border-border bg-panel p-5">

          <div className="flex items-center justify-between">

            <p className="text-sm text-muted">

              Return safety margin

            </p>

            <TrendingUp
              size={18}
              className="text-primary"
            />

          </div>

          <p className={`mt-4 text-2xl font-bold ${
            valueColor(optimal.return_margin_pct)
          }`}>

            {optimal.return_margin_pct > 0 ? '+' : ''}
            {optimal.return_margin_pct.toFixed(2)} pp

          </p>

          <p className="mt-2 text-xs text-muted">

            Expected return minus required return

          </p>

        </div>

      </div>



      <div className="rounded-xl border border-border bg-panel p-5">

        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">

          <div>

            <h3 className="font-semibold">

              Transition Wealth Projection

            </h3>

            <p className="mt-1 text-xs text-muted">

              Monthly projections over {horizon} years

            </p>

          </div>

          <div className="flex rounded-lg border border-border bg-background p-1">

            <button

              onClick={() => setChartMode('wealth')}

              className={`rounded-md px-4 py-2 text-xs ${
                chartMode === 'wealth'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted'
              }`}

            >

              Portfolio Wealth

            </button>

            <button

              onClick={() => setChartMode('advantage')}

              className={`rounded-md px-4 py-2 text-xs ${
                chartMode === 'advantage'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted'
              }`}

            >

              Wealth Advantage

            </button>

          </div>

        </div>


        <div className="h-100 w-full">

          <ResponsiveContainer
            width="100%"
            height="100%"
          >

            <LineChart

              data={projection}

              margin={{
                top: 20,
                right: 20,
                bottom: 10,
                left: 10,
              }}

            >

              <CartesianGrid

                stroke="#253247"

                strokeDasharray="3 3"

                vertical={false}

              />

              <XAxis

                dataKey="year"

                type="number"

                domain={[0, horizon]}

                stroke="#94A3B8"

                tickFormatter={value =>
                  `${Number(value).toFixed(1)}y`
                }

              />

              <YAxis

                stroke="#94A3B8"

                width={80}

                tickFormatter={value =>
                  `$${(Number(value) / 1000).toFixed(0)}k`
                }

              />

              <Tooltip

                contentStyle={{
                  backgroundColor: '#111827',
                  border: '1px solid #253247',
                  borderRadius: '8px',
                  color: '#F1F5F9',
                }}

                formatter={value =>
                  currency(Number(value))
                }

                labelFormatter={value =>
                  `Year ${Number(value).toFixed(2)}`
                }

              />

              <Legend />


              {chartMode === 'wealth' ? (

                <>

                  <Line

                    type="linear"

                    dataKey="retain_wealth"

                    name="Retain Portfolio"

                    stroke="#94A3B8"

                    strokeWidth={2}

                    dot={false}

                  />

                  <Line

                    type="linear"

                    dataKey="optimal_wealth"

                    name="Optimal Transition"

                    stroke="#38BDF8"

                    strokeWidth={3}

                    dot={false}

                  />

                  <Line

                    type="linear"

                    dataKey="full_wealth"

                    name="Full Transition"

                    stroke="#A78BFA"

                    strokeWidth={2}

                    strokeDasharray={
                      fullTransitionFeasible
                        ? undefined
                        : '6 4'
                    }

                    dot={false}

                  />

                </>

              ) : (

                <>

                  <ReferenceLine

                    y={0}

                    stroke="#94A3B8"

                    strokeDasharray="4 4"

                  />

                  <Line

                    type="linear"

                    dataKey="optimal_advantage"

                    name="Optimal Advantage"

                    stroke="#38BDF8"

                    strokeWidth={3}

                    dot={false}

                  />

                  <Line

                    type="linear"

                    dataKey="full_advantage"

                    name="Full Advantage"

                    stroke="#A78BFA"

                    strokeWidth={2}

                    strokeDasharray={
                      fullTransitionFeasible
                        ? undefined
                        : '6 4'
                    }

                    dot={false}

                  />

                </>

              )}


              {optimal.break_even_years !== null &&
                optimal.break_even_years > 0 &&
                optimal.break_even_years <= horizon && (

                <ReferenceLine

                  x={optimal.break_even_years}

                  stroke="#38BDF8"

                  strokeDasharray="5 5"

                  label={{
                    value: 'Optimal B/E',
                    fill: '#38BDF8',
                    fontSize: 11,
                    position: 'insideTopLeft',
                  }}

                />

              )}


              {full.break_even_years !== null &&
                full.break_even_years > 0 &&
                full.break_even_years <= horizon && (

                <ReferenceLine

                  x={full.break_even_years}

                  stroke="#A78BFA"

                  strokeDasharray="5 5"

                  label={{
                    value: 'Full B/E',
                    fill: '#A78BFA',
                    fontSize: 11,
                    position: 'insideTopRight',
                  }}

                />

              )}

            </LineChart>

          </ResponsiveContainer>

        </div>

        <p className="mt-4 text-xs text-muted">

          Vertical reference lines indicate estimated
          break-even periods. A positive wealth advantage
          means the transition outperforms retaining
          under the assumed returns.

        </p>

      </div>



      <div className="rounded-xl border border-border bg-panel p-5">

        <h3 className="mb-5 font-semibold">

          Break-even Strategy Comparison

        </h3>

        <div className="overflow-x-auto">

          <table className="w-full text-sm">

            <thead>

              <tr className="border-b border-border text-muted">

                <th className="py-3 text-left font-medium">

                  Metric

                </th>

                <th className="px-4 py-3 text-right font-medium text-primary">

                  Optimal Transition

                </th>

                <th className="px-4 py-3 text-right font-medium text-violet-400">

                  Full Transition

                </th>

              </tr>

            </thead>

            <tbody>

              {comparisonRows.map(row => (

                <tr

                  key={row.label}

                  className="border-b border-border/50 last:border-0"

                >

                  <td className="py-3 text-muted">

                    {row.label}

                  </td>

                  <td className="px-4 py-3 text-right">

                    {row.optimal}

                  </td>

                  <td className="px-4 py-3 text-right">

                    {row.full}

                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

      </div>



      <div className="rounded-xl border border-border bg-panel p-5">

        <h3 className="mb-4 font-semibold">

          Retain Portfolio Baseline

        </h3>

        <div className="grid gap-5 md:grid-cols-3">

          <div>

            <p className="text-xs text-muted">

              Initial portfolio value

            </p>

            <p className="mt-2 text-lg font-semibold">

              {currency(analysis.initial_value)}

            </p>

          </div>

          <div>

            <p className="text-xs text-muted">

              Expected annual return

            </p>

            <p className="mt-2 text-lg font-semibold">

              {percent(analysis.retain_return_pct)}

            </p>

          </div>

          <div>

            <p className="text-xs text-muted">

              Projected terminal wealth

            </p>

            <p className="mt-2 text-lg font-semibold">

              {currency(optimal.retain_terminal_wealth)}

            </p>

          </div>

        </div>

      </div>



      <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-5">

        <Info
          size={20}
          className="mt-0.5 shrink-0 text-primary"
        />

        <div>

          <h4 className="text-sm font-semibold text-primary">

            Methodology and assumptions

          </h4>

          <p className="mt-2 text-sm leading-relaxed text-muted">

            {analysis.methodology}

          </p>

          <p className="mt-3 text-xs text-muted">

            Break-even measures projected wealth recovery,
            not risk-adjusted performance. Expected returns
            are model estimates and actual recovery periods
            may differ significantly.

          </p>

        </div>

      </div>

    </section>
  )
}
