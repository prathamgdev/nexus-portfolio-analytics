
from pydantic import BaseModel, Field, model_validator
from typing import Literal
import math


class Holding(BaseModel):

    ticker: str = Field(min_length=1, max_length=15)

    market_value: float = Field(ge=0)

    cost_basis: float = Field(ge=0)

    holding_days: int = Field(ge=0)


class PortfolioRequest(BaseModel):

    weights: dict[str, float]

    risk_free_rate: float = Field(
        default=0.04, ge=0, le=1
    )

    @model_validator(mode="after")
    def validate_weights(self):

        if not self.weights:
            raise ValueError("Weights cannot be empty")

        if any(
            not math.isfinite(w) or w < 0
            for w in self.weights.values()
        ):
            raise ValueError("Invalid portfolio weights")

        if not math.isclose(
            sum(self.weights.values()),
            1.0,
            abs_tol=1e-6
        ):
            raise ValueError("Weights must sum to one")

        return self


class OptimizationRequest(BaseModel):

    strategy: Literal[
        "equal_weight",
        "minimum_variance",
        "maximum_sharpe",
        "maximum_return"
    ] = "maximum_sharpe"

    risk_free_rate: float = Field(
        default=0.04, ge=0, le=1
    )


class TransitionRequest(BaseModel):

    holdings: list[Holding] = Field(min_length=1)

    years: int = Field(default=5, ge=1, le=30)

    risk_aversion: float = Field(
        default=3.0, ge=0, le=20
    )

    max_turnover: float = Field(
        default=0.30, ge=0, le=1
    )

    short_term_tax_rate: float = Field(
        default=0.30, ge=0, le=1
    )

    long_term_tax_rate: float = Field(
        default=0.15, ge=0, le=1
    )

    transaction_fee_rate: float = Field(
        default=0.001, ge=0, le=0.1
    )

    exit_charge_rate: float = Field(
        default=0.005, ge=0, le=0.5
    )


class SimulationRequest(PortfolioRequest):

    initial_value: float = Field(
        default=100000, gt=0
    )

    goal: float = Field(
        default=250000, gt=0
    )

    years: int = Field(
        default=10, ge=1, le=30
    )

    simulations: int = Field(
        default=10000, ge=100, le=10000
    )

    transition_cost: float = Field(
        default=0, ge=0
    )



class StressTestRequest(PortfolioRequest):

    portfolio_value: float = Field(
        default=100000.0,
        gt=0,
        allow_inf_nan=False
    )

    include_presets: bool = True

    custom_shocks: dict[str, float] | None = None

    @model_validator(mode="after")
    def validate_stress_test(self):

        if (
            not self.include_presets
            and self.custom_shocks is None
        ):
            raise ValueError(
                "At least one stress scenario is required"
            )

        if self.custom_shocks is not None:

            if set(self.custom_shocks) != set(self.weights):
                raise ValueError(
                    "Custom shocks must match portfolio assets"
                )

            for shock in self.custom_shocks.values():

                if not math.isfinite(shock):
                    raise ValueError(
                        "Market shocks must be finite"
                    )

                if shock < -1 or shock > 10:
                    raise ValueError(
                        "Market shocks must be between "
                        "-100% and +1000%"
                    )

        return self
