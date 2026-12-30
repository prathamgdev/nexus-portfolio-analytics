
import json
import math

import pytest

from src.break_even import BreakEvenAnalytics



@pytest.fixture
def engine():
    return BreakEvenAnalytics()


@pytest.fixture
def strategies():

    retain = {
        "Transition (%)": 0,
        "Expected Return (%)": 8.0,
        "Transition Cost": 0.0
    }

    optimal = {
        "Transition (%)": 50,
        "Expected Return (%)": 10.0,
        "Transition Cost": 2500.0
    }

    full = {
        "Transition (%)": 100,
        "Expected Return (%)": 12.0,
        "Transition Cost": 5000.0
    }

    return retain, optimal, full



class TestBreakEvenAccuracy:

    def test_basic_break_even(self, engine):

        result = engine.analyze(
            initial_value=100000,
            transition_cost=5000,
            current_return=0.08,
            proposed_return=0.12,
            years=5
        )

        expected = (
            math.log(100000 / 95000)
            / math.log(1.12 / 1.08)
        )

        assert result["break_even_years"] == pytest.approx(
            expected
        )

    def test_break_even_months(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        assert result["break_even_months"] == pytest.approx(
            result["break_even_years"] * 12
        )

    def test_wealth_equal_at_break_even(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        t = result["break_even_years"]

        retain = 100000 * (1.08 ** t)

        proposed = 95000 * (1.12 ** t)

        assert retain == pytest.approx(
            proposed, rel=1e-10
        )

    def test_net_portfolio_value(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        assert result["net_portfolio_value"] == pytest.approx(
            95000
        )

    def test_transition_cost_percentage(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        assert result["transition_cost_pct"] == pytest.approx(
            5.0
        )

    def test_return_spread(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        assert result["return_spread_pct"] == pytest.approx(
            4.0
        )



class TestBreakEvenStatus:

    def test_immediate_break_even(self, engine):

        result = engine.analyze(
            100000, 0, 0.08, 0.12, 5
        )

        assert result["status"] == "immediate"
        assert result["break_even_years"] == 0
        assert result["within_horizon"] is True

    def test_identical_portfolios_without_cost(self, engine):

        result = engine.analyze(
            100000, 0, 0.08, 0.08, 5
        )

        assert result["status"] == "immediate"
        assert result["wealth_advantage"] == pytest.approx(0)

    def test_within_horizon(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        assert result["status"] == "within_horizon"
        assert result["within_horizon"] is True

    def test_beyond_horizon(self, engine):

        result = engine.analyze(
            100000, 20000, 0.08, 0.09, 1
        )

        assert result["status"] == "beyond_horizon"
        assert result["within_horizon"] is False

    def test_equal_returns_with_cost(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.08, 5
        )

        assert result["status"] == "unachievable"
        assert result["break_even_years"] is None
        assert result["break_even_months"] is None

    def test_lower_proposed_return(self, engine):

        result = engine.analyze(
            100000, 5000, 0.12, 0.08, 5
        )

        assert result["status"] == "unachievable"
        assert result["within_horizon"] is False

    def test_lower_return_without_cost(self, engine):

        result = engine.analyze(
            100000, 0, 0.12, 0.08, 5
        )

        assert result["status"] == "unachievable"
        assert result["wealth_advantage"] < 0

    def test_exact_horizon_break_even(self, engine):

        initial = 100000
        cost = 5000
        current = 0.08
        years = 5

        required = engine.calculate_required_return(
            initial, cost, current, years
        )

        result = engine.analyze(
            initial, cost, current, required, years
        )

        assert result["break_even_years"] == pytest.approx(
            years
        )

        assert result["within_horizon"] is True



class TestRequiredReturn:

    def test_required_return_formula(self, engine):

        result = engine.calculate_required_return(
            100000, 5000, 0.08, 5
        )

        expected = (
            1.08 * (100000 / 95000) ** (1 / 5)
        ) - 1

        assert result == pytest.approx(expected)

    def test_required_return_without_cost(self, engine):

        result = engine.calculate_required_return(
            100000, 0, 0.08, 5
        )

        assert result == pytest.approx(0.08)

    def test_higher_cost_requires_higher_return(self, engine):

        low = engine.calculate_required_return(
            100000, 1000, 0.08, 5
        )

        high = engine.calculate_required_return(
            100000, 10000, 0.08, 5
        )

        assert high > low

    def test_longer_horizon_reduces_required_return(
        self, engine
    ):

        short = engine.calculate_required_return(
            100000, 5000, 0.08, 2
        )

        long = engine.calculate_required_return(
            100000, 5000, 0.08, 10
        )

        assert long < short

    def test_return_margin(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        expected = (
            result["proposed_return_pct"]
            - result["required_return_pct"]
        )

        assert result["return_margin_pct"] == pytest.approx(
            expected
        )

    def test_required_return_matches_terminal_wealth(
        self, engine
    ):

        required = engine.calculate_required_return(
            100000, 5000, 0.08, 5
        )

        retain = 100000 * (1.08 ** 5)

        proposed = 95000 * ((1 + required) ** 5)

        assert proposed == pytest.approx(retain)



class TestTerminalWealth:

    def test_retain_terminal_wealth(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        expected = 100000 * (1.08 ** 5)

        assert result["retain_terminal_wealth"] == pytest.approx(
            expected
        )

    def test_proposed_terminal_wealth(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        expected = 95000 * (1.12 ** 5)

        assert result["proposed_terminal_wealth"] == pytest.approx(
            expected
        )

    def test_wealth_advantage(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        expected = (
            result["proposed_terminal_wealth"]
            - result["retain_terminal_wealth"]
        )

        assert result["wealth_advantage"] == pytest.approx(
            expected
        )

    def test_wealth_advantage_percentage(self, engine):

        result = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        expected = (
            result["wealth_advantage"]
            / result["retain_terminal_wealth"]
        ) * 100

        assert result["wealth_advantage_pct"] == pytest.approx(
            expected
        )

    def test_negative_wealth_advantage(self, engine):

        result = engine.analyze(
            100000, 5000, 0.12, 0.08, 5
        )

        assert result["wealth_advantage"] < 0

    def test_negative_market_returns(self, engine):

        result = engine.analyze(
            100000, 5000, -0.10, -0.05, 5
        )

        assert result["break_even_years"] is not None

        assert result["retain_terminal_wealth"] == pytest.approx(
            100000 * (0.90 ** 5)
        )

        assert result["proposed_terminal_wealth"] == pytest.approx(
            95000 * (0.95 ** 5)
        )



class TestEconomicConsistency:

    def test_higher_cost_delays_break_even(self, engine):

        low = engine.analyze(
            100000, 1000, 0.08, 0.12, 5
        )

        high = engine.analyze(
            100000, 10000, 0.08, 0.12, 5
        )

        assert (
            high["break_even_years"]
            > low["break_even_years"]
        )

    def test_higher_return_accelerates_break_even(
        self, engine
    ):

        low = engine.analyze(
            100000, 5000, 0.08, 0.10, 5
        )

        high = engine.analyze(
            100000, 5000, 0.08, 0.15, 5
        )

        assert (
            high["break_even_years"]
            < low["break_even_years"]
        )

    def test_scale_invariance(self, engine):

        small = engine.analyze(
            100000, 5000, 0.08, 0.12, 5
        )

        large = engine.analyze(
            1000000, 50000, 0.08, 0.12, 5
        )

        assert large["break_even_years"] == pytest.approx(
            small["break_even_years"]
        )

    def test_horizon_does_not_change_break_even(
        self, engine
    ):

        short = engine.analyze(
            100000, 5000, 0.08, 0.12, 1
        )

        long = engine.analyze(
            100000, 5000, 0.08, 0.12, 20
        )

        assert short["break_even_years"] == pytest.approx(
            long["break_even_years"]
        )



class TestWealthProjection:

    @pytest.fixture
    def projection(self, engine):

        return engine.generate_wealth_projection(
            initial_value=100000,
            current_return=0.08,
            optimal_cost=2500,
            optimal_return=0.10,
            full_cost=5000,
            full_return=0.12,
            years=5
        )

    def test_monthly_observation_count(self, projection):

        assert len(projection) == 61

    def test_initial_wealth(self, projection):

        first = projection[0]

        assert first["month"] == 0
        assert first["year"] == 0

        assert first["retain_wealth"] == pytest.approx(
            100000
        )

        assert first["optimal_wealth"] == pytest.approx(
            97500
        )

        assert first["full_wealth"] == pytest.approx(
            95000
        )

    def test_terminal_year(self, projection):

        assert projection[-1]["month"] == 60
        assert projection[-1]["year"] == pytest.approx(5)

    def test_terminal_wealth(self, projection):

        last = projection[-1]

        assert last["retain_wealth"] == pytest.approx(
            100000 * 1.08 ** 5
        )

        assert last["optimal_wealth"] == pytest.approx(
            97500 * 1.10 ** 5
        )

        assert last["full_wealth"] == pytest.approx(
            95000 * 1.12 ** 5
        )

    def test_monthly_spacing(self, projection):

        for i, point in enumerate(projection):

            assert point["month"] == i

            assert point["year"] == pytest.approx(
                i / 12
            )

    def test_advantage_consistency(self, projection):

        for point in projection:

            assert point["optimal_advantage"] == pytest.approx(
                point["optimal_wealth"]
                - point["retain_wealth"]
            )

            assert point["full_advantage"] == pytest.approx(
                point["full_wealth"]
                - point["retain_wealth"]
            )

    def test_initial_advantage_equals_negative_cost(
        self, projection
    ):

        first = projection[0]

        assert first["optimal_advantage"] == pytest.approx(
            -2500
        )

        assert first["full_advantage"] == pytest.approx(
            -5000
        )

    def test_positive_returns_increase_wealth(
        self, projection
    ):

        for previous, current in zip(
            projection, projection[1:]
        ):

            assert (
                current["retain_wealth"]
                > previous["retain_wealth"]
            )

            assert (
                current["optimal_wealth"]
                > previous["optimal_wealth"]
            )

            assert (
                current["full_wealth"]
                > previous["full_wealth"]
            )



class TestStrategyComparison:

    @pytest.fixture
    def comparison(self, engine, strategies):

        retain, optimal, full = strategies

        return engine.compare_strategies(
            initial_value=100000,
            retain_strategy=retain,
            optimal_strategy=optimal,
            full_strategy=full,
            years=5
        )

    def test_response_structure(self, comparison):

        required = {
            "initial_value",
            "investment_horizon",
            "retain_return_pct",
            "optimal_transition_pct",
            "optimal",
            "full",
            "wealth_projection",
            "methodology"
        }

        assert required.issubset(comparison.keys())

    def test_optimal_transition_percentage(self, comparison):

        assert comparison["optimal_transition_pct"] == 50

    def test_retain_return(self, comparison):

        assert comparison["retain_return_pct"] == pytest.approx(
            8.0
        )

    def test_optimal_and_full_costs(self, comparison):

        assert comparison["optimal"]["transition_cost"] == 2500

        assert comparison["full"]["transition_cost"] == 5000

    def test_projection_matches_summary(self, comparison):

        last = comparison["wealth_projection"][-1]

        assert last["optimal_wealth"] == pytest.approx(
            comparison["optimal"]["proposed_terminal_wealth"]
        )

        assert last["full_wealth"] == pytest.approx(
            comparison["full"]["proposed_terminal_wealth"]
        )

    def test_json_serialization(self, comparison):

        serialized = json.dumps(
            comparison,
            allow_nan=False
        )

        decoded = json.loads(serialized)

        assert decoded["investment_horizon"] == 5

    def test_unachievable_result_is_json_safe(self, engine):

        result = engine.analyze(
            100000, 5000, 0.12, 0.08, 5
        )

        serialized = json.dumps(
            result,
            allow_nan=False
        )

        decoded = json.loads(serialized)

        assert decoded["break_even_years"] is None

        assert decoded["status"] == "unachievable"



class TestInvalidInputs:

    @pytest.mark.parametrize(
        "initial_value",
        [0, -100000, float("nan"), float("inf")]
    )
    def test_invalid_initial_value(
        self, engine, initial_value
    ):

        with pytest.raises(ValueError):

            engine.analyze(
                initial_value, 5000, 0.08, 0.12, 5
            )

    @pytest.mark.parametrize(
        "transition_cost",
        [-100, 100000, 120000, float("nan"), float("inf")]
    )
    def test_invalid_transition_cost(
        self, engine, transition_cost
    ):

        with pytest.raises(ValueError):

            engine.analyze(
                100000, transition_cost, 0.08, 0.12, 5
            )

    @pytest.mark.parametrize(
        "current_return",
        [-1.0, -1.5, float("nan"), float("inf")]
    )
    def test_invalid_current_return(
        self, engine, current_return
    ):

        with pytest.raises(ValueError):

            engine.analyze(
                100000, 5000, current_return, 0.12, 5
            )

    @pytest.mark.parametrize(
        "proposed_return",
        [-1.0, -1.5, float("nan"), float("inf")]
    )
    def test_invalid_proposed_return(
        self, engine, proposed_return
    ):

        with pytest.raises(ValueError):

            engine.analyze(
                100000, 5000, 0.08, proposed_return, 5
            )

    @pytest.mark.parametrize(
        "years",
        [0, -1, 31, 2.5]
    )
    def test_invalid_investment_horizon(
        self, engine, years
    ):

        with pytest.raises(ValueError):

            engine.analyze(
                100000, 5000, 0.08, 0.12, years
            )
