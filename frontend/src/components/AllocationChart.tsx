
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

const COLORS = [
  '#38BDF8',
  '#818CF8',
  '#10B981',
  '#F59E0B',
  '#F472B6',
  '#94A3B8',
]

interface AllocationChartProps {
  weights: Record<string, number>
}

export default function AllocationChart({
  weights,
}: AllocationChartProps) {

  const data = Object.entries(weights)
    .filter(([, weight]) => weight > 0)
    .map(([ticker, weight]) => ({
      name: ticker,
      value: weight * 100,
    }))

  return (
    <div className="space-y-4">

      <div className="h-56 relative">

        <ResponsiveContainer width="100%" height="100%">

          <PieChart>

            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={65}
              outerRadius={90}
              paddingAngle={3}
              stroke="none"
            >
              {data.map((entry, index) => (
                <Cell
                  key={entry.name}
                  fill={COLORS[index % COLORS.length]}
                />
              ))}
            </Pie>

            <Tooltip
              formatter={(value) =>
                `${Number(value).toFixed(2)}%`
              }
              contentStyle={{
                backgroundColor: '#151E2E',
                border: '1px solid #253247',
                borderRadius: '8px',
                color: '#F8FAFC',
              }}
            />

          </PieChart>

        </ResponsiveContainer>

        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">

          <span className="text-2xl font-semibold">
            {data.length}
          </span>

          <span className="text-xs text-muted">
            Assets
          </span>

        </div>

      </div>

      <div className="space-y-3">

        {data.map((entry, index) => (

          <div
            key={entry.name}
            className="flex items-center justify-between text-sm"
          >

            <div className="flex items-center gap-3">

              <span
                className="w-2.5 h-2.5 rounded-sm"
                style={{
                  backgroundColor:
                    COLORS[index % COLORS.length],
                }}
              />

              <span>{entry.name}</span>

            </div>

            <span className="text-muted tabular-nums">
              {entry.value.toFixed(2)}%
            </span>

          </div>

        ))}

      </div>

    </div>
  )
}
