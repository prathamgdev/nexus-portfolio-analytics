

# All shocks are hypothetical assumptions.
# They are not reconstructed historical returns.

STRESS_SCENARIOS = {

    "financial_crisis": {
        "name": "Global Financial Crisis",
        "description": (
            "Severe equity market contraction "
            "with defensive asset resilience."
        ),
        "shocks": {
            "AAPL": -0.40,
            "MSFT": -0.35,
            "SPY": -0.35,
            "BND": 0.05,
            "GLD": 0.10
        }
    },

    "technology_crash": {
        "name": "Technology Sector Crash",
        "description": (
            "Sharp decline in technology stocks "
            "and broader equity markets."
        ),
        "shocks": {
            "AAPL": -0.45,
            "MSFT": -0.40,
            "SPY": -0.20,
            "BND": 0.03,
            "GLD": 0.05
        }
    },

    "pandemic_shock": {
        "name": "Pandemic Market Shock",
        "description": (
            "Sudden economic disruption and "
            "widespread equity market sell-off."
        ),
        "shocks": {
            "AAPL": -0.30,
            "MSFT": -0.25,
            "SPY": -0.30,
            "BND": -0.03,
            "GLD": -0.05
        }
    },

    "interest_rate_shock": {
        "name": "Interest Rate Shock",
        "description": (
            "Rising interest rates pressure "
            "equity and bond valuations."
        ),
        "shocks": {
            "AAPL": -0.20,
            "MSFT": -0.18,
            "SPY": -0.15,
            "BND": -0.12,
            "GLD": -0.08
        }
    },

    "inflation_shock": {
        "name": "Inflation Shock",
        "description": (
            "Persistent inflation pressures "
            "stocks and fixed-income assets."
        ),
        "shocks": {
            "AAPL": -0.15,
            "MSFT": -0.12,
            "SPY": -0.10,
            "BND": -0.10,
            "GLD": 0.15
        }
    },

    "market_recovery": {
        "name": "Market Recovery",
        "description": (
            "Strong equity recovery with "
            "moderate defensive asset performance."
        ),
        "shocks": {
            "AAPL": 0.30,
            "MSFT": 0.25,
            "SPY": 0.20,
            "BND": 0.04,
            "GLD": -0.05
        }
    }
}
