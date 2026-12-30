
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from 'recharts';

export interface CumulativeReturnPoint {
  Date: string;
  'Cumulative Return': number;
}

interface CumulativeReturnsChartProps {
  history: CumulativeReturnPoint[];
}

export default function CumulativeReturnsChart({
  history,
}: CumulativeReturnsChartProps) {
  const chartData = [...history]
    .sort((a, b) => a.Date.localeCompare(b.Date))
    .map((point) => ({
      date: point.Date,
      cumulativeReturn: point['Cumulative Return'] * 100,
    }));

  const totalReturn =
    chartData.length > 0
      ? chartData[chartData.length - 1].cumulativeReturn
      : 0;

  const formatDate = (value: string) =>
    new Date(value).toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    });

  return (
    <section className="bg-surface border border-border rounded-xl p-5">

      <h2 className="text-lg font-semibold text-white">
        Cumulative Portfolio Returns
      </h2>

      <p className="text-sm text-muted mt-1">
        Total percentage return throughout the backtesting period.
      </p>

      <div className="mt-5">
        <p className={`text-3xl font-bold ${
          totalReturn >= 0
            ? 'text-positive'
            : 'text-negative'
        }`}>
          {totalReturn >= 0 ? '+' : ''}
          {totalReturn.toFixed(2)}%
        </p>

        <p className="text-xs text-muted mt-1">
          Final cumulative return
        </p>
      </div>

      <div className="h-80 w-full mt-5">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{
              top: 10,
              right: 15,
              left: 5,
              bottom: 5,
            }}
          >
            <defs>
              <linearGradient
                id="cumulativeReturnGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#22d3ee"
                  stopOpacity={0.3}
                />

                <stop
                  offset="100%"
                  stopColor="#22d3ee"
                  stopOpacity={0.01}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="#263244"
              strokeDasharray="3 3"
              vertical={false}
            />

            <XAxis
              dataKey="date"
              tickFormatter={formatDate}
              stroke="#94a3b8"
              fontSize={11}
              minTickGap={45}
            />

            <YAxis
              stroke="#94a3b8"
              fontSize={11}
              tickFormatter={(value) => `${value}%`}
            />

            <Tooltip
              labelFormatter={(value) =>
                new Date(String(value)).toLocaleDateString(
                  'en-US'
                )
              }
              formatter={(value) => [
                `${Number(value).toFixed(2)}%`,
                'Cumulative Return',
              ]}
              contentStyle={{
                backgroundColor: '#111827',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#e2e8f0',
              }}
              itemStyle={{
                color: '#22d3ee',
              }}
            />

            <ReferenceLine
              y={0}
              stroke="#64748b"
              strokeDasharray="4 4"
            />

            <Area
              type="linear"
              dataKey="cumulativeReturn"
              stroke="#22d3ee"
              strokeWidth={2}
              fill="url(#cumulativeReturnGradient)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
