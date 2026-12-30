
interface CorrelationHeatmapProps {
  correlation: Record<string, Record<string, number>>
}

function getColor(value: number) {
  if (value >= 0) {
    return `rgba(16, 185, 129, ${0.12 + value * 0.8})`
  }

  return `rgba(239, 68, 68, ${0.12 + Math.abs(value) * 0.8})`
}

export default function CorrelationHeatmap({
  correlation,
}: CorrelationHeatmapProps) {

  const assets = Object.keys(correlation)

  if (assets.length === 0) {
    return (
      <p className="text-sm text-muted">
        No correlation data available.
      </p>
    )
  }

  return (
    <div className="space-y-5">

      <div className="overflow-x-auto">

        <table className="w-full border-separate border-spacing-2">

          <thead>
            <tr>
              <th />

              {assets.map((asset) => (
                <th
                  key={asset}
                  className="text-xs text-muted font-medium p-2"
                >
                  {asset}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>

            {assets.map((row) => (

              <tr key={row}>

                <th className="text-xs text-muted font-medium text-right pr-3">
                  {row}
                </th>

                {assets.map((column) => {

                  const value =
                    correlation[row]?.[column]

                  const valid =
                    typeof value === 'number' &&
                    Number.isFinite(value)

                  return (
                    <td
                      key={column}
                      title={
                        valid
                          ? `${row} / ${column}: ${value.toFixed(4)}`
                          : 'Unavailable'
                      }
                      className="rounded-md text-center font-medium text-sm text-white h-14 min-w-16 cursor-default hover:opacity-80 transition-opacity"
                      style={{
                        backgroundColor: valid
                          ? getColor(value)
                          : '#253247',
                      }}
                    >
                      {valid ? value.toFixed(2) : '—'}
                    </td>
                  )
                })}

              </tr>
            ))}

          </tbody>

        </table>

      </div>

      <div className="flex items-center justify-center gap-3">

        <span className="text-xs text-muted">
          -1
        </span>

        <div
          className="h-2 w-48 rounded-full"
          style={{
            background:
              'linear-gradient(to right, #EF4444, #253247, #10B981)',
          }}
        />

        <span className="text-xs text-muted">
          +1
        </span>

      </div>

      <div className="flex justify-between text-xs text-muted">

        <span>Negative correlation</span>

        <span>Positive correlation</span>

      </div>

    </div>
  )
}
