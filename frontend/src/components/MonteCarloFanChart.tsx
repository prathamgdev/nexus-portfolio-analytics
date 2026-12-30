
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';

import type { PercentilePoint } from '../services/api';

interface MonteCarloFanChartProps {
  paths: PercentilePoint[];
  goal: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

const formatCompactCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(value);

export default function MonteCarloFanChart({
  paths,
  goal,
}: MonteCarloFanChartProps) {

  const chartData = [...paths]
    .sort((a, b) => a.Year - b.Year)
    .map((point) => ({
      ...point,

      outerBand: [
        point.P5,
        point.P95,
      ],

      innerBand: [
        point.P25,
        point.P75,
      ],
    }));

  const terminal =
    chartData[chartData.length - 1];

  return (
    <section className="bg-surface border border-border rounded-xl p-5">

      <h2 className="text-lg font-semibold text-white">
        Projected Wealth Distribution
      </h2>

      <p className="text-sm text-muted mt-1">
        Monte Carlo portfolio projections across
        multiple probability percentiles.
      </p>

      {terminal && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">

          <div className="bg-panel rounded-lg p-4">
            <p className="text-xs text-muted">
              Pessimistic Outcome (P5)
            </p>

            <p className="text-xl font-semibold text-red-400 mt-1">
              {formatCurrency(terminal.P5)}
            </p>
          </div>

          <div className="bg-panel rounded-lg p-4">
            <p className="text-xs text-muted">
              Median Outcome (P50)
            </p>

            <p className="text-xl font-semibold text-cyan-400 mt-1">
              {formatCurrency(terminal.Median)}
            </p>
          </div>

          <div className="bg-panel rounded-lg p-4">
            <p className="text-xs text-muted">
              Optimistic Outcome (P95)
            </p>

            <p className="text-xl font-semibold text-green-400 mt-1">
              {formatCurrency(terminal.P95)}
            </p>
          </div>
        </div>
      )}

      <div className="h-100 w-full mt-6">
        <ResponsiveContainer width="100%" height="100%">

          <ComposedChart
            data={chartData}
            margin={{
              top: 15,
              right: 20,
              left: 15,
              bottom: 15,
            }}
          >

            <CartesianGrid
              stroke="#263244"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="Year"
              type="number"
              domain={['dataMin', 'dataMax']}
              stroke="#94a3b8"
              fontSize={11}
              tickFormatter={(value) =>
                `${Number(value).toFixed(1)}y`
              }
            />

            <YAxis
              stroke="#94a3b8"
              fontSize={11}
              width={80}
              domain={[
                0,
                (dataMax: number) =>
                  Math.max(dataMax, goal) * 1.05,
              ]}
              tickFormatter={formatCompactCurrency}
            />

            <Tooltip
              labelFormatter={(value) =>
                `Year ${Number(value).toFixed(2)}`
              }
              formatter={(value, name) => {
                if (Array.isArray(value)) {
                  return [
                    value
                      .map((item) =>
                        formatCurrency(Number(item))
                      )
                      .join(' – '),
                    name,
                  ];
                }

                return [
                  formatCurrency(Number(value)),
                  name,
                ];
              }}
              contentStyle={{
                backgroundColor: '#111827',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#e2e8f0',
              }}
            />

            {/* Outer 90% percentile band */}

            <Area
              type="linear"
              dataKey="outerBand"
              name="90% Percentile Range"
              stroke="none"
              fill="#22d3ee"
              fillOpacity={0.12}
              isAnimationActive={false}
            />

            {/* Inner 50% percentile band */}

            <Area
              type="linear"
              dataKey="innerBand"
              name="50% Percentile Range"
              stroke="none"
              fill="#22d3ee"
              fillOpacity={0.25}
              isAnimationActive={false}
            />


            <Line
              type="linear"
              dataKey="P5"
              name="5th Percentile"
              stroke="#f87171"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />

            <Line
              type="linear"
              dataKey="P25"
              name="25th Percentile"
              stroke="#94a3b8"
              strokeWidth={1}
              strokeDasharray="3 3"
              dot={false}
              isAnimationActive={false}
            />


            <Line
              type="linear"
              dataKey="Median"
              name="Median Wealth"
              stroke="#22d3ee"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />

            <Line
              type="linear"
              dataKey="P75"
              name="75th Percentile"
              stroke="#94a3b8"
              strokeWidth={1}
              strokeDasharray="3 3"
              dot={false}
              isAnimationActive={false}
            />


            <Line
              type="linear"
              dataKey="P95"
              name="95th Percentile"
              stroke="#4ade80"
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />


            <ReferenceLine
              y={goal}
              stroke="#fbbf24"
              strokeWidth={1.5}
              strokeDasharray="6 4"
              ifOverflow="extendDomain"
              label={{
                value: `Goal: ${formatCompactCurrency(goal)}`,
                position: 'insideTopLeft',
                fill: '#fbbf24',
                fontSize: 11,
              }}
            />

          </ComposedChart>

        </ResponsiveContainer>
      </div>


      <div className="flex flex-wrap justify-center gap-5 mt-4 text-xs text-muted">

        {[
          {
            name: '5th Percentile',
            color: '#f87171',
          },
          {
            name: 'Median',
            color: '#22d3ee',
          },
          {
            name: '95th Percentile',
            color: '#4ade80',
          },
          {
            name: 'Financial Goal',
            color: '#fbbf24',
          },
        ].map((item) => (
          <div
            key={item.name}
            className="flex items-center gap-2"
          >
            <span
              className="w-5 h-0.5"
              style={{
                backgroundColor: item.color,
              }}
            />

            {item.name}
          </div>
        ))}
      </div>


      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">

        <div className="bg-panel rounded-lg p-4">

          <div className="flex items-center gap-2">

            <span className="w-4 h-4 rounded-sm bg-cyan-400/15" />

            <h3 className="text-sm font-medium text-white">
              90% Percentile Range
            </h3>
          </div>

          <p className="text-xs text-muted mt-2">
            The interval between the 5th and 95th
            percentiles of simulated wealth at
            each observation.
          </p>
        </div>

        <div className="bg-panel rounded-lg p-4">

          <div className="flex items-center gap-2">

            <span className="w-4 h-4 rounded-sm bg-cyan-400/30" />

            <h3 className="text-sm font-medium text-white">
              50% Percentile Range
            </h3>
          </div>

          <p className="text-xs text-muted mt-2">
            The middle half of simulated wealth
            outcomes, between the 25th and 75th
            percentiles.
          </p>
        </div>
      </div>

      <p className="text-xs text-muted mt-5 leading-relaxed">
        Percentile bands represent point-in-time
        simulated outcome distributions. They are
        not guaranteed boundaries for individual
        investment paths. Actual future outcomes
        may differ substantially.
      </p>

    </section>
  );
}
