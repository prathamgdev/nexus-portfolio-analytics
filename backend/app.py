from src.break_even import BreakEvenAnalytics
from pathlib import Path
import math

import numpy as np
import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.schemas import (
    PortfolioRequest,
    OptimizationRequest,
    TransitionRequest,
    SimulationRequest,
    StressTestRequest
)

from src.analytics import PortfolioAnalytics
from src.optimization import PortfolioOptimizer
from src.transition import TransitionEngine
from src.partial_transition import PartialTransitionOptimizer

from src.simulation import (
    MonteCarloEngine,
    StressTestingEngine
)

from src.stress_scenarios import STRESS_SCENARIOS
from src.backtesting import BacktestingEngine
from src.benchmark import BenchmarkAnalytics



app = FastAPI(
    title="Nexus API",
    description=(
        "Tax-aware portfolio optimization and "
        "investment transition analytics"
    ),
    version="1.0.0"
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8501",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8501"
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"]
)


BASE_DIR = Path(__file__).resolve().parent.parent

DATA_PATH = BASE_DIR / "data" / "daily_returns.csv"



def load_returns():

    if not DATA_PATH.exists():

        raise HTTPException(
            status_code=503,
            detail="Market data unavailable. Run main.py first."
        )

    returns = pd.read_csv(
        DATA_PATH,
        index_col=0,
        parse_dates=True
    )

    return returns.sort_index()


def clean_json(value):

    if isinstance(value, dict):

        return {
            str(k): clean_json(v)
            for k, v in value.items()
        }

    if isinstance(value, (list, tuple)):

        return [clean_json(v) for v in value]

    if isinstance(value, np.ndarray):

        return clean_json(value.tolist())

    if isinstance(value, np.generic):

        return clean_json(value.item())

    if isinstance(value, float):

        return value if math.isfinite(value) else None

    if isinstance(value, pd.Timestamp):

        return value.isoformat()

    return value


def align_weights(returns, weights):

    unknown = set(weights) - set(returns.columns)

    if unknown:

        raise HTTPException(
            status_code=400,
            detail=f"Unknown assets: {sorted(unknown)}"
        )

    return np.array([
        weights.get(asset, 0.0)
        for asset in returns.columns
    ])



@app.get("/")
def home():

    return {
        "application": "Nexus",
        "version": "1.0.0",
        "status": "running"
    }



@app.get("/health")
def health():

    return {
        "status": "healthy",
        "market_data_available": DATA_PATH.exists()
    }



@app.get("/api/assets")
def get_assets():

    returns = load_returns()

    return {
        "assets": returns.columns.tolist(),
        "start_date": str(returns.index.min().date()),
        "end_date": str(returns.index.max().date()),
        "observations": len(returns)
    }



@app.post("/api/analytics")
def analyze_portfolio(request: PortfolioRequest):

    returns = load_returns()

    weights = align_weights(
        returns,
        request.weights
    )

    analytics = PortfolioAnalytics(
        risk_free_rate=request.risk_free_rate
    )

    report = analytics.generate_report(
        returns,
        weights
    )

    return clean_json({

        "metrics": report,

        "correlation": (
            analytics.correlation_matrix(returns).to_dict()
        ),

        "covariance": (
            analytics.covariance_matrix(returns).to_dict()
        )
    })



@app.post("/api/optimize")
def optimize_portfolio(request: OptimizationRequest):

    returns = load_returns()

    optimizer = PortfolioOptimizer(
        returns,
        risk_free_rate=request.risk_free_rate
    )

    strategies = {
        "equal_weight": optimizer.equal_weight,
        "minimum_variance": optimizer.minimum_variance,
        "maximum_sharpe": optimizer.maximum_sharpe,
        "maximum_return": optimizer.maximum_return
    }

    weights = strategies[request.strategy]()

    return clean_json({

        "strategy": request.strategy,

        "report": optimizer.generate_report(weights),

        "weights": dict(
            zip(optimizer.assets, weights)
        )
    })



@app.get("/api/efficient-frontier")
def efficient_frontier():

    returns = load_returns()

    optimizer = PortfolioOptimizer(returns)

    frontier = optimizer.efficient_frontier(
        points=50
    )

    return clean_json({

        "frontier": frontier.to_dict(
            orient="records"
        )
    })





@app.post("/api/transition")
def optimize_transition(request: TransitionRequest):

    returns = load_returns()

    holdings = pd.DataFrame([
        {
            "Ticker": h.ticker.upper(),
            "Market Value": h.market_value,
            "Cost Basis": h.cost_basis,
            "Holding Days": h.holding_days
        }
        for h in request.holdings
    ])

    engine = TransitionEngine(
        short_term_tax_rate=request.short_term_tax_rate,
        long_term_tax_rate=request.long_term_tax_rate,
        transaction_fee_rate=request.transaction_fee_rate,
        exit_charge_rate=request.exit_charge_rate
    )

    try:


        optimizer = PartialTransitionOptimizer(
            returns,
            holdings,
            transition_engine=engine
        )

        target = optimizer.optimizer.maximum_sharpe()

        best, results = optimizer.optimize(
            target_weights=target,
            years=request.years,
            risk_aversion=request.risk_aversion,
            max_turnover=request.max_turnover,
            steps=101
        )

        retain_strategy = results.iloc[0].to_dict()

        full_strategy = results.iloc[-1].to_dict()


        break_even_engine = BreakEvenAnalytics()

        break_even_analysis = (
            break_even_engine.compare_strategies(
                initial_value=optimizer.initial_value,
                retain_strategy=retain_strategy,
                optimal_strategy=best,
                full_strategy=full_strategy,
                years=request.years
            )
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error


    return clean_json({

        "optimal_strategy": best,

        "retain_strategy": retain_strategy,

        "full_transition": full_strategy,

        "all_strategies": results.to_dict(
            orient="records"
        ),

        "break_even": break_even_analysis
    })


    returns = load_returns()

    holdings = pd.DataFrame([
        {
            "Ticker": h.ticker.upper(),
            "Market Value": h.market_value,
            "Cost Basis": h.cost_basis,
            "Holding Days": h.holding_days
        }
        for h in request.holdings
    ])

    engine = TransitionEngine(

        short_term_tax_rate=request.short_term_tax_rate,

        long_term_tax_rate=request.long_term_tax_rate,

        transaction_fee_rate=request.transaction_fee_rate,

        exit_charge_rate=request.exit_charge_rate
    )

    try:

        optimizer = PartialTransitionOptimizer(
            returns,
            holdings,
            transition_engine=engine
        )

        target = optimizer.optimizer.maximum_sharpe()

        best, results = optimizer.optimize(

            target_weights=target,

            years=request.years,

            risk_aversion=request.risk_aversion,

            max_turnover=request.max_turnover,

            steps=101
        )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    return clean_json({

        "optimal_strategy": best,

        "retain_strategy": results.iloc[0].to_dict(),

        "full_transition": results.iloc[-1].to_dict(),

        "all_strategies": results.to_dict(
            orient="records"
        )
    })



@app.post("/api/backtest")
def backtest_portfolio(request: PortfolioRequest):

    returns = load_returns()

    weights = align_weights(
        returns,
        request.weights
    )

    engine = BacktestingEngine(

        initial_capital=100000,

        risk_free_rate=request.risk_free_rate
    )

    try:

        _, test = engine.split_data(
            returns,
            split_date="2024-01-01"
        )

        results, report = engine.run(

            returns=test,

            weights=weights,

            rebalance_frequency="monthly"
        )


        benchmark_comparison = None

        if "SPY" in test.columns:

            benchmark_engine = BenchmarkAnalytics(
                risk_free_rate=request.risk_free_rate
            )

            benchmark_comparison = benchmark_engine.analyze(

                portfolio_returns=results["Daily Return"],

                benchmark_returns=test["SPY"],

                initial_capital=engine.initial_capital,

                benchmark_name="SPY"
            )

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    return clean_json({

        "report": report,

        "test_start": test.index.min(),

        "test_end": test.index.max(),

        "history": results.reset_index().to_dict(
            orient="records"
        ),

        "benchmark": benchmark_comparison
    })



@app.post("/api/simulate")
def simulate_portfolio(request: SimulationRequest):

    returns = load_returns()

    weights = align_weights(
        returns,
        request.weights
    )

    engine = MonteCarloEngine(
        returns,
        seed=42
    )

    try:

        scenarios = engine.generate_market_scenarios(

            years=request.years,

            simulations=request.simulations
        )

        paths = engine.simulate_portfolio(

            scenarios=scenarios,

            weights=weights,

            initial_value=request.initial_value,

            transition_cost=request.transition_cost
        )

        report = engine.generate_report(

            wealth_paths=paths,

            initial_value=request.initial_value,

            goal=request.goal
        )

        percentiles = engine.percentile_paths(paths)

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error

    return clean_json({

        "report": report,

        "percentile_paths": percentiles.to_dict(
            orient="records"
        )
    })



@app.post("/api/stress-test")
def stress_test_portfolio(request: StressTestRequest):

    assets = list(request.weights.keys())

    weights = np.array(
        [
            request.weights[asset]
            for asset in assets
        ],
        dtype=float
    )

    # Normalize weights to eliminate minor rounding errors.

    weights = weights / weights.sum()

    portfolio_value = request.portfolio_value

    engine = StressTestingEngine(assets)

    scenarios = []


    if request.include_presets:

        for scenario_id, scenario in STRESS_SCENARIOS.items():

            missing_assets = (
                set(assets) - set(scenario["shocks"])
            )

            if missing_assets:

                raise HTTPException(
                    status_code=400,
                    detail=(
                        "Preset shocks unavailable for assets: "
                        f"{sorted(missing_assets)}"
                    )
                )

            scenarios.append({

                "id": scenario_id,

                "name": scenario["name"],

                "description": scenario["description"],

                "shocks": {
                    asset: scenario["shocks"][asset]
                    for asset in assets
                }
            })


    if request.custom_shocks is not None:

        scenarios.append({

            "id": "custom",

            "name": "Custom Market Scenario",

            "description": (
                "User-defined asset price shocks."
            ),

            "shocks": request.custom_shocks
        })


    results = []

    try:

        for scenario in scenarios:

            shocks = scenario["shocks"]

            report = engine.evaluate_shock(

                weights=weights,

                shocks=shocks,

                portfolio_value=portfolio_value
            )


            contributions = []

            for asset, weight in zip(assets, weights):

                shock = shocks[asset]

                asset_value = portfolio_value * weight

                contribution = weight * shock

                contributions.append({

                    "ticker": asset,

                    "weight": float(weight),

                    "shock_pct": shock * 100,

                    "market_value": asset_value,

                    "contribution_pct": contribution * 100,

                    "profit_loss": asset_value * shock,

                    "post_shock_value": (
                        asset_value * (1 + shock)
                    )
                })

            results.append({

                "id": scenario["id"],

                "name": scenario["name"],

                "description": scenario["description"],

                "portfolio_impact_pct": (
                    report["Portfolio Impact (%)"]
                ),

                "profit_loss": (
                    report["Profit/Loss ($)"]
                ),

                "post_shock_value": (
                    report["Post-Shock Value ($)"]
                ),

                "asset_contributions": contributions
            })

    except ValueError as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        ) from error


    if not results:

        raise HTTPException(
            status_code=400,
            detail="No stress scenarios available."
        )

    worst_scenario = min(

        results,

        key=lambda scenario: scenario["portfolio_impact_pct"]
    )

    best_scenario = max(

        results,

        key=lambda scenario: scenario["portfolio_impact_pct"]
    )


    return clean_json({

        "portfolio_value": portfolio_value,

        "scenario_count": len(results),

        "worst_scenario": worst_scenario,

        "best_scenario": best_scenario,

        "scenarios": results,

        "methodology": (
            "Hypothetical instantaneous asset price shocks. "
            "Portfolio impact is the weighted sum of asset "
            "shocks. No probability, recovery period, "
            "transaction costs or historical reconstruction "
            "is implied."
        )
    })



from backend.chat import router as chat_router

app.include_router(chat_router)

from backend.documents import router as documents_router

app.include_router(documents_router)