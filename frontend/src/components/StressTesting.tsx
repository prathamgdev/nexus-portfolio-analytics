
import { useEffect, useRef, useState } from 'react';

import {
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wallet,
  Activity,
  Play,
  Loader2,
  Download,
  Info,
} from 'lucide-react';

import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';

import { usePortfolio } from '../context/PortfolioContext';
import { financialAPI } from '../services/api';

import type {
  StressTestResponse,
  StressTestRequest,
} from '../services/api';

import MetricCard from './MetricCard';

const formatCurrency = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(value);

const formatPercent = (value: number) =>
  `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;

const impactColor = (value: number) =>
  value < 0
    ? 'text-negative'
    : value > 0
      ? 'text-positive'
      : 'text-muted';

export default function StressTesting() {

  const {
    weights,
    portfolioValue,
    riskFreeRate,
  } = usePortfolio();

  const assets = Object.keys(weights);

  const [includePresets, setIncludePresets] =
    useState(true);

  const [includeCustom, setIncludeCustom] =
    useState(false);

  const [customShocks, setCustomShocks] =
    useState<Record<string, number>>(() =>
      Object.fromEntries(
        Object.keys(weights).map(ticker => [ticker, 0])
      )
    );

  const [result, setResult] =
    useState<StressTestResponse | null>(null);

  const [selectedScenario, setSelectedScenario] =
    useState('');

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const requestId = useRef(0);

  // Reset results when the active portfolio changes.

  const [previousInputs, setPreviousInputs] =
    useState({ weights, portfolioValue, riskFreeRate });

  if (
    previousInputs.weights !== weights ||
    previousInputs.portfolioValue !== portfolioValue ||
    previousInputs.riskFreeRate !== riskFreeRate
  ) {
    setPreviousInputs({ weights, portfolioValue, riskFreeRate });
    setCustomShocks(
      Object.fromEntries(
        Object.keys(weights).map(
          (ticker) => [ticker, 0]
        )
      )
    );

    setResult(null);
    setSelectedScenario('');
    setError(null);
    setLoading(false);
  }

  useEffect(() => {
    requestId.current += 1;

    return () => {
      requestId.current += 1;
    };
  }, [weights, portfolioValue, riskFreeRate]);

  const clearResults = () => {
    setResult(null);
    setSelectedScenario('');
    setError(null);
  };


  const runStressTest = async () => {

    if (!includePresets && !includeCustom) {
      setError('Select at least one scenario type.');
      return;
    }

    if (
      !Number.isFinite(portfolioValue) ||
      portfolioValue <= 0 ||
      assets.length === 0
    ) {
      setError('Configure a valid portfolio first.');
      return;
    }

    if (
      includeCustom &&
      assets.some((ticker) => {

        const shock = customShocks[ticker];

        return (
          !Number.isFinite(shock) ||
          shock < -100 ||
          shock > 1000
        );
      })
    ) {
      setError(
        'Custom shocks must be between -100% and +1000%.'
      );
      return;
    }

    const currentRequest = ++requestId.current;

    setLoading(true);
    clearResults();

    try {

      const request: StressTestRequest = {
        weights,
        risk_free_rate: riskFreeRate,
        portfolio_value: portfolioValue,
        include_presets: includePresets,

        custom_shocks: includeCustom
          ? Object.fromEntries(
              assets.map((ticker) => [
                ticker,
                customShocks[ticker] / 100,
              ])
            )
          : null,
      };

      const response =
        await financialAPI.stressTest(request);

      if (currentRequest !== requestId.current) {
        return;
      }

      if (
        !Array.isArray(response.scenarios) ||
        response.scenarios.length === 0 ||
        !response.worst_scenario ||
        !response.best_scenario ||
        response.scenario_count !==
          response.scenarios.length ||
        !Number.isFinite(response.portfolio_value)
      ) {
        throw new Error(
          'Unexpected stress testing API response.'
        );
      }

      const invalidScenario = response.scenarios.some(
        (scenario) =>
          !Number.isFinite(scenario.portfolio_impact_pct) ||
          !Number.isFinite(scenario.profit_loss) ||
          !Number.isFinite(scenario.post_shock_value) ||
          !Array.isArray(scenario.asset_contributions) ||
          scenario.asset_contributions.some(
            (asset) =>
              [
                asset.weight,
                asset.shock_pct,
                asset.market_value,
                asset.contribution_pct,
                asset.profit_loss,
                asset.post_shock_value,
              ].some((value) => !Number.isFinite(value))
          )
      );

      if (invalidScenario) {
        throw new Error(
          'The backend returned invalid scenario metrics.'
        );
      }

      setResult(response);
      setSelectedScenario(response.worst_scenario.id);

    } catch (err) {

      if (currentRequest !== requestId.current) {
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : 'Stress testing failed.'
      );

    } finally {

      if (currentRequest === requestId.current) {
        setLoading(false);
      }
    }
  };


  const selected = result?.scenarios.find(
    (scenario) => scenario.id === selectedScenario
  );

  const chartData = result
    ? [...result.scenarios]
        .sort(
          (a, b) =>
            a.portfolio_impact_pct -
            b.portfolio_impact_pct
        )
        .map((scenario) => ({
          name: scenario.name,
          impact: scenario.portfolio_impact_pct,
        }))
    : [];


  const downloadCSV = () => {

    if (!result) return;

    const headers = [
      'Scenario',
      'Portfolio Impact (%)',
      'Profit/Loss ($)',
      'Post-Shock Value ($)',
      'Ticker',
      'Weight (%)',
      'Asset Shock (%)',
      'Contribution (Percentage Points)',
      'Asset Profit/Loss ($)',
      'Asset Post-Shock Value ($)',
    ];

    const rows = result.scenarios.flatMap(
      (scenario) =>
        scenario.asset_contributions.map(
          (asset) => [
            scenario.name,
            scenario.portfolio_impact_pct,
            scenario.profit_loss,
            scenario.post_shock_value,
            asset.ticker,
            asset.weight * 100,
            asset.shock_pct,
            asset.contribution_pct,
            asset.profit_loss,
            asset.post_shock_value,
          ]
        )
    );

    const escapeCSV = (value: string | number) =>
      `"${String(value).replace(/"/g, '""')}"`;

    const csv = [
      headers.map(escapeCSV).join(','),
      ...rows.map(
        (row) => row.map(escapeCSV).join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;
    link.download = 'nexus-stress-testing.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    URL.revokeObjectURL(url);
  };


  return (

    <div className="space-y-6">


      <div className="flex flex-wrap items-start justify-between gap-4">

        <div>

          <div className="flex items-center gap-3">

            <ShieldAlert
              size={28}
              className="text-cyan-400"
            />

            <h2 className="text-2xl font-bold text-white">
              Market Stress Testing
            </h2>

          </div>

          <p className="text-sm text-muted mt-2">
            Evaluate portfolio resilience under
            hypothetical extreme market conditions.
          </p>

        </div>

        <button
          onClick={downloadCSV}
          disabled={!result || loading}
          className="flex items-center gap-2 px-4 py-2
            bg-surface border border-border rounded-lg
            text-sm text-muted hover:text-white
            disabled:opacity-40"
        >
          <Download size={16} />
          Export CSV
        </button>

      </div>


      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">

        <MetricCard
          title="Portfolio Value"
          value={formatCurrency(portfolioValue)}
          description="Active portfolio market value"
          icon={Wallet}
        />

        <MetricCard
          title="Worst Scenario Impact"
          value={
            result
              ? formatPercent(
                  result.worst_scenario.portfolio_impact_pct
                )
              : '—'
          }
          description={
            result?.worst_scenario.name ??
            'Lowest modeled scenario return'
          }
          icon={TrendingDown}
        />

        <MetricCard
          title="Best Scenario Impact"
          value={
            result
              ? formatPercent(
                  result.best_scenario.portfolio_impact_pct
                )
              : '—'
          }
          description={
            result?.best_scenario.name ??
            'Highest modeled scenario return'
          }
          icon={TrendingUp}
        />

        <MetricCard
          title="Scenarios Evaluated"
          value={String(result?.scenario_count ?? 0)}
          description="Hypothetical market scenarios"
          icon={Activity}
        />

      </div>


      <section className="bg-surface border border-border rounded-xl p-6">

        <h2 className="text-lg font-semibold text-white">
          Stress Test Configuration
        </h2>

        <p className="text-sm text-muted mt-2">
          Select predefined scenarios or configure
          individual asset price shocks.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">

          <label className="flex items-start gap-3 bg-panel border border-border rounded-lg p-4 cursor-pointer">

            <input
              type="checkbox"
              checked={includePresets}
              disabled={loading}
              onChange={(event) => {
                setIncludePresets(event.target.checked);
                clearResults();
              }}
              className="mt-1 accent-cyan-500"
            />

            <div>
              <p className="font-medium text-white">
                Predefined Market Scenarios
              </p>

              <p className="text-xs text-muted mt-2">
                Six hypothetical crisis, inflation,
                interest rate and recovery scenarios.
              </p>
            </div>

          </label>

          <label className="flex items-start gap-3 bg-panel border border-border rounded-lg p-4 cursor-pointer">

            <input
              type="checkbox"
              checked={includeCustom}
              disabled={loading}
              onChange={(event) => {
                setIncludeCustom(event.target.checked);
                clearResults();
              }}
              className="mt-1 accent-cyan-500"
            />

            <div>
              <p className="font-medium text-white">
                Custom Market Scenario
              </p>

              <p className="text-xs text-muted mt-2">
                Define individual price changes
                for every portfolio asset.
              </p>
            </div>

          </label>

        </div>


        <div className="flex flex-wrap gap-3 mt-5">

          {Object.entries(weights).map(
            ([ticker, weight]) => (

              <div
                key={ticker}
                className="bg-panel border border-border
                  rounded-lg px-3 py-2 text-sm"
              >
                <span className="text-white">
                  {ticker}
                </span>

                <span className="text-cyan-400 ml-2">
                  {(weight * 100).toFixed(2)}%
                </span>
              </div>

            )
          )}

        </div>


        {includeCustom && (

          <div className="mt-6 border-t border-border pt-6">

            <h3 className="text-sm font-semibold text-white">
              Custom Asset Shocks
            </h3>

            <p className="text-xs text-muted mt-2">
              Enter percentage changes. Negative values
              represent losses and positive values represent gains.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4 mt-4">

              {assets.map((ticker) => (

                <div key={ticker}>

                  <label className="block text-sm text-slate-200 mb-2">
                    {ticker} Shock (%)
                  </label>

                  <input
                    type="number"
                    aria-label={`${ticker} shock percentage`}
                    min={-100}
                    max={1000}
                    step={1}
                    disabled={loading}
                    value={
                      Number.isFinite(customShocks[ticker])
                        ? customShocks[ticker]
                        : ''
                    }
                    onChange={(event) => {

                      const value =
                        event.target.valueAsNumber;

                      setCustomShocks((previous) => ({
                        ...previous,
                        [ticker]: value,
                      }));

                      clearResults();
                    }}
                    className="w-full bg-panel border border-border
                      rounded-lg px-3 py-3 text-white
                      outline-none focus:border-cyan-500"
                  />

                </div>

              ))}

            </div>

            <button
              disabled={loading}
              onClick={() => {

                setCustomShocks(
                  Object.fromEntries(
                    assets.map((ticker) => [ticker, 0])
                  )
                );

                clearResults();
              }}
              className="mt-4 text-sm text-cyan-400
                hover:text-cyan-300 disabled:opacity-40"
            >
              Reset all shocks to zero
            </button>

          </div>

        )}

        <button
          onClick={runStressTest}
          disabled={loading}
          className="mt-6 w-full flex items-center justify-center
            gap-2 bg-cyan-600 hover:bg-cyan-500
            rounded-lg py-3 text-white font-medium
            disabled:opacity-50"
        >

          {loading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Running Stress Tests...
            </>
          ) : (
            <>
              <Play size={17} />
              Run Market Stress Tests
            </>
          )}

        </button>

      </section>


      {error && (

        <div
          role="alert"
          className="bg-red-500/10 border border-red-500/30
            rounded-xl p-4 text-sm text-red-400"
        >
          {error}
        </div>

      )}


      {!result && !loading && !error && (

        <section className="bg-surface border border-border rounded-xl p-12 text-center">

          <ShieldAlert
            size={36}
            className="text-cyan-400 mx-auto"
          />

          <h3 className="text-lg font-semibold text-white mt-4">
            Ready for Market Stress Testing
          </h3>

          <p className="text-sm text-muted mt-2">
            Run a stress test to evaluate potential
            portfolio gains and losses.
          </p>

        </section>

      )}

      {result && (

        <>


          <section className="bg-surface border border-border rounded-xl p-6">

            <h2 className="text-lg font-semibold text-white">
              Worst Modeled Scenario
            </h2>

            <p className="text-sm text-muted mt-2">
              {result.worst_scenario.name}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5">

              {[
                {
                  label: 'Portfolio Impact',
                  value: formatPercent(
                    result.worst_scenario.portfolio_impact_pct
                  ),
                  color: impactColor(
                    result.worst_scenario.portfolio_impact_pct
                  ),
                },
                {
                  label: 'Profit / Loss',
                  value: formatCurrency(
                    result.worst_scenario.profit_loss
                  ),
                  color: impactColor(
                    result.worst_scenario.profit_loss
                  ),
                },
                {
                  label: 'Post-Shock Portfolio Value',
                  value: formatCurrency(
                    result.worst_scenario.post_shock_value
                  ),
                  color: 'text-white',
                },
              ].map((item) => (

                <div
                  key={item.label}
                  className="bg-panel rounded-lg p-4"
                >

                  <p className="text-xs text-muted">
                    {item.label}
                  </p>

                  <p className={`text-xl font-semibold mt-2 ${item.color}`}>
                    {item.value}
                  </p>

                </div>

              ))}

            </div>

          </section>


          <section className="bg-surface border border-border rounded-xl p-6">

            <h2 className="text-lg font-semibold text-white">
              Scenario Impact Comparison
            </h2>

            <p className="text-sm text-muted mt-2">
              Percentage change in portfolio market value.
            </p>

            <div
              className="mt-6"
              style={{
                height: Math.max(260, chartData.length * 52),
              }}
            >

              <ResponsiveContainer width="100%" height="100%">

                <BarChart
                  data={chartData}
                  layout="vertical"
                  margin={{
                    top: 10,
                    right: 20,
                    left: 10,
                    bottom: 10,
                  }}
                >

                  <CartesianGrid
                    stroke="#253247"
                    strokeDasharray="3 3"
                    horizontal={false}
                  />

                  <XAxis
                    type="number"
                    stroke="#94a3b8"
                    tickFormatter={(value) => `${value}%`}
                  />

                  <YAxis
                    type="category"
                    dataKey="name"
                    width={150}
                    stroke="#94a3b8"
                    tick={{ fontSize: 11 }}
                  />

                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      border: '1px solid #253247',
                      borderRadius: 8,
                      color: '#ffffff',
                    }}
                    formatter={(value) => [
                      formatPercent(Number(value)),
                      'Portfolio Impact',
                    ]}
                  />

                  <ReferenceLine
                    x={0}
                    stroke="#94a3b8"
                  />

                  <Bar
                    dataKey="impact"
                    name="Portfolio Impact"
                    barSize={24}
                  >

                    {chartData.map((entry) => (

                      <Cell
                        key={entry.name}
                        fill={
                          entry.impact < 0
                            ? '#EF4444'
                            : '#10B981'
                        }
                      />

                    ))}

                  </Bar>

                </BarChart>

              </ResponsiveContainer>

            </div>

          </section>


          <section className="bg-surface border border-border rounded-xl p-6">

            <h2 className="text-lg font-semibold text-white">
              Stress Scenario Results
            </h2>

            <div className="overflow-x-auto mt-5">

              <table className="w-full text-sm">

                <thead>
                  <tr className="border-b border-border text-muted">
                    <th className="text-left py-3">Scenario</th>
                    <th className="text-right py-3">Impact</th>
                    <th className="text-right py-3">Profit / Loss</th>
                    <th className="text-right py-3">Post-Shock Value</th>
                  </tr>
                </thead>

                <tbody>

                  {result.scenarios.map((scenario) => (

                    <tr
                      key={scenario.id}
                      className="border-b border-border hover:bg-panel"
                    >

                      <td className="py-4">

                        <button
                          onClick={() =>
                            setSelectedScenario(scenario.id)
                          }
                          className="text-left text-cyan-400
                            hover:text-cyan-300"
                        >
                          {scenario.name}
                        </button>

                      </td>

                      <td className={`text-right py-4 ${impactColor(scenario.portfolio_impact_pct)}`}>
                        {formatPercent(scenario.portfolio_impact_pct)}
                      </td>

                      <td className={`text-right py-4 ${impactColor(scenario.profit_loss)}`}>
                        {formatCurrency(scenario.profit_loss)}
                      </td>

                      <td className="text-right py-4 text-white">
                        {formatCurrency(scenario.post_shock_value)}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          </section>


          <section className="bg-surface border border-border rounded-xl p-6">

            <div className="flex flex-wrap items-center justify-between gap-4">

              <div>

                <h2 className="text-lg font-semibold text-white">
                  Asset Contribution Analysis
                </h2>

                <p className="text-sm text-muted mt-2">
                  Identify the assets driving scenario gains or losses.
                </p>

              </div>

              <select
                aria-label="Select stress scenario"
                value={selectedScenario}
                onChange={(event) =>
                  setSelectedScenario(event.target.value)
                }
                className="bg-panel border border-border
                  rounded-lg px-4 py-3 text-sm text-white"
              >

                {result.scenarios.map((scenario) => (

                  <option
                    key={scenario.id}
                    value={scenario.id}
                  >
                    {scenario.name}
                  </option>

                ))}

              </select>

            </div>

            {selected && (

              <>

                <p className="text-sm text-muted mt-5">
                  {selected.description}
                </p>

                <div className="overflow-x-auto mt-5">

                  <table className="w-full text-sm">

                    <thead>

                      <tr className="border-b border-border text-muted">

                        <th className="text-left py-3">Asset</th>
                        <th className="text-right py-3">Weight</th>
                        <th className="text-right py-3">Shock</th>
                        <th className="text-right py-3">Contribution (pp)</th>
                        <th className="text-right py-3">Profit / Loss</th>
                        <th className="text-right py-3">Post-Shock Value</th>

                      </tr>

                    </thead>

                    <tbody>

                      {[...selected.asset_contributions]
                        .sort(
                          (a, b) =>
                            a.profit_loss - b.profit_loss
                        )
                        .map((asset) => (

                          <tr
                            key={asset.ticker}
                            className="border-b border-border"
                          >

                            <td className="py-4 font-medium text-white">
                              {asset.ticker}
                            </td>

                            <td className="text-right text-muted">
                              {(asset.weight * 100).toFixed(2)}%
                            </td>

                            <td className={`text-right ${impactColor(asset.shock_pct)}`}>
                              {formatPercent(asset.shock_pct)}
                            </td>

                            <td className={`text-right ${impactColor(asset.contribution_pct)}`}>
                              {asset.contribution_pct.toFixed(2)}
                            </td>

                            <td className={`text-right ${impactColor(asset.profit_loss)}`}>
                              {formatCurrency(asset.profit_loss)}
                            </td>

                            <td className="text-right text-white">
                              {formatCurrency(asset.post_shock_value)}
                            </td>

                          </tr>

                        ))}

                    </tbody>

                    <tfoot>

                      <tr className="font-semibold text-white">

                        <td className="py-4">Total</td>
                        <td className="text-right">100%</td>
                        <td className="text-right">—</td>

                        <td className="text-right">
                          {selected.portfolio_impact_pct.toFixed(2)}
                        </td>

                        <td className={`text-right ${impactColor(selected.profit_loss)}`}>
                          {formatCurrency(selected.profit_loss)}
                        </td>

                        <td className="text-right">
                          {formatCurrency(selected.post_shock_value)}
                        </td>

                      </tr>

                    </tfoot>

                  </table>

                </div>

              </>

            )}

          </section>


          <section className="bg-surface border border-border rounded-xl p-6">

            <div className="flex items-center gap-2">

              <Info
                size={20}
                className="text-cyan-400"
              />

              <h2 className="text-lg font-semibold text-white">
                Stress Testing Methodology
              </h2>

            </div>

            <p className="text-sm text-muted mt-4 leading-relaxed">
              {result.methodology}
            </p>

            <div className="bg-panel rounded-lg p-4 mt-4">

              <p className="text-xs text-muted leading-relaxed">
                Stress scenarios are hypothetical research
                assumptions, not forecasts or reconstructed
                historical events. Results do not represent
                the maximum possible portfolio loss.
                Running a stress test does not modify
                your saved portfolio.
              </p>

            </div>

          </section>

        </>

      )}

    </div>

  );
}
