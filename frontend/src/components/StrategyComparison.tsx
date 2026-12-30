
import { CheckCircle2, AlertTriangle, Target } from 'lucide-react';

import type {
  TransitionStrategyResult,
  TransitionResponse,
} from '../services/api';

interface StrategyComparisonProps {
  result: TransitionResponse;
  maxTurnover: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

export default function StrategyComparison({
  result,
  maxTurnover,
}: StrategyComparisonProps) {
  const strategies = [
    {
      name: 'Retain Portfolio',
      description: 'Keep existing investments',
      data: result.retain_strategy,
      optimal: false,
    },
    {
      name: 'Optimal Transition',
      description: 'Model-selected allocation',
      data: result.optimal_strategy,
      optimal: true,
    },
    {
      name: 'Full Transition',
      description: 'Move entirely to target allocation',
      data: result.full_transition,
      optimal: false,
    },
  ];

  const renderMetrics = (data: TransitionStrategyResult) => {
    const metrics = [
      {
        label: 'Expected Return',
        value: `${data['Expected Return (%)'].toFixed(2)}%`,
        color: 'text-positive',
      },
      {
        label: 'Volatility',
        value: `${data['Volatility (%)'].toFixed(2)}%`,
      },
      {
        label: 'Sharpe Ratio',
        value: data['Sharpe Ratio'].toFixed(3),
      },
      {
        label: 'Transition Cost',
        value: formatCurrency(data['Transition Cost']),
        color: 'text-amber-400',
      },
      {
        label: 'Net Portfolio Value',
        value: formatCurrency(data['Net Portfolio Value']),
      },
      {
        label: 'Turnover',
        value: `${data['Turnover (%)'].toFixed(2)}%`,
      },
      {
        label: 'Objective Score',
        value: data['Objective Score'].toFixed(4),
      },
    ];

    return metrics.map((metric) => (
      <div
        key={metric.label}
        className="flex justify-between items-center gap-3 py-2"
      >
        <span className="text-sm text-muted">
          {metric.label}
        </span>

        <span
          className={`text-sm font-medium ${
            metric.color || 'text-slate-200'
          }`}
        >
          {metric.value}
        </span>
      </div>
    ));
  };

  return (
    <section>
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-white">
          Strategy Comparison
        </h2>

        <p className="text-sm text-muted mt-1">
          Compare alternative investment transition strategies.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {strategies.map((strategy) => {
          const data = strategy.data;

          const feasible =
            data['Turnover (%)'] <= maxTurnover * 100 + 1e-8;

          return (
            <div
              key={strategy.name}
              className={`rounded-xl border p-5 bg-surface ${
                strategy.optimal
                  ? 'border-cyan-500'
                  : 'border-border'
              }`}
            >
              <div className="flex items-center gap-2">
                {strategy.optimal && (
                  <Target
                    size={18}
                    className="text-cyan-400"
                  />
                )}

                <h3 className="font-semibold text-white">
                  {strategy.name}
                </h3>
              </div>

              <p className="text-xs text-muted mt-1">
                {strategy.description}
              </p>

              <div className="my-5">
                <p className="text-4xl font-bold text-white">
                  {data['Transition (%)'].toFixed(0)}%
                </p>

                <p className="text-sm text-muted mt-1">
                  Transition fraction
                </p>
              </div>

              <div className="border-t border-border pt-2">
                {renderMetrics(data)}
              </div>

              <div className="mt-4 rounded-lg bg-panel p-4">
                <p className="text-xs text-muted">
                  Projected Wealth
                </p>

                <p className="text-2xl font-semibold text-positive mt-1">
                  {formatCurrency(data['Projected Wealth'])}
                </p>
              </div>

              <div
                className={`mt-4 flex items-center gap-2 text-xs ${
                  feasible
                    ? 'text-positive'
                    : 'text-negative'
                }`}
              >
                {feasible ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <AlertTriangle size={16} />
                )}

                {feasible
                  ? 'Within turnover constraint'
                  : 'Exceeds turnover constraint'}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
