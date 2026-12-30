
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from 'recharts';

interface GoalProbabilityChartProps {
  probability: number;
  simulations: number;
  goal: number;
  probabilityOfLoss: number;
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

export default function GoalProbabilityChart({
  probability,
  simulations,
  goal,
  probabilityOfLoss,
}: GoalProbabilityChartProps) {

  const successProbability = Math.max(
    0,
    Math.min(100, probability)
  );

  const failureProbability =
    100 - successProbability;

  const successfulSimulations = Math.round(
    simulations * successProbability / 100
  );

  const failedSimulations =
    simulations - successfulSimulations;

  const chartData = [
    {
      name: 'Goal Achieved',
      value: successProbability,
      color: '#22c55e',
    },
    {
      name: 'Goal Not Achieved',
      value: failureProbability,
      color: '#ef4444',
    },
  ];

  return (
    <section className="bg-surface border border-border rounded-xl p-5">

      <h2 className="text-lg font-semibold text-white">
        Financial Goal Analysis
      </h2>

      <p className="text-sm text-muted mt-1">
        Estimated probability of achieving your
        financial target at the end of the
        investment horizon.
      </p>


      <div className="relative h-70 w-full mt-5">
        <ResponsiveContainer width="100%" height="100%">

          <PieChart>

            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={85}
              outerRadius={110}
              startAngle={90}
              endAngle={-270}
              stroke="none"
              isAnimationActive={false}
            >
              {chartData.map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                />
              ))}
            </Pie>

            <Tooltip
              formatter={(value) =>
                `${Number(value).toFixed(2)}%`
              }
              contentStyle={{
                backgroundColor: '#111827',
                border: '1px solid #334155',
                borderRadius: '8px',
                color: '#e2e8f0',
              }}
            />

          </PieChart>

        </ResponsiveContainer>

        <div className="absolute inset-0 flex flex-col
          items-center justify-center pointer-events-none">

          <p className="text-3xl font-bold text-green-400">
            {successProbability.toFixed(2)}%
          </p>

          <p className="text-xs text-muted mt-1">
            Goal Success Probability
          </p>
        </div>
      </div>


      <div className="grid grid-cols-2 gap-4">

        <div className="bg-panel rounded-lg p-4">

          <div className="flex items-center gap-2">

            <span className="w-2.5 h-2.5 rounded-full bg-green-500" />

            <p className="text-xs text-muted">
              Goal Achieved
            </p>
          </div>

          <p className="text-2xl font-semibold text-green-400 mt-2">
            {successfulSimulations.toLocaleString()}
          </p>

          <p className="text-xs text-muted mt-1">
            Estimated simulation count
          </p>

          <p className="text-sm text-green-400 mt-2">
            {successProbability.toFixed(2)}%
          </p>
        </div>

        <div className="bg-panel rounded-lg p-4">

          <div className="flex items-center gap-2">

            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />

            <p className="text-xs text-muted">
              Goal Not Achieved
            </p>
          </div>

          <p className="text-2xl font-semibold text-red-400 mt-2">
            {failedSimulations.toLocaleString()}
          </p>

          <p className="text-xs text-muted mt-1">
            Estimated simulation count
          </p>

          <p className="text-sm text-red-400 mt-2">
            {failureProbability.toFixed(2)}%
          </p>
        </div>
      </div>


      <div className="border-t border-border mt-6 pt-5 space-y-4">

        <div className="flex justify-between items-center">

          <span className="text-sm text-muted">
            Financial Goal
          </span>

          <span className="text-sm font-semibold text-white">
            {formatCurrency(goal)}
          </span>
        </div>

        <div className="flex justify-between items-center">

          <span className="text-sm text-muted">
            Total Simulations
          </span>

          <span className="text-sm font-semibold text-white">
            {simulations.toLocaleString()}
          </span>
        </div>

        <div className="flex justify-between items-center">

          <span className="text-sm text-muted">
            Probability of Terminal Loss
          </span>

          <span className="text-sm font-semibold text-amber-400">
            {probabilityOfLoss.toFixed(2)}%
          </span>
        </div>
      </div>


      <div className="bg-panel border border-border
        rounded-lg p-4 mt-5">

        <h3 className="text-sm font-medium text-white">
          Understanding the Probability
        </h3>

        <p className="text-xs text-muted mt-2 leading-relaxed">
          Approximately {successProbability.toFixed(2)}%
          of simulated outcomes reached the financial
          goal at the end of the investment horizon.
          Failing to achieve the goal does not
          necessarily mean losing invested capital.
        </p>
      </div>

      <p className="text-xs text-muted mt-4 leading-relaxed">
        Simulation counts are estimated from the
        reported probabilities and may differ slightly
        due to rounding. Probabilities depend on
        the underlying model assumptions and are
        not guarantees of future performance.
      </p>

    </section>
  );
}
