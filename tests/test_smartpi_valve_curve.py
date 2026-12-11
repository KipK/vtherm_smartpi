"""Tests for SmartPI static valve curve linearization."""

from __future__ import annotations

import importlib.util
from pathlib import Path

import pytest

from custom_components.vtherm_smartpi.smartpi.valve_curve import (
    VALVE_KNEE_DEMAND,
    IdentityValveCurve,
    OpeningRemap,
    RemapCompensatedValveCurve,
    TwoSlopeValveCurve,
    ValveCurveParams,
    build_valve_curve,
)

_VT_REMAP_FILE = (
    Path(__file__).resolve().parents[2]
    / "versatile_thermostat/custom_components/versatile_thermostat/opening_degree_algorithm.py"
)


def _vt_opening_calculation():
    """Load the Versatile Thermostat opening remap from the sibling checkout."""
    if not _VT_REMAP_FILE.exists():
        pytest.skip("versatile_thermostat checkout not found")
    spec = importlib.util.spec_from_file_location("vt_opening_degree_algorithm", _VT_REMAP_FILE)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module.OpeningClosingDegreeCalculation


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


PARAMS = ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0)


@pytest.mark.parametrize(
    ("threshold", "min_opening", "max_opening"),
    [(3.0, 0.0, 100.0), (10.0, 0.0, 100.0), (3.0, 5.0, 100.0), (5.0, 0.0, 80.0), (20.0, 25.0, 100.0)],
)
def test_compensated_curve_reaches_the_curve_opening_through_vt(threshold, min_opening, max_opening) -> None:
    """Through the VT remap and its whole-percent rounding, the valve gets the curve opening within 1 %."""
    vt = _vt_opening_calculation()
    remap = OpeningRemap(threshold=threshold, min_opening=min_opening, max_opening=max_opening)
    curve = TwoSlopeValveCurve(PARAMS)
    compensated = RemapCompensatedValveCurve(curve, remap)

    for step in range(201):
        demand = step / 200.0
        command = round(compensated.apply(demand) * 100.0)  # VT applies whole percents
        opening, _ = vt.calculate_opening_closing_degree(
            brut_valve_open_percent=command,
            min_opening_degree=min_opening,
            max_closing_degree=100.0,
            max_opening_degree=max_opening,
            opening_threshold=threshold,
        )
        wanted = curve.apply(demand) * 100.0
        if wanted <= 0.0:
            assert opening == 0
        else:
            # An opening outside the remap range is clamped to it.
            expected = min(max(wanted, min_opening), max_opening)
            assert abs(opening - expected) <= 1.0, (demand, command, opening, expected)


def test_compensated_curve_inverts_its_own_commands() -> None:
    """The linear demand read back from a sent command is the demand that produced it."""
    compensated = RemapCompensatedValveCurve(
        TwoSlopeValveCurve(PARAMS), OpeningRemap(threshold=3.0, min_opening=0.0, max_opening=100.0)
    )

    for demand in (0.0, 0.1, 0.45, 0.9, 0.95, 1.0):
        assert compensated.invert(compensated.apply(demand)) == pytest.approx(demand)
    # A command below the threshold closes the valve.
    assert compensated.invert(0.02) == 0.0
    assert compensated.params == PARAMS


def test_remap_threshold_shift_matches_the_vt_formula() -> None:
    """With a 3 % threshold, the curve's 7 % and 15 % openings need commands of about 9.8 % and 17.6 %."""
    remap = OpeningRemap(threshold=3.0, min_opening=0.0, max_opening=100.0)

    assert remap.command(7.0) == pytest.approx(3.0 + 0.97 * 7.0)
    assert remap.command(15.0) == pytest.approx(3.0 + 0.97 * 15.0)
    assert remap.opening(remap.command(15.0)) == pytest.approx(15.0)
    assert remap.command(0.0) == 0.0
    assert remap.command(100.0) == 100.0


def test_build_valve_curve_wraps_only_a_real_remap_under_linearization() -> None:
    """No linearization or an identity remap keeps the plain curves."""
    remap = OpeningRemap(threshold=3.0, min_opening=0.0, max_opening=100.0)
    identity = OpeningRemap(threshold=0.0, min_opening=0.0, max_opening=100.0)

    assert isinstance(build_valve_curve(False, PARAMS, remap), IdentityValveCurve)
    assert isinstance(build_valve_curve(True, PARAMS, identity), TwoSlopeValveCurve)
    assert isinstance(build_valve_curve(True, PARAMS, None), TwoSlopeValveCurve)
    assert isinstance(build_valve_curve(True, PARAMS, remap), RemapCompensatedValveCurve)


@pytest.mark.parametrize(
    "values",
    [
        {"threshold": 100.0, "min_opening": 0.0, "max_opening": 100.0},
        {"threshold": 3.0, "min_opening": 50.0, "max_opening": 50.0},
        {"threshold": 3.0, "min_opening": 0.0, "max_opening": 120.0},
    ],
)
def test_opening_remap_rejects_non_invertible_settings(values) -> None:
    """A remap that cannot be inverted is refused."""
    with pytest.raises(ValueError):
        OpeningRemap(**values)
