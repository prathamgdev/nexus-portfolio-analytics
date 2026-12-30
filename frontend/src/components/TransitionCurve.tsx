
import { useState } from 'react';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';

import type {
  TransitionStrategyResult,
} from '../services/api';

interface TransitionCurveProps {
  strategies: TransitionStrategyResult[];
  optimal: TransitionStrategyResult;
  maxTurnover: number;
}

type Metric =
  | 'Projected Wealth'
  | 'Transition Cost'
  | 'Turnover (%)'
  | 'Objective Score';

const metrics: {
  key: Metric;
  label: string;
  color: string;
}[] = [
  {
    key: 'Projected Wealth',
    label: 'Projected Wealth',
    color: '#22d3ee',
  },
  {
    key: 'Transition Cost',
    label: 'Transition Cost',
    color: '#f59e0b',
  },
  {
    key: 'Turnover (%)',
    label: 'Turnover',
    color: '#a78bfa',
  },
  {
    key: 'Objective Score',
    label: 'Objective Score',
    color: '#34d399',
  },
];

export default function TransitionCurve({
  strategies,
  optimal,
  maxTurnover,
}: TransitionCurveProps) {
  const [metric, setMetric] =
    useState<Metric>('Projected Wealth');

  const selectedMetric =
    metrics.find((item) => item.key === metric) || metrics[0];

  const chartData = strategies
    .map((strategy) => ({
      ...strategy,
      transition: Number(
        strategy['Transition (%)'].toFixed(2)
      ),
    }))
    .sort((a, b) => a.transition - b.transition);

  const formatValue = (value: number): string => {
    if (
      metric === 'Projected Wealth' ||
      metric === 'Transition Cost'
    ) {
      return `$${value.toLocaleString('en-US', {
        maximumFractionDigits: 0,
      })}`;
    }

    if (metric === 'Turnover (%)') {
      return `${value.toFixed(2)}%`;
    }

    return value.toFixed(4);
  };

  return (
    <section className="bg-surface border border-border rounded-xl p-5">
      <h2 className="text-lg font-semibold text-white">
        Transition Analysis
      </h2>

      <p className="text-sm text-muted mt-1">
        Explore {strategies.length} evaluated transition scenarios.
      </p>

      <div className="flex flex-wrap gap-2 my-5">
        {metrics.map((item) => (
          <button
            key={item.key}
            onClick={() => setMetric(item.key)}
            className={`px-3 py-2 rounded-lg text-xs font-medium
              transition-colors border ${
                metric === item.key
                  ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400'
                  : 'bg-panel border-border text-muted hover:text-white'
              }`}
          >
            {item.label}
          </button>
        ))}
      </div>

    <div className="h-85 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={chartData}
            margin={{
              top: 20,
              right: 25,
              left: 15,
              bottom: 20,
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="#263244"
              vertical={false}
            />

            <XAxis
              dataKey="transition"
              type="number"
              domain={[0, 100]}
              tickFormatter={(value) => `${value}%`}
              stroke="#94a3b8"
              fontSize={12}
              label={{
                value: 'Transition Fraction',
                position: 'insideBottom',
                offset: -12,
                fill: '#94a3b8',
              }}
            />

            <YAxis
              stroke="#94a3b8"
              fontSize={11}
              width={85}
              tickFormatter={formatValue}
            />

            <Tooltip
              contentStyle={{
                backgroundColor: '#111827',
                border: '1px solid #334155',
                borderRadius: '10px',
                color: '#e2e8f0',
              }}
              labelFormatter={(value) =>
                `Transition: ${value}%`
              }
              formatter={(value) =>
                formatValue(Number(value))
              }
            />

            <ReferenceLine
              x={Number(
                optimal['Transition (%)'].toFixed(2)
              )}
              stroke="#22d3ee"
              strokeDasharray="5 5"
              label={{
                value: 'Optimal',
                fill: '#22d3ee',
                position: 'insideTopRight',
              }}
            />

            {metric === 'Turnover (%)' && (
              <ReferenceLine
                y={maxTurnover * 100}
                stroke="#ef4444"
                strokeDasharray="5 5"
                label={{
                  value: 'Turnover Limit',
                  fill: '#ef4444',
                  position: 'insideTopLeft',
                }}
              />
            )}

            <Line
              type="linear"
              dataKey={metric}
              stroke={selectedMetric.color}
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5 }}
              isAnimationActive={false}
            />

            <ReferenceDot
              x={Number(
                optimal['Transition (%)'].toFixed(2)
              )}
              y={optimal[metric]}
              r={6}
              fill={selectedMetric.color}
              stroke="#ffffff"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="flex flex-wrap gap-6 mt-4 border-t border-border pt-4">
        <div>
          <p className="text-xs text-muted">
            Optimal Transition
          </p>
          <p className="text-lg font-semibold text-cyan-400">
            {optimal['Transition (%)'].toFixed(0)}%
          </p>
        </div>

        <div>
          <p className="text-xs text-muted">
            Selected Metric
          </p>
          <p className="text-lg font-semibold text-white">
            {formatValue(optimal[metric])}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted mt-4">
        The chart includes both feasible and infeasible
        scenarios. The optimal marker represents the
        backend-selected strategy.
      </p>
    </section>
  );
}
