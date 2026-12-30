
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export interface DrawdownPoint {
  Date: string
  Drawdown: number
}

interface DrawdownChartProps {
  history: DrawdownPoint[]
}

export default function DrawdownChart({
  history,
}: DrawdownChartProps) {

  const data = history
    .filter((point) =>
      Number.isFinite(point.Drawdown)
    )
    .map((point) => ({
      date: point.Date.slice(0, 10),
      drawdown: point.Drawdown * 100,
    }))

  if (data.length === 0) {
    return (
      <p className="text-sm text-muted">
        No drawdown data available.
      </p>
    )
  }

  return (
    <div className="h-80 w-full">

      <ResponsiveContainer width="100%" height="100%">

        <AreaChart
          data={data}
          margin={{
            top: 15,
            right: 15,
            left: 5,
            bottom: 5,
          }}
        >

          <defs>
            <linearGradient
              id="drawdownGradient"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >

              <stop
                offset="0%"
                stopColor="#EF4444"
                stopOpacity={0.05}
              />

              <stop
                offset="100%"
                stopColor="#EF4444"
                stopOpacity={0.4}
              />

            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="#253247"
            strokeDasharray="3 3"
            vertical={false}
          />

          <XAxis
            dataKey="date"
            stroke="#64748B"
            tick={{ fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={45}
            tickFormatter={(date: string) =>
              date.slice(0, 7)
            }
          />

          <YAxis
            stroke="#64748B"
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            domain={['auto', 0]}
            tickFormatter={(value: number) =>
              `${value.toFixed(0)}%`
            }
          />

          <Tooltip
            formatter={(value) => [
              `${Number(value).toFixed(2)}%`,
              'Drawdown',
            ]}
            contentStyle={{
              backgroundColor: '#151E2E',
              border: '1px solid #253247',
              borderRadius: '8px',
              color: '#F8FAFC',
            }}
          />

          <Area
            type="linear"
            dataKey="drawdown"
            stroke="#EF4444"
            strokeWidth={1.8}
            fill="url(#drawdownGradient)"
            baseValue={0}
            isAnimationActive={false}
          />

        </AreaChart>

      </ResponsiveContainer>

    </div>
  )
}
