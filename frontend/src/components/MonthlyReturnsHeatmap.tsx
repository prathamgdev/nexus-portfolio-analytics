
import { useMemo } from 'react';

export interface DailyReturnPoint {
  Date: string;
  'Daily Return': number;
}

interface MonthlyReturnsHeatmapProps {
  history: DailyReturnPoint[];
}

const months = [
  'Jan', 'Feb', 'Mar', 'Apr',
  'May', 'Jun', 'Jul', 'Aug',
  'Sep', 'Oct', 'Nov', 'Dec',
];

interface YearlyReturns {
  year: number;
  monthlyReturns: (number | null)[];
  annualReturn: number;
  monthsAvailable: number;
}

function calculateMonthlyReturns(
  history: DailyReturnPoint[]
): YearlyReturns[] {
  const grouped = new Map<number, Map<number, number>>();

  for (const point of history) {
    const year = Number(point.Date.slice(0, 4));
    const month = Number(point.Date.slice(5, 7)) - 1;

    const dailyReturn = point['Daily Return'];

    if (
      !Number.isInteger(year) ||
      month < 0 ||
      month > 11 ||
      !Number.isInteger(month) ||
      !Number.isFinite(dailyReturn)
    ) {
      continue;
    }

    if (!grouped.has(year)) {
      grouped.set(year, new Map());
    }

    const yearData = grouped.get(year)!;

    const previousGrowth = yearData.get(month) ?? 1;

    yearData.set(
      month,
      previousGrowth * (1 + dailyReturn)
    );
  }

  return Array.from(grouped.entries())
    .sort(([a], [b]) => a - b)
    .map(([year, data]) => {
      const monthlyReturns = Array.from(
        { length: 12 },
        (_, month) => {
          const growth = data.get(month);

          return growth === undefined
            ? null
            : (growth - 1) * 100;
        }
      );

      const annualGrowth = Array.from(
        data.values()
      ).reduce(
        (product, growth) => product * growth,
        1
      );

      return {
        year,
        monthlyReturns,
        annualReturn: (annualGrowth - 1) * 100,
        monthsAvailable: data.size,
      };
    });
}

function getCellColor(value: number | null): string {
  if (value === null) {
    return 'rgba(51, 65, 85, 0.25)';
  }

  if (Math.abs(value) < 0.005) {
    return 'rgba(100, 116, 139, 0.25)';
  }

  const intensity = Math.min(
    0.9,
    0.2 + Math.abs(value) / 10
  );

  return value > 0
    ? `rgba(22, 163, 74, ${intensity})`
    : `rgba(220, 38, 38, ${intensity})`;
}

function formatReturn(value: number | null): string {
  if (value === null) {
    return '—';
  }

  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export default function MonthlyReturnsHeatmap({
  history,
}: MonthlyReturnsHeatmapProps) {
  const yearlyReturns = useMemo(
    () => calculateMonthlyReturns(history),
    [history]
  );

  const availableReturns = yearlyReturns.flatMap(
    (year) =>
      year.monthlyReturns.filter(
        (value): value is number => value !== null
      )
  );

  const positiveMonths = availableReturns.filter(
    (value) => value > 0
  ).length;

  const negativeMonths = availableReturns.filter(
    (value) => value < 0
  ).length;

  const winRate =
    availableReturns.length > 0
      ? (positiveMonths / availableReturns.length) * 100
      : 0;

  const bestMonth =
    availableReturns.length > 0
      ? Math.max(...availableReturns)
      : null;

  const worstMonth =
    availableReturns.length > 0
      ? Math.min(...availableReturns)
      : null;

  return (
    <section className="bg-surface border border-border rounded-xl p-5">

      <h2 className="text-lg font-semibold text-white">
        Monthly Returns Heatmap
      </h2>

      <p className="text-sm text-muted mt-1">
        Compounded portfolio returns by calendar month.
      </p>

      <div className="overflow-x-auto mt-6">
        <table className="w-full border-separate border-spacing-1 text-xs">

          <thead>
            <tr>
              <th className="text-left text-muted p-2">
                Year
              </th>

              {months.map((month) => (
                <th
                  key={month}
                  className="text-muted font-medium p-2"
                >
                  {month}
                </th>
              ))}

              <th className="text-cyan-400 p-2">
                Period
              </th>
            </tr>
          </thead>

          <tbody>
            {yearlyReturns.map((year) => (
              <tr key={year.year}>

                <td className="text-white font-semibold p-2">
                  {year.year}
                </td>

                {year.monthlyReturns.map(
                  (value, month) => (
                    <td
                      key={month}
                      title={`${months[month]} ${year.year}: ${formatReturn(value)}`}
                      className="text-center text-white
                        rounded-md px-2 py-3 whitespace-nowrap"
                      style={{
                        backgroundColor: getCellColor(value),
                      }}
                    >
                      {formatReturn(value)}
                    </td>
                  )
                )}

                <td
                  className="text-center font-semibold
                    rounded-md px-2 py-3 whitespace-nowrap text-white"
                  style={{
                    backgroundColor: getCellColor(
                      year.annualReturn
                    ),
                  }}
                  title={`Return over ${year.monthsAvailable} available months`}
                >
                  {formatReturn(year.annualReturn)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap justify-center gap-5 mt-4 text-xs text-muted">

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-red-600" />
          Negative Return
        </div>

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-slate-600" />
          Neutral / Missing
        </div>

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-green-600" />
          Positive Return
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-6">

        <div className="bg-panel rounded-lg p-4">
          <p className="text-xs text-muted">
            Positive Months
          </p>

          <p className="text-xl font-semibold text-positive mt-1">
            {positiveMonths}
          </p>

          <p className="text-xs text-muted mt-1">
            {negativeMonths} negative months
          </p>
        </div>

        <div className="bg-panel rounded-lg p-4">
          <p className="text-xs text-muted">
            Monthly Win Rate
          </p>

          <p className="text-xl font-semibold text-white mt-1">
            {winRate.toFixed(2)}%
          </p>
        </div>

        <div className="bg-panel rounded-lg p-4">
          <p className="text-xs text-muted">
            Best Month
          </p>

          <p className="text-xl font-semibold text-white mt-1">
            {formatReturn(bestMonth)}
          </p>
        </div>

        <div className="bg-panel rounded-lg p-4">
          <p className="text-xs text-muted">
            Worst Month
          </p>

          <p className="text-xl font-semibold text-white mt-1">
            {formatReturn(worstMonth)}
          </p>
        </div>
      </div>

      <p className="text-xs text-muted mt-5 leading-relaxed">
        Monthly returns are calculated by compounding
        daily returns. Missing months are excluded.
        The Period column represents the compounded
        return over available observations in each year,
        not necessarily a complete calendar year.
        First and last months may contain partial data.
      </p>
    </section>
  );
}
