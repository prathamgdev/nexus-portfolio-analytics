
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export interface PerformancePoint {
  Date: string
  'Portfolio Value': number
}

interface PerformanceChartProps {
  history: PerformancePoint[]
}

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

export default function PerformanceChart({
  history,
}: PerformanceChartProps) {

  const data = history.map((point) => ({
    date: point.Date.slice(0, 10),
    value: point['Portfolio Value'],
  }))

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
              id="portfolioGradient"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >

              <stop
                offset="0%"
                stopColor="#38BDF8"
                stopOpacity={0.25}
              />

              <stop
                offset="100%"
                stopColor="#38BDF8"
                stopOpacity={0}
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
            tickLine={false}
            axisLine={false}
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
            tickFormatter={(value: number) =>
              `$${(value / 1000).toFixed(0)}k`
            }
            domain={['auto', 'auto']}
            width={65}
          />

          <Tooltip
            formatter={(value) => [
              currency(Number(value)),
              'Portfolio Value',
            ]}
            contentStyle={{
              backgroundColor: '#151E2E',
              border: '1px solid #253247',
              borderRadius: '8px',
              color: '#F8FAFC',
            }}
            labelStyle={{
              color: '#94A3B8',
            }}
          />

          <Area
            type="linear"
            dataKey="value"
            stroke="#38BDF8"
            strokeWidth={2}
            fill="url(#portfolioGradient)"
            isAnimationActive={false}
          />

        </AreaChart>

      </ResponsiveContainer>

    </div>
  )
}
