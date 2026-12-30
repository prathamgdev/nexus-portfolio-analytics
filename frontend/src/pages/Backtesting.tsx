
import { useEffect, useRef, useState } from 'react';

import {
  History,
  Wallet,
  TrendingUp,
  DollarSign,
  Activity,
  Shield,
  Target,
  TrendingDown,
  Play,
  Loader2,
  AlertTriangle,
  Info,
  CalendarDays,
  Download,
} from 'lucide-react';

import { usePortfolio } from '../context/PortfolioContext';
import { financialAPI } from '../services/api';

import MetricCard from '../components/MetricCard';
import PerformanceChart from '../components/PerformanceChart';
import DrawdownChart from '../components/DrawdownChart';
import CumulativeReturnsChart from '../components/CumulativeReturnsChart';
import MonthlyReturnsHeatmap from '../components/MonthlyReturnsHeatmap';
import AllocationChart from '../components/AllocationChart';

interface BacktestReport {
  'Initial Capital': number;
  'Final Portfolio Value': number;
  'Total Return (%)': number;
  'Annualized Return (%)': number;
  'Annualized Volatility (%)': number;
  'Sharpe Ratio': number;
  'Sortino Ratio': number;
  'Maximum Drawdown (%)': number;
  'Initial Transition Cost': number;
  'Rebalancing Fees': number;
  'Total Costs': number;
}

interface BacktestHistoryPoint {
  Date: string;
  'Portfolio Value': number;
  'Daily Return': number;
  'Rebalancing Fee': number;
  'Cumulative Return': number;
  Drawdown: number;
}

interface BacktestResult {
  report: BacktestReport;
  test_start: string;
  test_end: string;
  history: BacktestHistoryPoint[];
}

const formatCurrency = (
  value: number,
  decimals = 0
) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

const formatPercent = (value: number) =>
  `${value.toFixed(2)}%`;

const signedPercent = (value: number) =>
  `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;

const formatDate = (value: string) =>
  new Date(value.slice(0, 10) + 'T00:00:00')
    .toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

export default function Backtesting() {
  const {
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio();

  const [result, setResult] =
    useState<BacktestResult | null>(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const requestId = useRef(0);

  // Clear previous results when portfolio inputs change.
  const [previousInputs, setPreviousInputs] =
    useState({ weights, riskFreeRate });

  if (
    previousInputs.weights !== weights ||
    previousInputs.riskFreeRate !== riskFreeRate
  ) {
    setPreviousInputs({ weights, riskFreeRate });
    setResult(null);
    setLoading(false);
    setError(null);
  }

  useEffect(() => {
    requestId.current += 1;

    return () => {
      requestId.current += 1;
    };
  }, [weights, riskFreeRate]);

  const runBacktest = async () => {
    if (portfolioValue <= 0) {
      setError(
        'Please configure a valid portfolio first.'
      );
      return;
    }

    const currentRequest = ++requestId.current;

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response =
        await financialAPI.backtestPortfolio({
          weights,
          risk_free_rate: riskFreeRate,
        });

      if (currentRequest !== requestId.current) {
        return;
      }

      const data =
        response as unknown as BacktestResult;

      if (
        !data.report ||
        !Array.isArray(data.history) ||
        data.history.length === 0 ||
        !data.test_start ||
        !data.test_end
      ) {
        throw new Error(
          'Unexpected backtesting API response.'
        );
      }

      const requiredMetrics = [
        'Initial Capital',
        'Final Portfolio Value',
        'Total Return (%)',
        'Annualized Return (%)',
        'Annualized Volatility (%)',
        'Sharpe Ratio',
        'Sortino Ratio',
        'Maximum Drawdown (%)',
        'Initial Transition Cost',
        'Rebalancing Fees',
        'Total Costs',
      ] as const;

      if (
        requiredMetrics.some(
          (key) =>
            !Number.isFinite(data.report[key])
        )
      ) {
        throw new Error(
          'The backend returned invalid report metrics.'
        );
      }

      setResult({
        ...data,
        history: [...data.history].sort(
          (a, b) => a.Date.localeCompare(b.Date)
        ),
      });

    } catch (err) {
      if (currentRequest !== requestId.current) {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Backtesting failed. Please try again.'
      );

    } finally {
      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };

  const report = result?.report;

  const totalProfit = report
    ? report['Final Portfolio Value'] -
      report['Initial Capital']
    : 0;

  const costPercentage =
    report && report['Initial Capital'] > 0
      ? (
          report['Total Costs'] /
          report['Initial Capital']
        ) * 100
      : 0;

  const taxOrTransitionCost =
    report?.['Initial Transition Cost'] ?? 0;

  const rebalancingFees =
    report?.['Rebalancing Fees'] ?? 0;

  const totalCosts =
    report?.['Total Costs'] ?? 0;

  // Derive net daily returns from portfolio values.
  // portfolio wealth, including costs in those values.
  const monthlyHistory = result
    ? result.history.map((point, index) => {
        const previousValue =
          index === 0
            ? result.report['Initial Capital']
            : result.history[index - 1][
                'Portfolio Value'
              ];

        const dailyReturn =
          previousValue > 0
            ? point['Portfolio Value'] /
                previousValue - 1
            : Number.NaN;

        return {
          Date: point.Date,
          'Daily Return': dailyReturn,
        };
      })
    : [];

  const downloadCSV = () => {
    if (!result) return;

    const headers = [
      'Date',
      'Portfolio Value',
      'Daily Return',
      'Rebalancing Fee',
      'Cumulative Return',
      'Drawdown',
    ] as const;

    const csv = [
      headers.join(','),
      ...result.history.map((point) =>
        headers.map((key) => point[key]).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = 'nexus-backtest.csv';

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
            <History
              size={28}
              className="text-cyan-400"
            />

            <h1 className="text-2xl font-bold text-white">
              Historical Backtesting
            </h1>
          </div>

          <p className="text-sm text-muted mt-2">
            Evaluate portfolio performance using
            historical market observations.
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


      <section className="bg-surface border border-border rounded-xl p-6">

        <h2 className="text-lg font-semibold text-white">
          Backtesting Configuration
        </h2>

        <p className="text-sm text-muted mt-1">
          Historical analysis using your active
          portfolio allocation.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-5">

          <div className="bg-panel border border-border rounded-lg p-4">
            <p className="text-xs text-muted">
              Active Portfolio Value
            </p>

            <p className="text-xl font-semibold text-white mt-2">
              {formatCurrency(portfolioValue)}
            </p>
          </div>

          <div className="bg-panel border border-border rounded-lg p-4">
            <p className="text-xs text-muted">
              Backtest Initial Capital
            </p>

            <p className="text-xl font-semibold text-white mt-2">
              {report
                ? formatCurrency(
                    report['Initial Capital']
                  )
                : 'Backend-defined'}
            </p>
          </div>

          <div className="bg-panel border border-border rounded-lg p-4">
            <p className="text-xs text-muted">
              Risk-Free Rate
            </p>

            <p className="text-xl font-semibold text-white mt-2">
              {formatPercent(riskFreeRate * 100)}
            </p>
          </div>

          <div className="bg-panel border border-border rounded-lg p-4">
            <p className="text-xs text-muted">
              Assets in Portfolio
            </p>

            <p className="text-xl font-semibold text-white mt-2">
              {
                Object.values(weights).filter(
                  (weight) => weight > 0
                ).length
              }
            </p>
          </div>
        </div>


        <div className="mt-6">
          <h3 className="text-sm font-medium text-slate-200">
            Active Portfolio Weights
          </h3>

          <div className="flex flex-wrap gap-3 mt-3">
            {Object.entries(weights)
              .filter(([, weight]) => weight > 0)
              .map(([ticker, weight]) => (
                <div
                  key={ticker}
                  className="flex items-center gap-3 px-3 py-2
                    rounded-lg bg-panel border border-border"
                >
                  <span className="text-sm font-medium text-white">
                    {ticker}
                  </span>

                  <span className="text-sm text-cyan-400">
                    {formatPercent(weight * 100)}
                  </span>
                </div>
              ))}
          </div>
        </div>


        <div className="flex items-start gap-3 mt-6
          bg-panel border border-border rounded-lg p-4">

          <CalendarDays
            size={19}
            className="text-cyan-400 shrink-0"
          />

          <div>
            <p className="text-sm font-medium text-white">
              Historical Test Period
            </p>

            <p className="text-sm text-muted mt-1">
              {result
                ? `${formatDate(result.test_start)} — ${formatDate(result.test_end)}`
                : 'Determined by the backend historical dataset and test configuration.'}
            </p>

            <p className="text-xs text-muted mt-2">
              Initial capital, date range and
              rebalancing assumptions are controlled
              by the current backend implementation.
            </p>
          </div>
        </div>

        <button
          onClick={runBacktest}
          disabled={loading || portfolioValue <= 0}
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
              Running Historical Backtest...
            </>
          ) : (
            <>
              <Play size={17} />
              Run Historical Backtest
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
              Backtesting Failed
            </p>

            <p className="text-sm text-muted mt-1">
              {error}
            </p>

            <p className="text-xs text-muted mt-2">
              Check the backend server and
              active portfolio configuration.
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
            Analyzing Historical Performance
          </h3>

          <p className="text-sm text-muted mt-2">
            Calculating portfolio growth,
            historical returns, risk and costs.
          </p>
        </div>
      )}


      {!result && !loading && !error && (
        <div className="bg-surface border border-border
          rounded-xl p-12 text-center">

          <div className="w-16 h-16 rounded-full
            bg-cyan-500/10 flex items-center
            justify-center mx-auto">

            <History
              size={30}
              className="text-cyan-400"
            />
          </div>

          <h3 className="text-lg font-semibold text-white mt-4">
            Ready for Historical Analysis
          </h3>

          <p className="text-sm text-muted mt-2 max-w-lg mx-auto">
            Run a backtest to examine how the
            active portfolio would have performed
            during the historical test period.
          </p>
        </div>
      )}


      {result && report && (
        <>


          <section>
            <h2 className="text-lg font-semibold text-white mb-4">
              Performance Summary
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

              <MetricCard
                title="Initial Capital"
                value={formatCurrency(
                  report['Initial Capital']
                )}
                description="Starting backtest capital"
                icon={Wallet}
              />

              <MetricCard
                title="Final Portfolio Value"
                value={formatCurrency(
                  report['Final Portfolio Value']
                )}
                description={`Net change: ${formatCurrency(totalProfit)}`}
                icon={DollarSign}
              />

              <MetricCard
                title="Total Return"
                value={signedPercent(
                  report['Total Return (%)']
                )}
                description="Return over the test period"
                icon={TrendingUp}
              />

              <MetricCard
                title="Annualized Return"
                value={formatPercent(
                  report['Annualized Return (%)']
                )}
                description="Annualized historical performance"
                icon={TrendingUp}
              />

              <MetricCard
                title="Annualized Volatility"
                value={formatPercent(
                  report['Annualized Volatility (%)']
                )}
                description="Historical return variability"
                icon={Activity}
              />

              <MetricCard
                title="Sharpe Ratio"
                value={report['Sharpe Ratio'].toFixed(3)}
                description="Risk-adjusted historical return"
                icon={Shield}
              />

              <MetricCard
                title="Sortino Ratio"
                value={report['Sortino Ratio'].toFixed(3)}
                description="Downside-risk-adjusted return"
                icon={Target}
              />

              <MetricCard
                title="Maximum Drawdown"
                value={formatPercent(
                  report['Maximum Drawdown (%)']
                )}
                description="Largest peak-to-trough decline"
                icon={TrendingDown}
              />
            </div>
          </section>


          <section className="bg-surface border border-border rounded-xl p-5">

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">

              <div>
                <p className="text-xs text-muted">
                  Start Date
                </p>

                <p className="text-sm font-semibold text-white mt-1">
                  {formatDate(result.test_start)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">
                  End Date
                </p>

                <p className="text-sm font-semibold text-white mt-1">
                  {formatDate(result.test_end)}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">
                  Historical Observations
                </p>

                <p className="text-sm font-semibold text-white mt-1">
                  {result.history.length.toLocaleString()}
                </p>
              </div>

              <div>
                <p className="text-xs text-muted">
                  Net Portfolio Change
                </p>

                <p className={`text-sm font-semibold mt-1 ${
                  totalProfit >= 0
                    ? 'text-positive'
                    : 'text-negative'
                }`}>
                  {totalProfit > 0 ? '+' : ''}
                  {formatCurrency(totalProfit)}
                </p>
              </div>
            </div>
          </section>


          <section className="bg-surface border border-border rounded-xl p-5">

            <h2 className="text-lg font-semibold text-white">
              Historical Portfolio Growth
            </h2>

            <p className="text-sm text-muted mt-1">
              Simulated portfolio value using
              historical market data.
            </p>

            <div className="mt-5">
              <PerformanceChart
                history={result.history}
              />
            </div>
          </section>


          <CumulativeReturnsChart
            history={result.history}
          />


          <section className="bg-surface border border-border rounded-xl p-5">

            <h2 className="text-lg font-semibold text-white">
              Historical Drawdown Analysis
            </h2>

            <p className="text-sm text-muted mt-1">
              Portfolio declines relative to
              previous historical peaks.
            </p>

            <div className="mt-5">
              <DrawdownChart
                history={result.history}
              />
            </div>
          </section>


          <MonthlyReturnsHeatmap
            history={monthlyHistory}
          />


          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">

            <section className="bg-surface border border-border rounded-xl p-5">

              <h2 className="text-lg font-semibold text-white">
                Backtesting Cost Analysis
              </h2>

              <p className="text-sm text-muted mt-1">
                Costs reported by the historical
                backtesting engine.
              </p>

              <div className="mt-6 bg-panel rounded-lg p-5">
                <p className="text-xs text-muted">
                  Total Backtesting Costs
                </p>

                <p className="text-3xl font-bold text-amber-400 mt-2">
                  {formatCurrency(totalCosts, 2)}
                </p>

                <p className="text-xs text-muted mt-2">
                  {costPercentage.toFixed(4)}%
                  {' '}of initial capital
                </p>
              </div>

              <div className="space-y-5 mt-6">

                {[
                  {
                    name: 'Initial Transition Cost',
                    value: taxOrTransitionCost,
                    color: '#22d3ee',
                  },
                  {
                    name: 'Rebalancing Fees',
                    value: rebalancingFees,
                    color: '#a78bfa',
                  },
                ].map((cost) => {
                  const percentage =
                    totalCosts > 0
                      ? (cost.value / totalCosts) * 100
                      : 0;

                  return (
                    <div key={cost.name}>

                      <div className="flex justify-between items-center gap-3">

                        <span className="text-sm text-muted">
                          {cost.name}
                        </span>

                        <span className="text-sm font-medium text-white">
                          {formatCurrency(cost.value, 2)}
                        </span>
                      </div>

                      <div className="h-2 bg-slate-800 rounded-full overflow-hidden mt-2">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${percentage}%`,
                            backgroundColor: cost.color,
                          }}
                        />
                      </div>

                      <p className="text-xs text-muted text-right mt-1">
                        {percentage.toFixed(2)}%
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-border mt-6 pt-4">

                <div className="flex justify-between text-sm">
                  <span className="text-muted">
                    Total Costs
                  </span>

                  <span className="font-semibold text-amber-400">
                    {formatCurrency(totalCosts, 2)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-muted mt-5">
                This backtest does not automatically
                import the transition costs calculated
                in Transition Lab.
              </p>
            </section>


            <section className="bg-surface border border-border rounded-xl p-5">

              <h2 className="text-lg font-semibold text-white">
                Backtested Portfolio Allocation
              </h2>

              <p className="text-sm text-muted mt-1">
                Input asset weights used for
                historical analysis.
              </p>

              <div className="mt-5">
                <AllocationChart weights={weights} />
              </div>
            </section>
          </div>


          <section className="bg-surface border border-border rounded-xl p-6">

            <div className="flex items-center gap-2">
              <Info
                size={20}
                className="text-cyan-400"
              />

              <h2 className="text-lg font-semibold text-white">
                Backtesting Methodology
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-5">

              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  Historical Portfolio Simulation
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  The backend applies the supplied
                  portfolio allocation to historical
                  market observations using its
                  configured simulation assumptions.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  Risk-Adjusted Performance
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Sharpe ratio, Sortino ratio,
                  volatility and drawdown provide
                  different perspectives on historical
                  portfolio risk and performance.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  Monthly Return Calculation
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Monthly returns compound daily
                  changes in simulated portfolio value,
                  including costs reflected in that value.
                  Incomplete months use available
                  observations only.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-200">
                  Transaction Cost Modeling
                </h3>

                <p className="text-sm text-muted mt-2 leading-relaxed">
                  Initial transition costs and
                  rebalancing fees are displayed
                  as reported by the backend.
                  Additional real-world costs may
                  not be represented.
                </p>
              </div>
            </div>

            <div className="mt-6 bg-panel border border-border rounded-lg p-4">

              <p className="text-xs text-muted leading-relaxed">
                Historical performance does not
                guarantee future results. Applying
                present-day portfolio weights to
                historical data may introduce
                hindsight or look-ahead bias.
                This analysis is a research
                simulation, not evidence of
                achievable live trading performance.
              </p>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
