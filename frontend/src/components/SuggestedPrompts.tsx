
import {
  Shield,
  ChartPie,
  ArrowLeftRight,
  TrendingUp,
  History,
  Database,
  ArrowUpRight,
} from "lucide-react";

interface SuggestedPromptsProps {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
}

const prompts = [
  {
    title: "Portfolio Risk Analysis",
    description: "Understand volatility and downside risk.",
    icon: Shield,
    prompt:
      "Analyze my active portfolio using the portfolio risk analysis tool. Explain annualized return, volatility, Sharpe ratio, Sortino ratio, maximum drawdown, VaR and CVaR.",
  },
  {
    title: "Portfolio Optimization",
    description: "Explore risk-adjusted asset allocations.",
    icon: ChartPie,
    prompt:
      "Use the portfolio optimization tool to calculate the maximum Sharpe ratio portfolio. Show the allocation, expected return, volatility and Sharpe ratio.",
  },
  {
    title: "Transition Strategy",
    description: "Evaluate taxes, fees and transition costs.",
    icon: ArrowLeftRight,
    prompt:
      "Use the portfolio transition tool to compare retaining my active portfolio, a partial transition and a full transition over 5 years. Explain taxes, fees, turnover and projected wealth. Ask for any missing assumptions.",
  },
  {
    title: "Future Wealth Simulation",
    description: "Explore probabilistic investment outcomes.",
    icon: TrendingUp,
    prompt:
      "Use Monte Carlo simulation to estimate my portfolio's wealth after 10 years, with 10000 simulations and a target of 2.5 times its current value. Explain the median outcome, downside risk and probability of reaching the goal.",
  },
  {
    title: "Historical Backtesting",
    description: "Evaluate historical portfolio performance.",
    icon: History,
    prompt:
      "Run a historical backtest of my active portfolio. Explain cumulative return, annualized return, volatility, Sharpe ratio, maximum drawdown and transaction costs.",
  },
  {
    title: "Market Data Intelligence",
    description: "Explore the available asset universe.",
    icon: Database,
    prompt:
      "Use the market data tool to explain the available assets and historical market data in Nexus.",
  },
];



export default function SuggestedPrompts({
  onSelect,
  disabled = false,
}: SuggestedPromptsProps) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {prompts.map((item) => {
        const Icon = item.icon;

        return (
          <button
            key={item.title}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(item.prompt)}
            className="group rounded-xl border border-border
            bg-panel p-4 text-left transition-all
            hover:border-cyan-500/40 hover:bg-cyan-500/5
            disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="rounded-lg bg-cyan-500/10 p-2.5 text-cyan-400">
                <Icon size={20} />
              </div>

              <ArrowUpRight
                size={16}
                className="text-muted transition-colors group-hover:text-cyan-400"
              />
            </div>

            <h3 className="text-sm font-semibold text-white">
              {item.title}
            </h3>

            <p className="mt-1.5 text-xs leading-5 text-muted">
              {item.description}
            </p>
          </button>
        );
      })}
    </div>
  );
}


