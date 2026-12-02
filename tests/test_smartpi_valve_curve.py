"""Tests for SmartPI static valve curve linearization."""

from __future__ import annotations

import pytest

from custom_components.vtherm_smartpi.smartpi.valve_curve import (
    VALVE_KNEE_DEMAND,
    IdentityValveCurve,
    TwoSlopeValveCurve,
    ValveCurveParams,
)


def test_identity_valve_curve_keeps_unit_values() -> None:
    """Identity curve must leave linear actuators unchanged."""
    curve = IdentityValveCurve()

    assert curve.apply(0.42) == pytest.approx(0.42)
    assert curve.invert(0.42) == pytest.approx(0.42)
    assert curve.apply(-1.0) == pytest.approx(0.0)
    assert curve.invert(2.0) == pytest.approx(1.0)


def test_two_slope_valve_curve_maps_and_inverts_breakpoints() -> None:
    """Two-slope curve must preserve the configured breakpoints."""
    params = ValveCurveParams(
        min_valve=7.0,
        knee_valve=15.0,
        max_valve=100.0,
    )
    curve = TwoSlopeValveCurve(params)

    assert curve.apply(0.0) == pytest.approx(0.0)
    assert curve.apply(0.9) == pytest.approx(0.15)
    assert curve.apply(1.0) == pytest.approx(1.0)
    assert curve.invert(0.15) == pytest.approx(0.9)
    assert curve.invert(1.0) == pytest.approx(1.0)


def test_two_slope_valve_curve_uses_the_fixed_demand_breakpoint() -> None:
    """The slope changes at a demand of 90 %, whatever the valve openings."""
    assert VALVE_KNEE_DEMAND == 90.0
    curve = TwoSlopeValveCurve(
        ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0)
    )

    # Below the knee: min_valve + demand / 0.9 * (knee_valve - min_valve).
    assert curve.apply(0.45) == pytest.approx((7.0 + 0.5 * 8.0) / 100.0)
    # Above the knee: knee_valve + (demand - 0.9) / 0.1 * (max_valve - knee_valve).
    assert curve.apply(0.95) == pytest.approx((15.0 + 0.5 * 85.0) / 100.0)
    assert curve.invert((15.0 + 0.5 * 85.0) / 100.0) == pytest.approx(0.95)
    assert curve.invert((7.0 + 0.5 * 8.0) / 100.0) == pytest.approx(0.45)
    # Below min_valve the radiator stays cold: no equivalent demand.
    assert curve.invert(0.05) == 0.0


def test_valve_curve_params_carry_no_demand_breakpoint() -> None:
    """The demand breakpoint is not a parameter of the curve."""
    with pytest.raises(TypeError):
        ValveCurveParams(min_valve=7.0, knee_demand=80.0, knee_valve=15.0, max_valve=100.0)


@pytest.mark.parametrize(
    "params",
    [
        {"min_valve": 15.0, "knee_valve": 15.0, "max_valve": 100.0},
        {"min_valve": 7.0, "knee_valve": 101.0, "max_valve": 100.0},
    ],
)
def test_valve_curve_params_reject_ambiguous_curves(params: dict[str, float]) -> None:
    """Invalid breakpoint ordering must be rejected."""
    with pytest.raises(ValueError):
        ValveCurveParams(**params)
