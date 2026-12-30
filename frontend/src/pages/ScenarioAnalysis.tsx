
import { useEffect, useRef, useState } from 'react';
import StressTesting from '../components/StressTesting';

import {
  ChartNoAxesCombined,
  Wallet,
  Target,
  TrendingUp,
  TrendingDown,
  Activity,
  Shield,
  Play,
  Loader2,
  AlertTriangle,
  Info,
  RotateCcw,
  Download,
  DollarSign,
} from 'lucide-react';

import { usePortfolio } from '../context/PortfolioContext';

import { financialAPI } from '../services/api';

import type {
  SimulationRequest,
  SimulationResponse,
} from '../services/api';

import MetricCard from '../components/MetricCard';
import MonteCarloFanChart from '../components/MonteCarloFanChart';
import GoalProbabilityChart from '../components/GoalProbabilityChart';
import AllocationChart from '../components/AllocationChart';


interface SimulationParameters {
  initialValue: number;
  goal: number;
  years: number;
  simulations: number;
  transitionCost: number;
}

function getDefaultParameters(
  portfolioValue: number
): SimulationParameters {
  return {
    initialValue: portfolioValue,
    goal: portfolioValue * 2.5,
    years: 10,
    simulations: 10000,
    transitionCost: 0,
  };
}

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);

const formatPercent = (value: number) =>
  `${value.toFixed(2)}%`;


interface ParameterInputProps {
  label: string;
  value: number;
  min: number;
  max?: number;
  step?: number;
  description: string;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function ParameterInput({
  label,
  value,
  min,
  max,
  step = 1,
  description,
  disabled = false,
  onChange,
}: ParameterInputProps) {
  return (
    <div>

      <label className="block text-sm font-medium text-slate-200 mb-2">
        {label}
      </label>

      <input
        type="number"
        aria-label={label}
        value={Number.isFinite(value) ? value : ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(event) =>
          onChange(event.target.valueAsNumber)
        }
        className="w-full bg-panel border border-border
          rounded-lg px-4 py-3 text-white text-sm
          outline-none focus:border-cyan-500
          disabled:opacity-50"
      />

      <p className="text-xs text-muted mt-2">
        {description}
      </p>
    </div>
  );
}


function MonteCarloDashboard() {

  const {
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio();

  const [parameters, setParameters] =
    useState<SimulationParameters>(
      () => getDefaultParameters(portfolioValue)
    );

  const [result, setResult] =
    useState<SimulationResponse | null>(null);

  const [analyzedParameters, setAnalyzedParameters] =
    useState<SimulationParameters | null>(null);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const requestId = useRef(0);

  // Reset outdated results when portfolio inputs change.

  const [previousInputs, setPreviousInputs] =
    useState({ weights, portfolioValue, riskFreeRate });

  if (
    previousInputs.weights !== weights ||
    previousInputs.portfolioValue !== portfolioValue ||
    previousInputs.riskFreeRate !== riskFreeRate
  ) {
    setPreviousInputs({ weights, portfolioValue, riskFreeRate });
    setParameters(
      getDefaultParameters(portfolioValue)
    );

    setResult(null);
    setAnalyzedParameters(null);
    setLoading(false);
    setError(null);
  }

  useEffect(() => {
    requestId.current += 1;

    return () => {
      requestId.current += 1;
    };
  }, [weights, portfolioValue, riskFreeRate]);


  const updateParameter = (
    key: keyof SimulationParameters,
    value: number
  ) => {
    setParameters((previous) => ({
      ...previous,
      [key]: value,
    }));

    setResult(null);
    setAnalyzedParameters(null);
    setError(null);
  };

  const resetParameters = () => {
    setParameters(
      getDefaultParameters(portfolioValue)
    );

    setResult(null);
    setAnalyzedParameters(null);
    setError(null);
  };

  const netInvestableCapital =
    parameters.initialValue -
    parameters.transitionCost;


  const validateParameters = (): string | null => {

    if (
      Object.values(parameters).some(
        (value) => !Number.isFinite(value)
      )
    ) {
      return 'Please enter valid numerical values.';
    }

    if (parameters.initialValue <= 0) {
      return 'Initial investment must be greater than zero.';
    }

    if (parameters.goal <= 0) {
      return 'Financial goal must be greater than zero.';
    }

    if (
      !Number.isInteger(parameters.years) ||
      parameters.years < 1 ||
      parameters.years > 30
    ) {
      return 'Investment horizon must be between 1 and 30 years.';
    }

    if (
      !Number.isInteger(parameters.simulations) ||
      parameters.simulations < 1000 ||
      parameters.simulations > 10000
    ) {
      return 'Simulation count must be between 1,000 and 10,000.';
    }

    if (parameters.transitionCost < 0) {
      return 'Transition cost cannot be negative.';
    }

    if (
      parameters.transitionCost >=
      parameters.initialValue
    ) {
      return 'Transition cost must be less than the initial investment.';
    }

    if (
      Object.keys(weights).length === 0 ||
      portfolioValue <= 0
    ) {
      return 'Please configure a valid portfolio in Portfolio Manager.';
    }

    return null;
  };


  const runSimulation = async () => {

    const validationError = validateParameters();

    if (validationError) {
      setError(validationError);
      return;
    }

    const currentRequest = ++requestId.current;

    const snapshot = { ...parameters };

    setLoading(true);
    setError(null);
    setResult(null);
    setAnalyzedParameters(null);

    try {

      const request: SimulationRequest = {
        weights,
        risk_free_rate: riskFreeRate,
        initial_value: snapshot.initialValue,
        goal: snapshot.goal,
        years: snapshot.years,
        simulations: snapshot.simulations,
        transition_cost: snapshot.transitionCost,
      };

      const response =
        await financialAPI.simulatePortfolio(request);

      if (currentRequest !== requestId.current) {
        return;
      }

      if (
        !response.report ||
        !Array.isArray(response.percentile_paths) ||
        response.percentile_paths.length === 0
      ) {
        throw new Error(
          'Unexpected simulation API response.'
        );
      }

      const requiredMetrics = [
        'Mean Terminal Wealth',
        'Median Terminal Wealth',
        '5th Percentile Wealth',
        '95th Percentile Wealth',
        'Probability of Loss (%)',
        'Probability of Reaching Goal (%)',
        'Terminal VaR 95% ($)',
        'Terminal Expected Shortfall ($)',
      ] as const;

      if (
        requiredMetrics.some(
          (key) =>
            !Number.isFinite(response.report[key])
        )
      ) {
        throw new Error(
          'The backend returned invalid simulation metrics.'
        );
      }

      const probability =
        response.report[
          'Probability of Reaching Goal (%)'
        ];

      const lossProbability =
        response.report['Probability of Loss (%)'];

      if (
        probability < 0 ||
        probability > 100 ||
        lossProbability < 0 ||
        lossProbability > 100
      ) {
        throw new Error(
          'The backend returned invalid probabilities.'
        );
      }

      const invalidPaths =
        response.percentile_paths.some((point) => {

          const values = [
            point.Year,
            point.P5,
            point.P25,
            point.Median,
            point.P75,
            point.P95,
          ];

          return (
            values.some(
              (value) => !Number.isFinite(value)
            ) ||
            point.Year < 0 ||
            point.P5 > point.P25 ||
            point.P25 > point.Median ||
            point.Median > point.P75 ||
            point.P75 > point.P95
          );
        });

      if (invalidPaths) {
        throw new Error(
          'The backend returned invalid percentile paths.'
        );
      }

      setResult({
        ...response,
        percentile_paths: [
          ...response.percentile_paths,
        ].sort((a, b) => a.Year - b.Year),
      });

      setAnalyzedParameters(snapshot);

    } catch (err) {

      if (currentRequest !== requestId.current) {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Monte Carlo simulation failed.'
      );

    } finally {

      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };


  const report = result?.report;

  const medianWealth =
    report?.['Median Terminal Wealth'] ?? 0;

  const medianGain =
    report && analyzedParameters
      ? medianWealth -
        analyzedParameters.initialValue
      : 0;

  const medianReturn =
    report &&
    analyzedParameters &&
    analyzedParameters.initialValue > 0
      ? (
          medianWealth /
          analyzedParameters.initialValue - 1
        ) * 100
      : 0;

  const medianAnnualizedGrowth =
    report &&
    analyzedParameters &&
    analyzedParameters.initialValue > 0 &&
    medianWealth > 0
      ? (
          Math.pow(
            medianWealth /
              analyzedParameters.initialValue,
            1 / analyzedParameters.years
          ) - 1
        ) * 100
      : null;


  const downloadCSV = () => {

    if (!result) return;

    const headers = [
      'Year',
      'P5',
      'P25',
      'Median',
      'P75',
      'P95',
    ] as const;

    const csv = [
      headers.join(','),
      ...result.percentile_paths.map(
        (point) =>
          headers
            .map((key) => point[key])
            .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download =
      'nexus-monte-carlo-percentiles.csv';

    document.body.appendChild(link);

    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };


  return (
    <div className="space-y-6">


      <div className="flex flex-wrap justify-between items-start gap-4">

        <div>

          <div className="flex items-center gap-3">

            <ChartNoAxesCombined
              size={28}
              className="text-cyan-400"
            />

            <h1 className="text-2xl font-bold text-white">
              Scenario Analysis
            </h1>
          </div>

          <p className="text-sm text-muted mt-2">
            Monte Carlo simulation, probabilistic
            wealth forecasting and financial goal analysis.
          </p>
        </div>

        <button
          onClick={downloadCSV}
          disabled={!result || loading}
          className="flex items-center gap-2 px-4 py-2
            rounded-lg border border-border bg-surface
            text-sm text-muted hover:text-white
            disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download size={16} />

          Export CSV
        </button>
      </div>


      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        <MetricCard
          title="Goal Success Probability"
          value={
            report
              ? formatPercent(
                  report[
                    'Probability of Reaching Goal (%)'
                  ]
                )
              : '—'
          }
          description="Estimated terminal goal probability"
          icon={Target}
        />

        <MetricCard
          title="Median Terminal Wealth"
          value={
            report
              ? formatCurrency(
                  report['Median Terminal Wealth']
                )
              : '—'
          }
          description="50th percentile outcome"
          icon={Wallet}
        />

        <MetricCard
          title="Mean Terminal Wealth"
          value={
            report
              ? formatCurrency(
                  report['Mean Terminal Wealth']
                )
              : '—'
          }
          description="Average simulated terminal wealth"
          icon={TrendingUp}
        />

        <MetricCard
          title="Probability of Loss"
          value={
            report
              ? formatPercent(
                  report['Probability of Loss (%)']
                )
              : '—'
          }
          description="Backend-reported terminal loss probability"
          icon={Shield}
        />
      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <div className="flex flex-wrap justify-between items-center gap-3">

          <div>

            <h2 className="text-lg font-semibold text-white">
              Simulation Configuration
            </h2>

            <p className="text-sm text-muted mt-1">
              Configure your investment assumptions
              and financial objectives.
            </p>
          </div>

          <button
            onClick={resetParameters}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2
              rounded-lg border border-border bg-panel
              text-sm text-muted hover:text-white
              disabled:opacity-50"
          >
            <RotateCcw size={15} />

            Reset Defaults
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mt-6">

          <ParameterInput
            label="Initial Investment ($)"
            value={parameters.initialValue}
            min={1}
            description="Starting capital before transition costs."
            disabled={loading}
            onChange={(value) =>
              updateParameter('initialValue', value)
            }
          />

          <ParameterInput
            label="Financial Goal ($)"
            value={parameters.goal}
            min={1}
            description="Target portfolio value at the end of the horizon."
            disabled={loading}
            onChange={(value) =>
              updateParameter('goal', value)
            }
          />

          <ParameterInput
            label="Investment Horizon (Years)"
            value={parameters.years}
            min={1}
            max={30}
            description="Projection period between 1 and 30 years."
            disabled={loading}
            onChange={(value) =>
              updateParameter('years', value)
            }
          />

          <ParameterInput
            label="Number of Simulations"
            value={parameters.simulations}
            min={1000}
            max={10000}
            step={1000}
            description="Number of simulated portfolio outcomes."
            disabled={loading}
            onChange={(value) =>
              updateParameter('simulations', value)
            }
          />

          <ParameterInput
            label="Initial Transition Cost ($)"
            value={parameters.transitionCost}
            min={0}
            description="One-time upfront cost deducted from invested capital."
            disabled={loading}
            onChange={(value) =>
              updateParameter('transitionCost', value)
            }
          />

          <div>

            <p className="text-sm font-medium text-slate-200 mb-2">
              Net Investable Capital
            </p>

            <div className="bg-panel border border-border rounded-lg px-4 py-3">

              <p className={`text-sm font-semibold ${
                netInvestableCapital > 0
                  ? 'text-cyan-400'
                  : 'text-red-400'
              }`}>
                {Number.isFinite(netInvestableCapital)
                  ? formatCurrency(netInvestableCapital)
                  : '—'}
              </p>
            </div>

            <p className="text-xs text-muted mt-2">
              Initial investment minus transition cost.
            </p>
          </div>
        </div>


        <div className="mt-6 bg-panel border border-border rounded-lg p-4">

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

            <div>

              <p className="text-xs text-muted">
                Active Portfolio Value
              </p>

              <p className="text-lg font-semibold text-white mt-1">
                {formatCurrency(portfolioValue)}
              </p>
            </div>

            <div>

              <p className="text-xs text-muted">
                Risk-Free Rate
              </p>

              <p className="text-lg font-semibold text-white mt-1">
                {formatPercent(riskFreeRate * 100)}
              </p>
            </div>

            <div>

              <p className="text-xs text-muted">
                Portfolio Assets
              </p>

              <p className="text-lg font-semibold text-white mt-1">
                {
                  Object.values(weights).filter(
                    (weight) => weight > 0
                  ).length
                }
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">

            {Object.entries(weights)
              .filter(([, weight]) => weight > 0)
              .map(([ticker, weight]) => (

                <div
                  key={ticker}
                  className="flex items-center gap-2
                    bg-surface border border-border
                    rounded-md px-3 py-2"
                >

                  <span className="text-xs font-medium text-white">
                    {ticker}
                  </span>

                  <span className="text-xs text-cyan-400">
                    {formatPercent(weight * 100)}
                  </span>
                </div>
              ))}
          </div>
        </div>


        <div className="flex items-start gap-3 mt-5">

          <Info
            size={17}
            className="text-cyan-400 shrink-0 mt-0.5"
          />

          <p className="text-xs text-muted leading-relaxed">
            Simulations use the active portfolio weights.
            Transition costs can be entered manually
            using results from Transition Lab.
            Running a simulation does not modify
            your saved portfolio.
          </p>
        </div>


        <button
          onClick={runSimulation}
          disabled={loading}
          className="mt-6 w-full flex items-center justify-center
            gap-2 rounded-lg bg-cyan-600 hover:bg-cyan-500
            text-white font-medium py-3 transition-colors
            disabled:opacity-50 disabled:cursor-not-allowed"
        >

          {loading ? (

            <>
              <Loader2
                size={18}
                className="animate-spin"
              />

              Running Monte Carlo Simulation...
            </>

          ) : (

            <>
              <Play size={17} />

              Run Monte Carlo Simulation
            </>
          )}
        </button>
      </section>


      {error && (

        <div className="flex items-start gap-3
          rounded-xl border border-red-500/30
          bg-red-500/10 p-4">

          <AlertTriangle
            size={20}
            className="text-red-400 shrink-0"
          />

          <div>

            <p className="text-sm font-semibold text-red-400">
              Simulation Failed
            </p>

            <p className="text-sm text-muted mt-1">
              {error}
            </p>

            <p className="text-xs text-muted mt-2">
              Check your parameters and ensure
              the backend server is running.
            </p>
          </div>
        </div>
      )}


      {loading && (

        <div className="bg-surface border border-border
          rounded-xl p-12 text-center">

          <Loader2
            size={36}
            className="animate-spin text-cyan-400 mx-auto"
          />

          <h3 className="text-lg font-semibold text-white mt-4">
            Simulating Future Portfolio Outcomes
          </h3>

          <p className="text-sm text-muted mt-2">
            Generating {parameters.simulations.toLocaleString()}
            {' '}possible portfolio outcomes over
            {' '}{parameters.years} years.
          </p>
        </div>
      )}


      {!result && !loading && !error && (

        <div className="bg-surface border border-border
          rounded-xl p-12 text-center">

          <div className="w-16 h-16 rounded-full
            bg-cyan-500/10 flex items-center
            justify-center mx-auto">

            <ChartNoAxesCombined
              size={30}
              className="text-cyan-400"
            />
          </div>

          <h3 className="text-lg font-semibold text-white mt-4">
            Ready for Scenario Analysis
          </h3>

          <p className="text-sm text-muted mt-2 max-w-lg mx-auto">
            Configure your investment parameters
            and run the simulation to explore
            potential future wealth outcomes
            and financial goal probabilities.
          </p>
        </div>
      )}


      {result && report && analyzedParameters && (

        <>


          <section className="bg-surface border border-border rounded-xl p-5">

            <div className="flex items-center gap-2">

              <Activity
                size={19}
                className="text-cyan-400"
              />

              <h2 className="text-lg font-semibold text-white">
                Simulation Summary
              </h2>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-5">

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Initial Investment
                </p>

                <p className="text-xl font-semibold text-white mt-1">
                  {formatCurrency(
                    analyzedParameters.initialValue
                  )}
                </p>
              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Median Wealth Gain
                </p>

                <p className={`text-xl font-semibold mt-1 ${
                  medianGain >= 0
                    ? 'text-positive'
                    : 'text-negative'
                }`}>
                  {medianGain > 0 ? '+' : ''}
                  {formatCurrency(medianGain)}
                </p>
              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Median Total Return
                </p>

                <p className={`text-xl font-semibold mt-1 ${
                  medianReturn >= 0
                    ? 'text-positive'
                    : 'text-negative'
                }`}>
                  {formatPercent(medianReturn)}
                </p>
              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Median Annualized Growth
                </p>

                <p className="text-xl font-semibold text-cyan-400 mt-1">
                  {medianAnnualizedGrowth !== null
                    ? formatPercent(medianAnnualizedGrowth)
                    : '—'}
                </p>
              </div>
            </div>
          </section>


          <MonteCarloFanChart
            paths={result.percentile_paths}
            goal={analyzedParameters.goal}
          />


          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            <GoalProbabilityChart
              probability={
                report[
                  'Probability of Reaching Goal (%)'
                ]
              }
              simulations={
                analyzedParameters.simulations
              }
              goal={analyzedParameters.goal}
              probabilityOfLoss={
                report['Probability of Loss (%)']
              }
            />

            <section className="bg-surface border border-border rounded-xl p-5">

              <h2 className="text-lg font-semibold text-white">
                Simulated Portfolio Allocation
              </h2>

              <p className="text-sm text-muted mt-1">
                Active portfolio weights used
                in the simulation engine.
              </p>

              <div className="mt-5">

                <AllocationChart
                  weights={weights}
                />
              </div>

              <div className="border-t border-border mt-5 pt-5 space-y-4">

                {Object.entries(weights)
                  .filter(([, weight]) => weight > 0)
                  .sort((a, b) => b[1] - a[1])
                  .map(([ticker, weight]) => (

                    <div
                      key={ticker}
                      className="flex justify-between items-center"
                    >

                      <div>

                        <p className="text-sm font-medium text-white">
                          {ticker}
                        </p>

                        <p className="text-xs text-muted">
                          {formatPercent(weight * 100)}
                          {' '}allocation
                        </p>
                      </div>

                      <span className="text-sm font-semibold text-white">
                        {formatCurrency(
                          weight *
                          (
                            analyzedParameters.initialValue -
                            analyzedParameters.transitionCost
                          )
                        )}
                      </span>
                    </div>
                  ))}
              </div>
            </section>
          </div>


          <section className="bg-surface border border-border rounded-xl p-6">

            <h2 className="text-lg font-semibold text-white">
              Terminal Wealth Statistics
            </h2>

            <p className="text-sm text-muted mt-1">
              Distribution of simulated portfolio
              wealth after {analyzedParameters.years} years.
            </p>

            <div className="overflow-x-auto mt-5">

              <table className="w-full text-sm">

                <thead>

                  <tr className="border-b border-border">

                    <th className="text-left text-muted font-medium py-3">
                      Statistic
                    </th>

                    <th className="text-right text-muted font-medium py-3">
                      Terminal Wealth
                    </th>

                    <th className="text-right text-muted font-medium py-3">
                      Total Return
                    </th>
                  </tr>
                </thead>

                <tbody>

                  {[
                    {
                      label: '5th Percentile',
                      value: report['5th Percentile Wealth'],
                      color: 'text-red-400',
                    },
                    {
                      label: 'Median (50th Percentile)',
                      value: report['Median Terminal Wealth'],
                      color: 'text-cyan-400',
                    },
                    {
                      label: 'Mean Terminal Wealth',
                      value: report['Mean Terminal Wealth'],
                      color: 'text-white',
                    },
                    {
                      label: '95th Percentile',
                      value: report['95th Percentile Wealth'],
                      color: 'text-green-400',
                    },
                  ].map((item) => {

                    const totalReturn = (
                      item.value /
                      analyzedParameters.initialValue - 1
                    ) * 100;

                    return (

                      <tr
                        key={item.label}
                        className="border-b border-border"
                      >

                        <td className="py-4 text-slate-200">
                          {item.label}
                        </td>

                        <td className={`py-4 text-right font-semibold ${item.color}`}>
                          {formatCurrency(item.value)}
                        </td>

                        <td className={`py-4 text-right font-medium ${
                          totalReturn >= 0
                            ? 'text-positive'
                            : 'text-negative'
                        }`}>
                          {formatPercent(totalReturn)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="text-xs text-muted mt-4">
              Total returns are measured relative
              to the original initial investment,
              before deduction of transition costs.
            </p>
          </section>


          <section>

            <h2 className="text-lg font-semibold text-white mb-4">
              Downside Risk Analysis
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

              <MetricCard
                title="Terminal VaR (95%)"
                value={formatCurrency(
                  report['Terminal VaR 95% ($)']
                )}
                description="Backend-reported signed risk estimate"
                icon={Shield}
              />

              <MetricCard
                title="Terminal Expected Shortfall"
                value={formatCurrency(
                  report['Terminal Expected Shortfall ($)']
                )}
                description="Backend-reported tail risk estimate"
                icon={TrendingDown}
              />

              <MetricCard
                title="5th Percentile Wealth"
                value={formatCurrency(
                  report['5th Percentile Wealth']
                )}
                description="Lower-tail simulated terminal outcome"
                icon={DollarSign}
              />
            </div>

            <div className="bg-surface border border-border rounded-lg p-4 mt-4">

              <div className="flex items-start gap-3">

                <Info
                  size={18}
                  className="text-cyan-400 shrink-0"
                />

                <p className="text-xs text-muted leading-relaxed">
                  VaR and Expected Shortfall are displayed
                  using the backend's original signed values.
                  Negative risk estimates may occur when
                  lower-tail terminal outcomes exceed the
                  reference capital. These values should
                  not be interpreted as guaranteed protection
                  against losses.
                </p>
              </div>
            </div>
          </section>


          <section className="bg-surface border border-border rounded-xl p-6">

            <div className="flex items-center gap-2">

              <Info
                size={20}
                className="text-cyan-400"
              />

              <h2 className="text-lg font-semibold text-white">
                Simulation Methodology
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-5">

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Monte Carlo Simulation
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The backend generates multiple
                  possible portfolio outcomes using
                  modeled return and risk assumptions
                  derived from historical market data.
                </p>
              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Percentile-Based Forecasting
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The fan chart summarizes the
                  distribution of simulated wealth
                  using five percentiles at each
                  observation in the investment horizon.
                </p>
              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Financial Goal Probability
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Goal probability measures the
                  proportion of simulated terminal
                  outcomes that meet the specified
                  financial target.
                </p>
              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Transition Cost Modeling
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Initial transition costs reduce
                  investable capital before future
                  portfolio growth is simulated.
                  This allows analysis of the potential
                  long-term impact of upfront costs.
                </p>
              </div>
            </div>

            <div className="mt-6 bg-panel border border-border rounded-lg p-4">

              <p className="text-xs text-muted leading-relaxed">
                Nexus is a research and educational
                platform. Simulated outcomes depend on
                historical data, model assumptions and
                portfolio composition. Actual market
                behavior may differ substantially.
                These projections are not guarantees
                or personalized investment advice.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function ScenarioAnalysis() {

  const [activeTab, setActiveTab] =
    useState<'monte-carlo' | 'stress-testing'>(
      'monte-carlo'
    );

  return (

    <div className="space-y-6">

      <div className="flex flex-wrap gap-2
        bg-surface border border-border
        rounded-xl p-2">

        <button
          onClick={() => setActiveTab('monte-carlo')}
          className={`flex items-center gap-2 px-5 py-3
            rounded-lg text-sm font-medium transition-colors
            ${
              activeTab === 'monte-carlo'
                ? 'bg-cyan-500/15 text-cyan-400'
                : 'text-muted hover:text-white hover:bg-panel'
            }`}
        >

          <ChartNoAxesCombined size={18} />

          Monte Carlo Simulation

        </button>

        <button
          onClick={() => setActiveTab('stress-testing')}
          className={`flex items-center gap-2 px-5 py-3
            rounded-lg text-sm font-medium transition-colors
            ${
              activeTab === 'stress-testing'
                ? 'bg-cyan-500/15 text-cyan-400'
                : 'text-muted hover:text-white hover:bg-panel'
            }`}
        >

          <Shield size={18} />

          Market Stress Testing

        </button>

      </div>

      {activeTab === 'monte-carlo'
        ? <MonteCarloDashboard />
        : <StressTesting />
      }

    </div>

  );
}
