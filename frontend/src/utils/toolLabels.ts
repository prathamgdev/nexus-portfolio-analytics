const TOOL_LABELS: Record<string, string> = {
  get_market_data: "Market Data Analysis",
  portfolio_optimization: "Portfolio Optimization",
  portfolio_risk_analysis: "Portfolio Risk Analysis",
  portfolio_transition: "Tax-Aware Transition",
  monte_carlo_simulation: "Monte Carlo Simulation",
  historical_backtest: "Historical Backtesting",
  portfolio_stress_test: "Portfolio Stress Testing",
  search_financial_documents: "Financial Document Search",
};

export function getToolLabel(toolName: string): string {
  return (
    TOOL_LABELS[toolName] ??
    toolName.replace(/_/g, " ")
  );
}
