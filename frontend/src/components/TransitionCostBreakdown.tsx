
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

import type {
  TransitionStrategyResult,
} from '../services/api';

interface TransitionCostBreakdownProps {
  strategy: TransitionStrategyResult;
  portfolioValue: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);

export default function TransitionCostBreakdown({
  strategy,
  portfolioValue,
}: TransitionCostBreakdownProps) {
  const totalCost = strategy['Transition Cost'];

  const costs = [
    {
      name: 'Capital Gains Tax',
      value: strategy['Capital Gains Tax'],
      color: '#22d3ee',
    },
    {
      name: 'Transaction Fees',
      value: strategy['Transaction Fees'],
      color: '#a78bfa',
    },
    {
      name: 'Exit Charges',
      value: strategy['Exit Charges'],
      color: '#f59e0b',
    },
  ];

  const costPercentage =
    portfolioValue > 0
      ? (totalCost / portfolioValue) * 100
      : 0;

  return (
    <section className="bg-surface border border-border rounded-xl p-5">
      <h2 className="text-lg font-semibold text-white">
        Transition Cost Breakdown
      </h2>

      <p className="text-sm text-muted mt-1">
        Estimated immediate costs of the selected transition.
      </p>

      <div className="relative h-[250px] mt-4">
        {totalCost > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={costs}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={75}
                outerRadius={105}
                paddingAngle={2}
                stroke="none"
              >
                {costs.map((cost) => (
                  <Cell
                    key={cost.name}
                    fill={cost.color}
                  />
                ))}
              </Pie>

              <Tooltip
                formatter={(value) =>
                  formatCurrency(Number(value))
                }
                contentStyle={{
                  backgroundColor: '#111827',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#e2e8f0',
                }}
                itemStyle={{
                  color: '#e2e8f0',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center">
            <div className="w-[210px] h-[210px] rounded-full border-[25px] border-slate-700" />
          </div>
        )}

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <p className="text-xl font-bold text-white">
            {formatCurrency(totalCost)}
          </p>

          <p className="text-xs text-muted mt-1">
            Total Transition Cost
          </p>
        </div>
      </div>

      <div className="space-y-4 mt-4">
        {costs.map((cost) => {
          const percentage =
            totalCost > 0
              ? (cost.value / totalCost) * 100
              : 0;

          return (
            <div key={cost.name}>
              <div className="flex justify-between items-center gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: cost.color }}
                  />

                  <span className="text-sm text-muted">
                    {cost.name}
                  </span>
                </div>

                <span className="text-sm font-medium text-white">
                  {formatCurrency(cost.value)}
                </span>
              </div>

              <div className="mt-2 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${percentage}%`,
                    backgroundColor: cost.color,
                  }}
                />
              </div>

              <p className="text-xs text-muted mt-1 text-right">
                {percentage.toFixed(2)}%
              </p>
            </div>
          );
        })}
      </div>

      <div className="border-t border-border mt-5 pt-4 space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-muted">
            Original Portfolio
          </span>
          <span className="text-white">
            {formatCurrency(portfolioValue)}
          </span>
        </div>

        <div className="flex justify-between text-sm">
          <span className="text-muted">
            Cost as % of Portfolio
          </span>
          <span className="text-amber-400">
            {costPercentage.toFixed(2)}%
          </span>
        </div>

        <div className="flex justify-between text-sm font-semibold">
          <span className="text-muted">
            Net Portfolio Value
          </span>
          <span className="text-positive">
            {formatCurrency(strategy['Net Portfolio Value'])}
          </span>
        </div>
      </div>
    </section>
  );
}
