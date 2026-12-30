
import { useEffect, useRef, useState } from 'react';

import {
  ArrowLeftRight,
  Wallet,
  TrendingUp,
  Target,
  DollarSign,
  Play,
  Loader2,
  AlertTriangle,
  Info,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

import { usePortfolio } from '../context/PortfolioContext';

import { transitionAPI } from '../services/api';

import type {
  TransitionRequest,
  TransitionResponse,
} from '../services/api';

import MetricCard from '../components/MetricCard';
import StrategyComparison from '../components/StrategyComparison';
import TransitionCurve from '../components/TransitionCurve';
import TransitionCostBreakdown from '../components/TransitionCostBreakdown';
import AllocationComparison from '../components/AllocationComparison';
import AllocationChart from '../components/AllocationChart';
import BreakEvenAnalysis from '../components/BreakEvenAnalysis';


interface TransitionParameters {
  years: number;
  riskAversion: number;
  maxTurnover: number;
  shortTermTax: number;
  longTermTax: number;
  transactionFee: number;
  exitCharge: number;
}

const defaultParameters: TransitionParameters = {
  years: 5,
  riskAversion: 3,
  maxTurnover: 30,
  shortTermTax: 30,
  longTermTax: 15,
  transactionFee: 0.1,
  exitCharge: 0.5,
};


const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);


interface ParameterInputProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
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
  suffix = '',
  description,
  disabled = false,
  onChange,
}: ParameterInputProps) {
  return (
    <div>
      <div className="flex justify-between items-center mb-2">
        <label className="text-sm font-medium text-slate-200">
          {label}
        </label>

        <span className="text-sm font-semibold text-cyan-400">
          {Number(value.toFixed(2))}
          {suffix}
        </span>
      </div>

      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) =>
          onChange(Number(event.target.value))
        }
        className="w-full accent-cyan-500 cursor-pointer
          disabled:opacity-50 disabled:cursor-not-allowed"
      />

      <div className="flex justify-between text-xs text-muted mt-1">
        <span>
          {min}
          {suffix}
        </span>

        <span>
          {max}
          {suffix}
        </span>
      </div>

      <p className="text-xs text-muted mt-2">
        {description}
      </p>
    </div>
  );
}


export default function TransitionLab() {


  const {
    holdings,
    weights,
    portfolioValue,
    totalCostBasis,
    unrealizedGain,
  } = usePortfolio();


  const [parameters, setParameters] =
    useState<TransitionParameters>({
      ...defaultParameters,
    });

  const [result, setResult] =
    useState<TransitionResponse | null>(null);

  const [analyzedParameters, setAnalyzedParameters] =
    useState<TransitionParameters | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const requestId = useRef(0);


  const [previousInputs, setPreviousInputs] =
    useState({ holdings });

  if (
    previousInputs.holdings !== holdings
  ) {
    setPreviousInputs({ holdings });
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
  }, [holdings]);


  const updateParameter = (
    key: keyof TransitionParameters,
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
    setParameters({ ...defaultParameters });

    setResult(null);
    setAnalyzedParameters(null);
    setError(null);
  };


  const runAnalysis = async () => {

    if (holdings.length === 0 || portfolioValue <= 0) {
      setError(
        'Please configure a valid portfolio in Portfolio Manager.'
      );

      return;
    }

    const currentRequest = ++requestId.current;

    const parameterSnapshot = { ...parameters };

    setLoading(true);
    setError(null);
    setResult(null);
    setAnalyzedParameters(null);

    try {

      const request: TransitionRequest = {

        holdings: holdings.map((holding) => ({
          ticker: holding.ticker,
          market_value: holding.market_value,
          cost_basis: holding.cost_basis,
          holding_days: holding.holding_days,
        })),

        years: parameterSnapshot.years,

        risk_aversion:
          parameterSnapshot.riskAversion,

        max_turnover:
          parameterSnapshot.maxTurnover / 100,

        short_term_tax_rate:
          parameterSnapshot.shortTermTax / 100,

        long_term_tax_rate:
          parameterSnapshot.longTermTax / 100,

        transaction_fee_rate:
          parameterSnapshot.transactionFee / 100,

        exit_charge_rate:
          parameterSnapshot.exitCharge / 100,
      };

      const response =
        await transitionAPI.analyzeTransition(request);

      // Ignore outdated requests.

      if (currentRequest !== requestId.current) {
        return;
      }

      // Validate the transition and break-even response.

      if (
        !response.optimal_strategy ||
        !response.retain_strategy ||
        !response.full_transition ||
        !Array.isArray(response.all_strategies) ||
        !response.break_even ||
        !response.break_even.optimal ||
        !response.break_even.full ||
        !Array.isArray(
          response.break_even.wealth_projection
        ) ||
        response.break_even.wealth_projection.length === 0
      ) {
        throw new Error(
          'Unexpected transition API response.'
        );
      }

      setResult(response);

      setAnalyzedParameters(parameterSnapshot);

    } catch (err) {

      if (currentRequest !== requestId.current) {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Transition analysis failed. Please try again.'
      );

    } finally {

      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };


  const optimal = result?.optimal_strategy;

  const wealthImprovement = result
    ? result.optimal_strategy['Projected Wealth'] -
      result.retain_strategy['Projected Wealth']
    : 0;

  const wealthImprovementPercent =
    result &&
    result.retain_strategy['Projected Wealth'] > 0
      ? (
          wealthImprovement /
          result.retain_strategy['Projected Wealth']
        ) * 100
      : 0;

  const unrealizedGainPercent =
    totalCostBasis > 0
      ? (unrealizedGain / totalCostBasis) * 100
      : 0;

  const transitionFraction =
    optimal?.['Transition Fraction'] ?? 0;

  const strategyName =
    transitionFraction <= 1e-8
      ? 'Retain Portfolio'
      : transitionFraction >= 1 - 1e-8
        ? 'Full Transition'
        : 'Partial Transition';

  const withinTurnoverLimit =
    optimal && analyzedParameters
      ? optimal['Turnover (%)'] <=
        analyzedParameters.maxTurnover + 1e-8
      : false;

  const fullTransitionFeasible =
    result && analyzedParameters
      ? result.full_transition['Turnover (%)'] <=
        analyzedParameters.maxTurnover + 1e-8
      : false;

  const signedCurrency = (value: number) =>
    value >= 0
      ? `+${formatCurrency(value)}`
      : formatCurrency(value);


  return (
    <div className="space-y-6">


      <div className="flex flex-wrap justify-between items-start gap-4">

        <div>

          <div className="flex items-center gap-3">

            <ArrowLeftRight
              size={28}
              className="text-cyan-400"
            />

            <h1 className="text-2xl font-bold text-white">
              Transition Lab
            </h1>

          </div>

          <p className="text-sm text-muted mt-2">
            Tax-aware portfolio transition optimization
            and investment strategy comparison.
          </p>

        </div>

        <div className="flex items-center gap-2 px-3 py-2
          rounded-lg border border-border bg-surface">

          <ShieldCheck
            size={16}
            className="text-cyan-400"
          />

          <span className="text-xs text-muted">
            Constraint-Aware Optimization
          </span>

        </div>

      </div>


      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        <MetricCard
          title="Portfolio Value"
          value={formatCurrency(portfolioValue)}
          description="Current market value"
          icon={Wallet}
        />

        <MetricCard
          title="Unrealized Gains"
          value={signedCurrency(unrealizedGain)}
          description={
            totalCostBasis > 0
              ? `${unrealizedGainPercent.toFixed(2)}% relative to cost basis`
              : 'Percentage unavailable: zero cost basis'
          }
          icon={TrendingUp}
        />

        <MetricCard
          title="Optimal Transition"
          value={
            optimal
              ? `${optimal['Transition (%)'].toFixed(0)}%`
              : '—'
          }
          description={
            optimal
              ? `${optimal['Turnover (%)'].toFixed(2)}% actual turnover`
              : 'Run analysis to calculate'
          }
          icon={Target}
        />

        <MetricCard
          title="Projected Wealth Improvement"
          value={
            result
              ? signedCurrency(wealthImprovement)
              : '—'
          }
          description={
            result
              ? `${wealthImprovementPercent.toFixed(2)}% versus retaining`
              : 'Estimated benefit versus retaining'
          }
          icon={DollarSign}
        />

      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <div className="flex flex-wrap justify-between items-center gap-3 mb-6">

          <div>

            <h2 className="text-lg font-semibold text-white">
              Transition Parameters
            </h2>

            <p className="text-sm text-muted mt-1">
              Configure investment assumptions,
              constraints and transition costs.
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

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-7">

          <ParameterInput
            label="Investment Horizon"
            value={parameters.years}
            min={1}
            max={30}
            suffix=" years"
            description="Time horizon used for projected wealth."
            disabled={loading}
            onChange={(value) =>
              updateParameter('years', value)
            }
          />

          <ParameterInput
            label="Risk Aversion"
            value={parameters.riskAversion}
            min={0}
            max={10}
            step={0.5}
            description="Higher values penalize portfolio risk more heavily."
            disabled={loading}
            onChange={(value) =>
              updateParameter('riskAversion', value)
            }
          />

          <ParameterInput
            label="Maximum Turnover"
            value={parameters.maxTurnover}
            min={0}
            max={100}
            suffix="%"
            description="Maximum permitted portfolio turnover."
            disabled={loading}
            onChange={(value) =>
              updateParameter('maxTurnover', value)
            }
          />

          <ParameterInput
            label="Short-Term Capital Gains Tax"
            value={parameters.shortTermTax}
            min={0}
            max={50}
            step={1}
            suffix="%"
            description="Assumed tax rate for short-term realized gains."
            disabled={loading}
            onChange={(value) =>
              updateParameter('shortTermTax', value)
            }
          />

          <ParameterInput
            label="Long-Term Capital Gains Tax"
            value={parameters.longTermTax}
            min={0}
            max={50}
            step={1}
            suffix="%"
            description="Assumed tax rate for long-term realized gains."
            disabled={loading}
            onChange={(value) =>
              updateParameter('longTermTax', value)
            }
          />

          <ParameterInput
            label="Transaction Fee"
            value={parameters.transactionFee}
            min={0}
            max={2}
            step={0.05}
            suffix="%"
            description="Assumed transaction fee rate."
            disabled={loading}
            onChange={(value) =>
              updateParameter('transactionFee', value)
            }
          />

          <ParameterInput
            label="Exit Charge"
            value={parameters.exitCharge}
            min={0}
            max={5}
            step={0.1}
            suffix="%"
            description="Assumed exit or surrender charge rate."
            disabled={loading}
            onChange={(value) =>
              updateParameter('exitCharge', value)
            }
          />

        </div>

        <div className="mt-6 p-4 rounded-lg bg-panel border border-border">

          <div className="flex items-start gap-3">

            <Info
              size={18}
              className="text-cyan-400 shrink-0 mt-0.5"
            />

            <p className="text-xs text-muted leading-relaxed">
              Tax rates and charges are configurable
              modeling assumptions. They do not represent
              a complete jurisdiction-specific tax
              calculation. Analysis uses the active
              portfolio saved in Portfolio Manager.
            </p>

          </div>

        </div>

        <button
          onClick={runAnalysis}
          disabled={loading || portfolioValue <= 0}
          className="mt-6 w-full flex justify-center items-center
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

              Evaluating Transition Strategies...
            </>

          ) : (

            <>
              <Play size={17} />

              Run Transition Analysis
            </>

          )}

        </button>

      </section>


      {error && (

        <div className="flex items-start gap-3 p-4
          rounded-xl border border-red-500/30 bg-red-500/10">

          <AlertTriangle
            size={20}
            className="text-red-400 shrink-0"
          />

          <div>

            <p className="text-sm font-semibold text-red-400">
              Analysis Failed
            </p>

            <p className="text-sm text-muted mt-1">
              {error}
            </p>

            <p className="text-xs text-muted mt-2">
              Check that the backend is running and
              the portfolio and parameters are valid.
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

          <h3 className="text-white font-semibold mt-4">
            Optimizing Portfolio Transition
          </h3>

          <p className="text-sm text-muted mt-2">
            Evaluating transition costs, risk, turnover,
            break-even periods and projected portfolio outcomes.
          </p>

        </div>

      )}


      {!result && !loading && !error && (

        <div className="bg-surface border border-border
          rounded-xl p-12 text-center">

          <div className="w-16 h-16 rounded-full bg-cyan-500/10
            flex items-center justify-center mx-auto">

            <ArrowLeftRight
              size={30}
              className="text-cyan-400"
            />

          </div>

          <h3 className="text-lg font-semibold text-white mt-4">
            Ready for Transition Analysis
          </h3>

          <p className="text-sm text-muted mt-2 max-w-lg mx-auto">
            Configure the parameters above and run the
            analysis to compare retaining your existing
            portfolio, partially transitioning or moving
            entirely towards the target allocation.
          </p>

        </div>

      )}


      {result && optimal && analyzedParameters && (

        <>


          <section className="bg-surface border border-cyan-500/50
            rounded-xl p-6">

            <div className="flex items-center gap-2">

              <Target
                size={20}
                className="text-cyan-400"
              />

              <span className="text-sm font-semibold text-cyan-400">
                Model-Selected Strategy
              </span>

            </div>

            <h2 className="text-2xl font-bold text-white mt-3">
              {strategyName} —{' '}
              {optimal['Transition (%)'].toFixed(0)}%
            </h2>

            <p className="text-sm text-muted mt-2 leading-relaxed">
              The optimization engine selected this
              strategy using its risk-adjusted objective,
              transition costs and turnover constraint.
              The transition fraction represents progress
              towards the target allocation, not the
              percentage of assets sold.
            </p>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mt-6">

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Transition Cost
                </p>

                <p className="text-xl font-semibold text-amber-400 mt-1">
                  {formatCurrency(
                    optimal['Transition Cost']
                  )}
                </p>

              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Net Investable Value
                </p>

                <p className="text-xl font-semibold text-white mt-1">
                  {formatCurrency(
                    optimal['Net Portfolio Value']
                  )}
                </p>

              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Projected Wealth
                </p>

                <p className="text-xl font-semibold text-positive mt-1">
                  {formatCurrency(
                    optimal['Projected Wealth']
                  )}
                </p>

                <p className="text-xs text-muted mt-1">
                  After {analyzedParameters.years} years
                </p>

              </div>

              <div className="bg-panel rounded-lg p-4">

                <p className="text-xs text-muted">
                  Actual Turnover
                </p>

                <p className={`text-xl font-semibold mt-1 ${
                  withinTurnoverLimit
                    ? 'text-positive'
                    : 'text-negative'
                }`}>

                  {optimal['Turnover (%)'].toFixed(2)}%

                </p>

                <p className="text-xs text-muted mt-1">
                  Limit: {analyzedParameters.maxTurnover}%
                </p>

              </div>

            </div>

            <div className={`flex items-center gap-2 mt-5 text-sm ${
              withinTurnoverLimit
                ? 'text-positive'
                : 'text-negative'
            }`}>

              {withinTurnoverLimit ? (

                <ShieldCheck size={17} />

              ) : (

                <AlertTriangle size={17} />

              )}

              {withinTurnoverLimit
                ? 'Selected strategy satisfies the turnover constraint.'
                : 'Selected strategy exceeds the turnover constraint.'}

            </div>

          </section>


          <StrategyComparison
            result={result}
            maxTurnover={
              analyzedParameters.maxTurnover / 100
            }
          />


          <TransitionCurve
            strategies={result.all_strategies}
            optimal={optimal}
            maxTurnover={
              analyzedParameters.maxTurnover / 100
            }
          />


          <BreakEvenAnalysis
            analysis={result.break_even}
            fullTransitionFeasible={
              fullTransitionFeasible
            }
          />


          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            <TransitionCostBreakdown
              strategy={optimal}
              portfolioValue={portfolioValue}
            />

            <section className="bg-surface border border-border
              rounded-xl p-5">

              <h2 className="text-lg font-semibold text-white">
                Proposed Portfolio Allocation
              </h2>

              <p className="text-sm text-muted mt-1">
                Model-selected asset weights after transition.
              </p>

              <div className="mt-5">

                <AllocationChart
                  weights={optimal['Weights']}
                />

              </div>

              <div className="border-t border-border mt-4 pt-4 space-y-3">

                {Object.entries(optimal['Weights'])
                  .sort((a, b) => b[1] - a[1])
                  .map(([ticker, weight]) => (

                    <div
                      key={ticker}
                      className="flex justify-between text-sm"
                    >

                      <span className="text-muted">
                        {ticker}
                      </span>

                      <span className="font-medium text-white">

                        {formatCurrency(
                          weight *
                          optimal['Net Portfolio Value']
                        )}

                      </span>

                    </div>

                  ))}

              </div>

            </section>

          </div>


          <AllocationComparison
            currentWeights={weights}
            optimizedWeights={optimal['Weights']}
            portfolioValue={portfolioValue}
          />


          <section className="bg-surface border border-border
            rounded-xl p-6">

            <div className="flex items-center gap-2">

              <Info
                size={19}
                className="text-cyan-400"
              />

              <h2 className="text-lg font-semibold text-white">
                Analysis Methodology
              </h2>

            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Transition Optimization
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The backend evaluates multiple transition
                  fractions between the existing portfolio
                  and its internally determined target
                  allocation.
                </p>

              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Cost-Aware Evaluation
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Estimated capital gains taxes,
                  transaction fees and exit charges
                  reduce the investable portfolio value.
                </p>

              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Risk and Constraints
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The selected transition reflects the
                  backend objective and the configured
                  maximum turnover. Full transition is
                  displayed as a comparison even when
                  it exceeds the constraint.
                </p>

              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Projected Wealth
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Wealth estimates depend on modeled
                  expected returns and the selected
                  investment horizon. Actual market
                  outcomes may differ substantially.
                </p>

              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Break-even Analysis
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Break-even analysis estimates the time
                  required for a transitioned portfolio
                  to recover its upfront costs relative
                  to retaining the existing portfolio.
                  Calculations assume constant annual returns.
                </p>

              </div>

              <div>

                <h3 className="text-sm font-semibold text-slate-200">
                  Required Return Analysis
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The required annual return represents
                  the minimum modeled return necessary
                  to match the retained portfolio's wealth
                  by the selected investment horizon.
                  It is not a guaranteed investment return.
                </p>

              </div>

            </div>

            <div className="mt-6 rounded-lg bg-panel
              border border-border p-4">

              <p className="text-xs text-muted leading-relaxed">
                Nexus is a research and educational
                platform. Results are model-based
                estimates, not personalized investment
                or tax advice. Running an analysis does
                not modify your saved portfolio or
                execute any trades. The target allocation
                and risk-free-rate assumptions are
                determined by the transition backend.
              </p>

            </div>

          </section>

        </>

      )}

    </div>
  );
}
