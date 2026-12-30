
import pandas as pd

from src.break_even import BreakEvenAnalytics


engine = BreakEvenAnalytics()



initial_value = 100000

retain_strategy = {
    "Transition (%)": 0,
    "Expected Return (%)": 8.0,
    "Transition Cost": 0
}

optimal_strategy = {
    "Transition (%)": 50,
    "Expected Return (%)": 10.0,
    "Transition Cost": 2500
}

full_strategy = {
    "Transition (%)": 100,
    "Expected Return (%)": 12.0,
    "Transition Cost": 5000
}



result = engine.compare_strategies(

    initial_value=initial_value,

    retain_strategy=retain_strategy,

    optimal_strategy=optimal_strategy,

    full_strategy=full_strategy,

    years=5
)


print("\n" + "=" * 60)
print("QUANTSHIFT - TRANSITION BREAK-EVEN ANALYSIS")
print("=" * 60)


for name in ["optimal", "full"]:

    analysis = result[name]

    print(f"\n{name.upper()} TRANSITION")
    print("-" * 60)

    for key, value in analysis.items():

        if isinstance(value, bool):
            print(f"{key:30s}: {value}")

        elif isinstance(value, (int, float)):
            print(f"{key:30s}: {value:,.4f}")

        else:
            print(f"{key:30s}: {value}")



projection = pd.DataFrame(
    result["wealth_projection"]
)

print("\nANNUAL WEALTH PROJECTIONS")
print("=" * 60)

annual = projection[
    projection["month"] % 12 == 0
]

print(
    annual.to_string(
        index=False,
        float_format=lambda x: f"{x:,.2f}"
    )
)



assert len(projection) == 61

assert projection.iloc[0]["retain_wealth"] == 100000

assert projection.iloc[0]["optimal_wealth"] == 97500

assert projection.iloc[0]["full_wealth"] == 95000

assert abs(
    projection.iloc[-1]["optimal_wealth"]
    - result["optimal"]["proposed_terminal_wealth"]
) < 0.01

assert abs(
    projection.iloc[-1]["full_wealth"]
    - result["full"]["proposed_terminal_wealth"]
) < 0.01



unachievable = engine.analyze(
    initial_value=100000,
    transition_cost=5000,
    current_return=0.10,
    proposed_return=0.08,
    years=5
)

assert unachievable["status"] == "unachievable"

assert unachievable["break_even_years"] is None



projection.to_csv(
    "data/break_even_projection.csv",
    index=False
)

print("\nAll consistency checks PASSED.")

print(
    "Results exported to "
    "data/break_even_projection.csv"
)
