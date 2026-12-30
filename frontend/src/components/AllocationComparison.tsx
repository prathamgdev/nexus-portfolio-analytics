
interface AllocationComparisonProps {
  currentWeights: Record<string, number>
  optimizedWeights: Record<string, number>
  portfolioValue: number
}

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value)

export default function AllocationComparison({
  currentWeights,
  optimizedWeights,
  portfolioValue,
}: AllocationComparisonProps) {

  const assets = Array.from(
    new Set([
      ...Object.keys(currentWeights),
      ...Object.keys(optimizedWeights),
    ])
  ).sort()

  return (
    <div className="space-y-6">

      <div className="flex items-center gap-5 text-xs text-muted">

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-indigo-400" />
          Current Allocation
        </div>

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-cyan-400" />
          Optimized Allocation
        </div>

      </div>

      {assets.map((asset) => {

        const current =
          (currentWeights[asset] ?? 0) * 100

        const optimized =
          (optimizedWeights[asset] ?? 0) * 100

        const difference = optimized - current

        return (

          <div
            key={asset}
            className="space-y-3"
          >

            <div className="flex justify-between items-center">

              <span className="text-sm font-semibold">
                {asset}
              </span>

              <span
                className={`text-xs font-medium ${
                  difference > 0
                    ? 'text-positive'
                    : difference < 0
                    ? 'text-negative'
                    : 'text-muted'
                }`}
              >
                {difference > 0 ? '+' : ''}
                {difference.toFixed(2)} pp
              </span>

            </div>

            <div className="flex items-center gap-3">

              <div className="flex-1 h-3 bg-panel rounded-full overflow-hidden">

                <div
                  className="h-full bg-indigo-400 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(0, Math.min(100, current))}%`,
                  }}
                />

              </div>

              <span className="w-16 text-right text-xs text-muted">
                {current.toFixed(2)}%
              </span>

            </div>

            <div className="flex items-center gap-3">

              <div className="flex-1 h-3 bg-panel rounded-full overflow-hidden">

                <div
                  className="h-full bg-cyan-400 rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.max(0, Math.min(100, optimized))}%`,
                  }}
                />

              </div>

              <span className="w-16 text-right text-xs">
                {optimized.toFixed(2)}%
              </span>

            </div>

            <div className="flex justify-between text-xs text-muted">

              <span>
                Current: {currency(
                  current / 100 * portfolioValue
                )}
              </span>

              <span>
                Target: {currency(
                  optimized / 100 * portfolioValue
                )}
              </span>

            </div>

          </div>

        )
      })}

      <p className="text-xs text-muted">
        Target allocations are calculated before taxes,
        transaction fees and exit charges.
      </p>

    </div>
  )
}
