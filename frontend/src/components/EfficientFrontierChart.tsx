
import {
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'

export interface FrontierPoint {
  Return: number
  Volatility: number
  Sharpe: number
}

interface PortfolioPoint {
  expectedReturn: number
  volatility: number
}

interface EfficientFrontierChartProps {
  frontier: FrontierPoint[]
  current?: PortfolioPoint
  optimized?: PortfolioPoint
}

export default function EfficientFrontierChart({
  frontier,
  current,
  optimized,
}: EfficientFrontierChartProps) {

  const data = frontier
    .filter(
      (point) =>
        Number.isFinite(point.Return) &&
        Number.isFinite(point.Volatility)
    )
    .map((point) => ({
      risk: point.Volatility * 100,
      return: point.Return * 100,
      sharpe: point.Sharpe,
    }))
    .sort((a, b) => a.return - b.return)

  const currentData = current
    ? [{
        risk: current.volatility,
        return: current.expectedReturn,
      }]
    : []

  const optimizedData = optimized
    ? [{
        risk: optimized.volatility,
        return: optimized.expectedReturn,
      }]
    : []

  if (!data.length) {
    return (
      <div className="h-80 flex items-center justify-center text-sm text-muted">
        No efficient frontier data available.
      </div>
    )
  }

  return (
    <div className="h-96 w-full">

      <ResponsiveContainer width="100%" height="100%">

        <ScatterChart
          margin={{
            top: 20,
            right: 25,
            bottom: 35,
            left: 15,
          }}
        >

          <CartesianGrid
            stroke="#253247"
            strokeDasharray="3 3"
          />

          <XAxis
            type="number"
            dataKey="risk"
            name="Volatility"
            unit="%"
            stroke="#64748B"
            tick={{ fontSize: 11 }}
            domain={['auto', 'auto']}
            tickFormatter={(value: number) =>
              value.toFixed(1)
            }
            label={{
              value: 'Annualized Volatility (%)',
              position: 'insideBottom',
              offset: -20,
              fill: '#94A3B8',
              fontSize: 12,
            }}
          />

          <YAxis
            type="number"
            dataKey="return"
            name="Return"
            unit="%"
            stroke="#64748B"
            tick={{ fontSize: 11 }}
            domain={['auto', 'auto']}
            tickFormatter={(value: number) =>
              value.toFixed(1)
            }
            label={{
              value: 'Annualized Return (%)',
              angle: -90,
              position: 'insideLeft',
              fill: '#94A3B8',
              fontSize: 12,
            }}
          />

          <Tooltip
            cursor={{ strokeDasharray: '3 3' }}
            formatter={(value) =>
              `${Number(value).toFixed(2)}%`
            }
            contentStyle={{
              backgroundColor: '#151E2E',
              border: '1px solid #253247',
              borderRadius: '8px',
              color: '#F8FAFC',
            }}
            itemStyle={{
              color: '#F8FAFC',
            }}
          />

          <Legend
            verticalAlign="top"
            height={35}
          />

          <Scatter
            name="Frontier"
            data={data}
            fill="#38BDF8"
            line={{
              stroke: '#38BDF8',
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />

          <Scatter
            name="Current Portfolio"
            data={currentData}
            fill="#818CF8"
            shape="diamond"
            isAnimationActive={false}
          />

          <Scatter
            name="Optimized Portfolio"
            data={optimizedData}
            fill="#10B981"
            shape="star"
            isAnimationActive={false}
          />

        </ScatterChart>

      </ResponsiveContainer>

    </div>
  )
}
