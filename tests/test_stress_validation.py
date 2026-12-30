
import numpy as np
import pytest

from fastapi.testclient import TestClient

from src.simulation import StressTestingEngine
from src.stress_scenarios import STRESS_SCENARIOS
from backend.app import app


ASSETS = ["AAPL", "MSFT", "SPY", "BND", "GLD"]

WEIGHTS = np.array([
    0.25, 0.25, 0.25, 0.15, 0.10
])

PORTFOLIO_VALUE = 100000.0


@pytest.fixture
def engine():
    return StressTestingEngine(ASSETS)


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def payload():
    return {
        "weights": dict(zip(ASSETS, WEIGHTS.tolist())),
        "risk_free_rate": 0.04,
        "portfolio_value": PORTFOLIO_VALUE,
        "include_presets": True,
        "custom_shocks": None
    }



@pytest.mark.parametrize(
    "shock",
    [-1.0, -0.50, -0.10, 0.0, 0.10, 0.50, 1.0]
)
def test_uniform_shocks(engine, shock):

    result = engine.evaluate_shock(
        WEIGHTS,
        dict.fromkeys(ASSETS, shock),
        PORTFOLIO_VALUE
    )

    assert result["Portfolio Impact (%)"] == pytest.approx(
        shock * 100
    )

    assert result["Profit/Loss ($)"] == pytest.approx(
        PORTFOLIO_VALUE * shock
    )

    assert result["Post-Shock Value ($)"] == pytest.approx(
        PORTFOLIO_VALUE * (1 + shock)
    )


@pytest.mark.parametrize(
    "scenario_id",
    list(STRESS_SCENARIOS.keys())
)
def test_predefined_scenario(engine, scenario_id):

    shocks = STRESS_SCENARIOS[scenario_id]["shocks"]

    expected = sum(
        weight * shocks[asset]
        for asset, weight in zip(ASSETS, WEIGHTS)
    )

    result = engine.evaluate_shock(
        WEIGHTS,
        shocks,
        PORTFOLIO_VALUE
    )

    assert result["Portfolio Impact (%)"] == pytest.approx(
        expected * 100
    )

    assert result["Profit/Loss ($)"] == pytest.approx(
        expected * PORTFOLIO_VALUE
    )


def test_single_asset_shock(engine):

    shocks = dict.fromkeys(ASSETS, 0.0)

    shocks["AAPL"] = -0.40

    result = engine.evaluate_shock(
        WEIGHTS,
        shocks,
        PORTFOLIO_VALUE
    )

    assert result["Portfolio Impact (%)"] == pytest.approx(-10)

    assert result["Profit/Loss ($)"] == pytest.approx(-10000)

    assert result["Post-Shock Value ($)"] == pytest.approx(90000)


def test_multiple_scenarios(engine):

    scenarios = {
        name: scenario["shocks"]
        for name, scenario in STRESS_SCENARIOS.items()
    }

    result = engine.run_stress_tests(
        WEIGHTS,
        scenarios,
        PORTFOLIO_VALUE
    )

    assert len(result) == 6

    assert set(result.index) == set(scenarios)



@pytest.mark.parametrize(
    "value",
    [0, -100000, np.nan, np.inf, -np.inf]
)
def test_invalid_portfolio_value(engine, value):

    with pytest.raises(ValueError):

        engine.evaluate_shock(
            WEIGHTS,
            dict.fromkeys(ASSETS, -0.10),
            value
        )


@pytest.mark.parametrize(
    "shock",
    [-1.01, np.nan, np.inf, -np.inf]
)
def test_invalid_shocks(engine, shock):

    shocks = dict.fromkeys(ASSETS, 0.0)

    shocks["AAPL"] = shock

    with pytest.raises(ValueError):

        engine.evaluate_shock(
            WEIGHTS,
            shocks,
            PORTFOLIO_VALUE
        )


def test_missing_asset(engine):

    shocks = dict.fromkeys(ASSETS, -0.10)

    del shocks["AAPL"]

    with pytest.raises(ValueError):

        engine.evaluate_shock(
            WEIGHTS,
            shocks,
            PORTFOLIO_VALUE
        )


def test_extra_asset(engine):

    shocks = dict.fromkeys(ASSETS, -0.10)

    shocks["TSLA"] = -0.20

    with pytest.raises(ValueError):

        engine.evaluate_shock(
            WEIGHTS,
            shocks,
            PORTFOLIO_VALUE
        )


@pytest.mark.parametrize(
    "weights",
    [
        [0.5, 0.5],
        [0.1, 0.1, 0.1, 0.1, 0.1],
        [-0.1, 0.3, 0.3, 0.3, 0.2],
        [np.nan, 0.25, 0.25, 0.15, 0.10]
    ]
)
def test_invalid_weights(engine, weights):

    with pytest.raises(ValueError):

        engine.evaluate_shock(
            weights,
            dict.fromkeys(ASSETS, -0.10),
            PORTFOLIO_VALUE
        )



def test_presets_api(client, payload):

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 200

    data = response.json()

    assert data["scenario_count"] == 6

    assert len(data["scenarios"]) == 6

    assert data["portfolio_value"] == PORTFOLIO_VALUE


def test_custom_only_api(client, payload):

    payload["include_presets"] = False

    payload["custom_shocks"] = dict.fromkeys(
        ASSETS, -0.10
    )

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 200

    data = response.json()

    assert data["scenario_count"] == 1

    scenario = data["scenarios"][0]

    assert scenario["portfolio_impact_pct"] == pytest.approx(-10)

    assert scenario["profit_loss"] == pytest.approx(-10000)

    assert scenario["post_shock_value"] == pytest.approx(90000)


def test_combined_scenarios(client, payload):

    payload["custom_shocks"] = dict.fromkeys(
        ASSETS, -0.20
    )

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 200

    assert response.json()["scenario_count"] == 7


def test_worst_best_scenarios(client, payload):

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 200

    data = response.json()

    impacts = [
        scenario["portfolio_impact_pct"]
        for scenario in data["scenarios"]
    ]

    assert data["worst_scenario"][
        "portfolio_impact_pct"
    ] == min(impacts)

    assert data["best_scenario"][
        "portfolio_impact_pct"
    ] == max(impacts)


def test_asset_contribution_consistency(client, payload):

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 200

    for scenario in response.json()["scenarios"]:

        contributions = scenario["asset_contributions"]

        assert len(contributions) == len(ASSETS)

        assert sum(
            asset["weight"]
            for asset in contributions
        ) == pytest.approx(1)

        assert sum(
            asset["contribution_pct"]
            for asset in contributions
        ) == pytest.approx(
            scenario["portfolio_impact_pct"]
        )

        assert sum(
            asset["profit_loss"]
            for asset in contributions
        ) == pytest.approx(
            scenario["profit_loss"]
        )

        assert sum(
            asset["post_shock_value"]
            for asset in contributions
        ) == pytest.approx(
            scenario["post_shock_value"]
        )


def test_no_scenarios_selected(client, payload):

    payload["include_presets"] = False

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    "shock",
    [-1.01, 10.01]
)
def test_invalid_custom_shock_api(client, payload, shock):

    payload["custom_shocks"] = dict.fromkeys(
        ASSETS, shock
    )

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 422


def test_missing_custom_asset_api(client, payload):

    payload["custom_shocks"] = {
        "AAPL": -0.10
    }

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 422


def test_unknown_preset_asset(client, payload):

    payload["weights"] = {"UNKNOWN": 1.0}

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 400


def test_invalid_portfolio_value_api(client, payload):

    payload["portfolio_value"] = -100000

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 422


def test_invalid_weights_api(client, payload):

    payload["weights"] = {"AAPL": 0.5}

    response = client.post(
        "/api/stress-test",
        json=payload
    )

    assert response.status_code == 422
