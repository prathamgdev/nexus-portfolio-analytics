
import type { Holding } from '../services/api'

interface HoldingsTableProps {
  holdings: Holding[]
}

const assetNames: Record<string, string> = {
  AAPL: 'Apple Inc.',
  MSFT: 'Microsoft Corporation',
  SPY: 'SPDR S&P 500 ETF',
  BND: 'Vanguard Total Bond Market ETF',
  GLD: 'SPDR Gold Shares',
}

const currency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value)

export default function HoldingsTable({
  holdings,
}: HoldingsTableProps) {

  const totalValue = holdings.reduce(
    (sum, holding) => sum + holding.market_value,
    0
  )

  const totalCost = holdings.reduce(
    (sum, holding) => sum + holding.cost_basis,
    0
  )

  const totalGain = totalValue - totalCost

  return (
    <div className="overflow-x-auto">

      <table className="w-full text-sm text-left">

        <thead>

          <tr className="border-b border-border text-muted">

            <th className="py-4 px-3 font-medium">
              Asset
            </th>

            <th className="py-4 px-3 font-medium text-right">
              Market Value
            </th>

            <th className="py-4 px-3 font-medium text-right">
              Cost Basis
            </th>

            <th className="py-4 px-3 font-medium text-right">
              Unrealized P&L
            </th>

            <th className="py-4 px-3 font-medium text-right">
              Weight
            </th>

            <th className="py-4 px-3 font-medium text-right">
              Holding Period
            </th>

          </tr>

        </thead>

        <tbody>

          {holdings.map((holding) => {

            const gain =
              holding.market_value - holding.cost_basis

            const weight = totalValue > 0
              ? holding.market_value / totalValue * 100
              : 0

            return (

              <tr
                key={holding.ticker}
                className="border-b border-border hover:bg-panel/50 transition-colors"
              >

                <td className="py-4 px-3">

                  <p className="font-semibold">
                    {holding.ticker}
                  </p>

                  <p className="text-xs text-muted mt-1">
                    {assetNames[holding.ticker] ||
                      holding.ticker}
                  </p>

                </td>

                <td className="py-4 px-3 text-right tabular-nums">
                  {currency(holding.market_value)}
                </td>

                <td className="py-4 px-3 text-right tabular-nums text-muted">
                  {currency(holding.cost_basis)}
                </td>

                <td
                  className={`py-4 px-3 text-right tabular-nums ${
                    gain >= 0
                      ? 'text-positive'
                      : 'text-negative'
                  }`}
                >
                  {gain >= 0 ? '+' : ''}
                  {currency(gain)}
                </td>

                <td className="py-4 px-3 text-right tabular-nums">
                  {weight.toFixed(2)}%
                </td>

                <td className="py-4 px-3 text-right text-muted">
                  {holding.holding_days} days
                </td>

              </tr>

            )
          })}

        </tbody>

        <tfoot>

          <tr className="font-semibold">

            <td className="py-4 px-3">
              Total
            </td>

            <td className="py-4 px-3 text-right">
              {currency(totalValue)}
            </td>

            <td className="py-4 px-3 text-right">
              {currency(totalCost)}
            </td>

            <td
              className={`py-4 px-3 text-right ${
                totalGain >= 0
                  ? 'text-positive'
                  : 'text-negative'
              }`}
            >
              {currency(totalGain)}
            </td>

            <td className="py-4 px-3 text-right">
              {totalValue > 0 ? '100%' : '0%'}
            </td>

            <td />

          </tr>

        </tfoot>

      </table>

    </div>
  )
}
