"""Hot-water heating with a heating curve: heat output factor, power conversion, water sensor handling."""

from __future__ import annotations

import math
from types import SimpleNamespace

import pytest

from custom_components.vtherm_smartpi.const import (
    CONF_SMART_PI_WATER_CURVE,
    CONF_SMART_PI_WATER_EMITTER,
    CONF_SMART_PI_WATER_SENSOR,
    CONF_SMART_PI_WATER_USE_SENSOR,
)
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.feedforward import FFResult, LearnedStepTransfer
from custom_components.vtherm_smartpi.smartpi.valve_curve import (
    IdentityValveCurve,
    TwoSlopeValveCurve,
    ValveCurveParams,
)
from custom_components.vtherm_smartpi.smartpi.water_curve import (
    A_SKIP_LIMITED,
    A_SKIP_TOO_COLD,
    A_SKIP_WAITING,
    EXPONENT,
    FF_REASON_NO_SENSOR,
    FILTER_TAU_S,
    HALF_DROP_K,
    HEATING_SAMPLE_SPACING_S,
    HEATING_SAMPLES,
    PHI_FLOOR,
    START_GRACE_S,
    WaterCurve,
)

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.smartpi.ab_estimator import ABEstimator
from custom_components.vtherm_smartpi.smartpi.measure_event import MeasureRecord

from .test_smartpi_calibration import TARGET, T_EXT, _learned, _Room, clock  # noqa: F401

SENSOR = "sensor.water_supply"
ROOM = 20.0
CYCLE_S = 600.0
CURVE = TwoSlopeValveCurve(ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0))


class _States:
    def __init__(self) -> None:
        self.values: dict[str, str] = {}

    def get(self, entity_id: str):
        value = self.values.get(entity_id)
        return None if value is None else SimpleNamespace(state=value)


def _config(emitter: str = "radiator", use_sensor: bool = True, enabled: bool = True) -> dict:
    return {
        CONF_SMART_PI_WATER_CURVE: enabled,
        CONF_SMART_PI_WATER_EMITTER: emitter,
        CONF_SMART_PI_WATER_USE_SENSOR: use_sensor,
        CONF_SMART_PI_WATER_SENSOR: SENSOR,
    }


def _water(water_temp: float | None = 60.0, **kwargs) -> tuple[WaterCurve, _States]:
    states = _States()
    if water_temp is not None:
        states.values[SENSOR] = str(water_temp)
    water = WaterCurve()
    water.configure(SimpleNamespace(states=states), _config(**kwargs))
    return water, states


def _establish(water: WaterCurve, t0: float = 1000.0, valve: bool = True) -> float:
    """The emitter is commanded on and read once the start grace has passed, once per heating-sample spacing until the
    first factor is known; return the time of the last reading."""
    for k in range(HEATING_SAMPLES):
        start = t0 + k * HEATING_SAMPLE_SPACING_S
        water.commit(start, 1.0, valve, CYCLE_S)
        now = start + START_GRACE_S + 1.0
        water.read(now, VThermHvacMode_HEAT, ROOM, valve)
    return now


def _phi(water_temp: float, t_ref: float = 75.0) -> float:
    """The factor whose mean water excess is the supply excess minus HALF_DROP_K x factor, solved by bisection."""
    reference = t_ref - HALF_DROP_K - ROOM
    low, high = 0.0, water_temp - ROOM
    for _ in range(100):
        mid = (low + high) / 2
        if mid + HALF_DROP_K * (mid / reference) ** EXPONENT > water_temp - ROOM:
            high = mid
        else:
            low = mid
    return (low / reference) ** EXPONENT


def _supply(mean_excess: float, t_ref: float = 75.0) -> float:
    """The supply temperature whose mean water is mean_excess above the room."""
    return ROOM + mean_excess + HALF_DROP_K * (mean_excess / (t_ref - HALF_DROP_K - ROOM)) ** EXPONENT


# -- the factor ------------------------------------------------------------------------------------------------
def test_phi_is_one_at_the_reference_temperature_and_follows_the_excess():
    water, _ = _water(75.0)
    _establish(water)
    assert water.phi == pytest.approx(1.0)
    water, _ = _water(60.0)
    _establish(water)
    assert water.phi == pytest.approx(_phi(60.0))
    assert water.dividing and water.a_learning_block_reason is None


def test_the_half_drop_shrinks_with_the_power_delivered():
    """A floor on a mild-weather supply delivers little power, so its water barely cools across it: the factor reads
    the supply excess minus a fraction of the reference half drop, not minus the whole of it."""
    floor, _ = _water(26.5, emitter="floor")
    _establish(floor)
    mean_excess = (floor.phi ** (1 / EXPONENT)) * (45.0 - HALF_DROP_K - ROOM)
    assert mean_excess == pytest.approx(26.5 - ROOM - HALF_DROP_K * floor.phi, abs=1e-4)
    assert floor.phi == pytest.approx(_phi(26.5, t_ref=45.0), rel=1e-4)
    assert floor.phi > ((26.5 - HALF_DROP_K - ROOM) / (45.0 - HALF_DROP_K - ROOM)) ** EXPONENT * 1.3


def test_the_reference_temperature_follows_the_emitter_type():
    floor, _ = _water(45.0, emitter="floor")
    _establish(floor)
    assert floor.phi == pytest.approx(1.0)
    floor, _ = _water(35.0, emitter="floor")
    _establish(floor)
    assert floor.phi == pytest.approx(_phi(35.0, t_ref=45.0))
    assert floor.public()["emitter"] == "floor"
    unknown = WaterCurve()
    unknown.configure(None, {**_config(), CONF_SMART_PI_WATER_EMITTER: "boiler"})
    assert unknown.emitter == "radiator"


def test_phi_is_clamped_to_the_floor_and_to_one_and_the_clamp_gates_a():
    water, _ = _water(24.0)   # excess 1.5 K: too cold as well
    _establish(water)
    assert water.phi == PHI_FLOOR
    water, _ = _water(85.0)
    _establish(water)
    assert water.phi == 1.0 and water.a_learning_block_reason == A_SKIP_LIMITED


# -- sampling and filter ---------------------------------------------------------------------------------------
def test_the_water_is_sampled_only_once_the_emitter_has_been_on_for_the_start_grace():
    water, states = _water(60.0)
    water.read(1000.0, VThermHvacMode_HEAT, ROOM, True)   # never commanded on
    assert water.waiting and not water.missing and not water.dividing
    water.commit(1000.0, 0.5, True, CYCLE_S)
    water.read(1000.0 + START_GRACE_S - 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.waiting
    water.read(1000.0 + START_GRACE_S, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w == pytest.approx(60.0) and not water.missing
    # off, then on again: the cold supply of the new start is not sampled before the grace
    water.commit(2000.0, 0.0, True, CYCLE_S)
    states.values[SENSOR] = "30.0"
    water.commit(2100.0, 0.5, True, CYCLE_S)
    water.read(2100.0 + START_GRACE_S - 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w == pytest.approx(60.0)
    water.read(2100.0 + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w < 60.0


def test_no_sample_while_the_heat_is_unavailable_and_the_return_restarts_the_filter():
    """A boiler pause: the standing water is not sampled and the factor in force is held; when the heat comes back the
    supply ramp is sampled at once and its first sample restarts the filter, so the factor follows the ramp."""
    water, states = _water(60.0)
    now = _establish(water)
    first = water.phi
    states.values[SENSOR] = "30.0"                      # the standing water cools down
    water.read(now + 600.0, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    assert water.phi == first and water._t_w == pytest.approx(60.0)
    back = now + 1200.0
    states.values[SENSOR] = "40.0"                      # the supply ramps up from the boiler restart
    water.read(back, VThermHvacMode_HEAT, ROOM, True)  # the heat is back, the valve open for long
    assert water._t_w == pytest.approx(40.0) and water.phi < first
    ramp = water.phi
    states.values[SENSOR] = "50.0"
    water.read(back + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)   # filtered again after the grace
    expected = 40.0 + (1.0 - math.exp(-(START_GRACE_S + 60.0) / FILTER_TAU_S)) * 10.0
    assert water._t_w == pytest.approx(expected) and ramp < water.phi < first


def test_after_the_heat_is_back_the_grace_of_a_new_opening_still_applies():
    """The heat comes back while the valve is closed: the cold start of the next opening waits for its grace, and its
    first sample is taken as it is."""
    water, states = _water(60.0)
    now = _establish(water)
    water.read(now + 600.0, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    water.commit(now + 700.0, 0.0, True, CYCLE_S)
    water.read(now + 1200.0, VThermHvacMode_HEAT, ROOM, True)  # back, the valve closed
    assert water._t_w == pytest.approx(60.0)
    states.values[SENSOR] = "45.0"
    water.commit(now + 1300.0, 0.5, True, CYCLE_S)
    water.read(now + 1300.0 + START_GRACE_S - 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w == pytest.approx(60.0)
    water.read(now + 1300.0 + START_GRACE_S, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w == pytest.approx(45.0)


def test_the_learning_ratio_is_the_present_reading_over_the_factor_in_force_through_the_ramp():
    """After a boiler pause the factor in force follows the raw ramp, so the present reading matches it; once the filter
    is back the factor lags a warming supply and the ratio rises above 1, bounded by 1 / phi; 1 at a new opening until
    its grace."""
    water, states = _water(60.0)
    now = _establish(water)
    first = water.phi
    assert water.learning_ratio == pytest.approx(1.0)
    states.values[SENSOR] = "30.0"
    water.read(now + 600.0, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    assert water.learning_ratio == 1.0                 # no present reading while the heat is unavailable
    back = now + 1200.0
    states.values[SENSOR] = "41.0"                      # the supply ramps up from the boiler restart
    water.read(back, VThermHvacMode_HEAT, ROOM, True)
    assert water.phi < first and water.learning_ratio == pytest.approx(1.0)
    states.values[SENSOR] = "50.0"
    water.read(back + 120.0, VThermHvacMode_HEAT, ROOM, True)   # still in the grace: unfiltered
    assert water._t_w == pytest.approx(50.0) and water.learning_ratio == pytest.approx(1.0)
    states.values[SENSOR] = "65.0"
    water.read(back + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)   # filtered: the factor lags
    assert water.phi < first and 1.0 < water.learning_ratio < 1.0 / water.phi
    states.values[SENSOR] = "95.0"                      # above the reference: the present factor is clamped to 1
    water.read(back + START_GRACE_S + 120.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.learning_ratio == pytest.approx(1.0 / water.phi)
    water.commit(back + 1000.0, 0.0, True, CYCLE_S)
    water.commit(back + 1060.0, 0.5, True, CYCLE_S)     # a new opening: its cold pipe says nothing
    water.read(back + 1060.0 + START_GRACE_S - 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.learning_ratio == 1.0


def test_a_short_on_time_is_sampled_in_its_second_half():
    water, _states = _water(60.0)
    on_s = 0.3 * CYCLE_S
    assert on_s < START_GRACE_S
    water.commit(1000.0, 0.3, False, CYCLE_S)
    water.read(1000.0 + 0.5 * on_s - 1.0, VThermHvacMode_HEAT, ROOM, False)
    assert water.waiting
    water.read(1000.0 + 0.5 * on_s + 1.0, VThermHvacMode_HEAT, ROOM, False)
    assert water._t_w == pytest.approx(60.0) and not water.missing


def test_a_switch_samples_inside_the_on_time_of_its_cycles_only():
    water, _ = _water(60.0)
    water.commit(0.0, 0.7, False, CYCLE_S)           # on for 420 s
    water.read(430.0, VThermHvacMode_HEAT, ROOM, False)
    assert water._t_w is None                         # the cycle is off by then
    water.read(400.0, VThermHvacMode_HEAT, ROOM, False)
    assert water._t_w == pytest.approx(60.0)


def test_back_to_back_full_cycles_are_one_continuous_period():
    water, _ = _water(60.0)
    water.commit(0.0, 1.0, False, CYCLE_S)
    water.commit(CYCLE_S + 3.0, 1.0, False, CYCLE_S)
    water.read(CYCLE_S + 4.0, VThermHvacMode_HEAT, ROOM, False)
    assert water._t_w == pytest.approx(60.0)


def test_the_first_factor_is_the_median_of_heating_samples_taken_an_hour_apart():
    """A first reading on standing water that cools down while the boiler is stopped does not set the factor: it
    waits for several heating samples, at least an hour apart, and takes their median."""
    water, states = _water(30.0)                       # standing water at the first sample
    water.commit(0.0, 1.0, True, CYCLE_S)
    water.read(START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.waiting and not water.dividing and water.heating_factor is None
    assert water.a_learning_block_reason == A_SKIP_WAITING
    states.values[SENSOR] = "60.0"                     # the boiler heats again
    water.read(HEATING_SAMPLE_SPACING_S - 60.0, VThermHvacMode_HEAT, ROOM, True)
    assert water._heating == [pytest.approx(_phi(30.0))]   # closer than the spacing: not a heating sample
    water.read(HEATING_SAMPLE_SPACING_S + START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.waiting and len(water._heating) == 2
    water.read(2 * HEATING_SAMPLE_SPACING_S + START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.dividing and not water.waiting
    assert water.heating_factor == pytest.approx(_phi(60.0), rel=1e-3) and water.phi == pytest.approx(_phi(60.0))
    # the last samples stay the heating factor: a later cold one alone does not move it
    states.values[SENSOR] = "30.0"
    water.read(3 * HEATING_SAMPLE_SPACING_S + START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.heating_factor == pytest.approx(_phi(60.0), rel=1e-3) and len(water._heating) == HEATING_SAMPLES


def test_no_heating_sample_while_the_heat_is_unavailable_nor_from_the_ramp_after_its_return():
    """The heating samples and the first factor come from the supply while the heat is delivered: neither the standing
    water of a boiler pause nor the unfiltered ramp after the return of the heat enter them."""
    water, states = _water(60.0)
    water.commit(0.0, 1.0, True, CYCLE_S)
    water.read(START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert len(water._heating) == 1
    states.values[SENSOR] = "30.0"                      # the boiler stops: standing water
    water.read(HEATING_SAMPLE_SPACING_S + 60.0, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    assert len(water._heating) == 1
    back = HEATING_SAMPLE_SPACING_S + 600.0
    states.values[SENSOR] = "40.0"                      # the heat is back: the supply ramps up
    water.read(back, VThermHvacMode_HEAT, ROOM, True)
    states.values[SENSOR] = "60.0"                      # the ramp ends within the grace after the return
    water.read(back + START_GRACE_S, VThermHvacMode_HEAT, ROOM, True)
    assert len(water._heating) == 1 and water.waiting
    water.read(back + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)   # after the grace
    assert len(water._heating) == 2
    # the last sample needed comes after another pause: the first factor waits for the end of its ramp
    water.read(back + HEATING_SAMPLE_SPACING_S, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    states.values[SENSOR] = "35.0"
    again = back + HEATING_SAMPLE_SPACING_S + 600.0
    water.read(again, VThermHvacMode_HEAT, ROOM, True)
    states.values[SENSOR] = "60.0"
    water.read(again + START_GRACE_S, VThermHvacMode_HEAT, ROOM, True)
    assert water.waiting and water.heating_factor is None
    water.read(again + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.dividing and water.heating_factor == pytest.approx(_phi(60.0), rel=1e-3)
    assert water.phi == pytest.approx(water.heating_factor, rel=1e-3)


def test_a_restored_heating_factor_is_not_adopted_from_the_ramp_after_the_return_of_the_heat():
    water, states = _water(60.0)
    water.load_state({"water_state": {"phi": None, "water_temperature": 60.0,
                                      "heating_factors": [_phi(60.0)] * HEATING_SAMPLES}})
    water.commit(0.0, 1.0, True, CYCLE_S)
    water.read(60.0, VThermHvacMode_HEAT, ROOM, True, heat_available=False)
    states.values[SENSOR] = "35.0"
    water.read(600.0, VThermHvacMode_HEAT, ROOM, True)          # back: the ramp
    assert water.waiting and not water.dividing
    states.values[SENSOR] = "60.0"
    water.read(600.0 + START_GRACE_S + 60.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.dividing


def test_the_filter_is_first_order_over_the_time_between_samples():
    water, states = _water(60.0)
    now = _establish(water)
    assert water._t_w == pytest.approx(60.0)          # the first sample is taken as it is
    states.values[SENSOR] = "70.0"
    water.read(now + FILTER_TAU_S, VThermHvacMode_HEAT, ROOM, True)
    assert water._t_w == pytest.approx(60.0 + 10.0 * (1.0 - math.exp(-1.0)))
    assert water.public()["water_temperature"] == round(water._t_w, 1)


# -- gap -------------------------------------------------------------------------------------------------------
@pytest.mark.parametrize("state", ["unavailable", "unknown", "abc", "nan"])
def test_a_missing_value_holds_the_last_factor_and_flags_the_gap(state):
    water, states = _water(60.0)
    now = _establish(water)
    held = water.phi
    states.values[SENSOR] = state
    water.read(now + 60.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.missing and water.dividing and water.phi == held
    states.values[SENSOR] = "60.0"
    water.read(now + 120.0, VThermHvacMode_HEAT, ROOM, True)
    assert not water.missing


def test_an_absent_sensor_before_any_value_is_a_gap_with_no_division():
    water, _ = _water(None)
    water.commit(0.0, 1.0, True, CYCLE_S)
    water.read(START_GRACE_S + 1.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.missing and not water.waiting and not water.dividing and water.phi == 1.0


# -- too cold --------------------------------------------------------------------------------------------------
def test_too_cold_has_a_hysteresis_in_kelvin_and_gates_the_learning_of_a():
    water, states = _water(_supply(3.9))
    now = _establish(water)
    assert water.too_cold and water.a_learning_block_reason == A_SKIP_TOO_COLD
    for value, expected in ((4.5, True), (5.0, True), (5.2, False), (4.5, False), (3.9, True)):
        # a long time between samples: the filter follows the value
        states.values[SENSOR] = str(_supply(value))
        now += 20 * FILTER_TAU_S
        water.read(now, VThermHvacMode_HEAT, ROOM, True)
        assert water.too_cold is expected, value
        assert water.public()["water_too_cold"] is expected


def test_too_cold_is_not_judged_on_a_cold_supply_before_the_start_grace():
    water, states = _water(60.0)
    now = _establish(water)
    assert not water.too_cold
    states.values[SENSOR] = "21.0"
    water.commit(now + 10.0, 0.0, True, CYCLE_S)
    water.commit(now + 20.0, 0.5, True, CYCLE_S)
    water.read(now + 30.0, VThermHvacMode_HEAT, ROOM, True)
    assert not water.too_cold


# -- conversions -----------------------------------------------------------------------------------------------
@pytest.mark.parametrize("curve", [IdentityValveCurve(), CURVE])
def test_conversion_round_trip_in_power_space(curve):
    water, _ = _water(60.0)
    _establish(water)
    phi = water.phi
    for power in (0.0, 0.05, 0.2, 0.5 * phi, phi):
        actuator = water.apply(curve, power)
        assert water.invert(curve, actuator) == pytest.approx(power, abs=1e-9)
    assert water.apply(curve, phi) == pytest.approx(1.0)
    assert water.apply(curve, 1.0) == 1.0           # beyond the available power: full actuator
    assert water.invert(curve, 1.0) == pytest.approx(phi)


@pytest.mark.parametrize("curve", [IdentityValveCurve(), CURVE])
def test_the_power_limit_is_phi_times_the_actuator_limit_in_linear_space(curve):
    water, _ = _water(60.0)
    _establish(water)
    phi = water.phi
    assert water.limit(curve, None) == phi
    assert water.limit(curve, 0.6) == pytest.approx(phi * curve.invert(0.6))
    assert water.ceiling == phi


@pytest.mark.parametrize("curve", [IdentityValveCurve(), CURVE])
@pytest.mark.parametrize("config", [None, {CONF_SMART_PI_WATER_CURVE: False}, _config(use_sensor=False)])
def test_without_division_the_conversions_are_the_valve_curve(curve, config):
    water = WaterCurve()
    if config is not None:
        water.configure(None, config)
    water.read(1000.0, VThermHvacMode_HEAT, ROOM, True)
    for value in (0.0, 0.1, 0.5, 1.0):
        assert water.apply(curve, value) == curve.apply(value)
        assert water.invert(curve, value) == curve.invert(value)
    assert water.limit(curve, None) is None
    assert water.limit(curve, 0.6) == (curve.invert(0.6) if curve.params else 0.6)
    assert water.ceiling == 1.0


def test_cooling_leaves_everything_as_without_the_option():
    water, _ = _water(60.0)
    _establish(water)
    water.read(5000.0, VThermHvacMode_COOL, ROOM, True)
    assert not water.dividing and not water.missing and water.phi == 1.0
    assert water.a_learning_block_reason is None and not water.no_sensor
    assert water.apply(CURVE, 0.5) == CURVE.apply(0.5)
    ff = FFResult(u_ff1=0.3, ff_reason="ff_none", warmup_scale=1.0)
    assert water.feedforward(ff, LearnedStepTransfer()) is ff
    water.read(5100.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.dividing


def test_the_factor_of_a_switch_is_held_over_the_cycle_and_a_valve_has_a_deadband():
    switch, states = _water(60.0)
    now = _establish(switch, valve=False)              # the first value is adopted at once
    start = now - START_GRACE_S - 1.0                  # the cycle of the last reading
    held = switch.phi
    assert held == pytest.approx(_phi(60.0))
    states.values[SENSOR] = "70.0"
    switch.read(start + CYCLE_S - 60.0, VThermHvacMode_HEAT, ROOM, False)
    assert switch._t_w > 60.0 and switch.phi == held   # held over the cycle
    switch.read(start + CYCLE_S, VThermHvacMode_HEAT, ROOM, False)    # the calculation that opens the next cycle
    assert switch.phi == pytest.approx(_phi(switch._t_w)) and switch.phi > held
    # the command of the new cycle and its conversion back to power at the commit use the same factor
    actuator = switch.apply(CURVE, 0.3)
    switch.commit(start + CYCLE_S, actuator, False, CYCLE_S)
    assert switch.invert(CURVE, actuator) == pytest.approx(0.3, abs=1e-9)

    valve, states = _water(60.0)
    now = _establish(valve)
    held = valve.phi
    states.values[SENSOR] = "60.4"                   # a move under 2 %
    valve.read(now + 20 * FILTER_TAU_S, VThermHvacMode_HEAT, ROOM, True)
    assert valve.phi == held
    states.values[SENSOR] = "64.0"
    valve.read(now + 40 * FILTER_TAU_S, VThermHvacMode_HEAT, ROOM, True)
    assert valve.phi == pytest.approx(_phi(64.0))


# -- feed-forward without a sensor -----------------------------------------------------------------------------
def test_without_sensor_the_holding_power_is_zero_with_a_plain_reason_and_no_step():
    water, _ = _water(use_sensor=False)
    water.read(1000.0, VThermHvacMode_HEAT, ROOM, True)
    assert water.no_sensor and not water.dividing and not water.missing
    step = LearnedStepTransfer()
    step.note(0.01)
    result = water.feedforward(FFResult(u_ff1=0.4, ff_reason="ff_none", warmup_scale=0.5), step)
    assert result.u_ff1 == 0.0 and result.ff_reason == FF_REASON_NO_SENSOR and result.warmup_scale == 0.5
    assert step.update(learned=result, target_temp=20.0, ext_temp=5.0) == 0.0
    assert water.public() == {"mode": "without sensor", "emitter": "radiator", "water_temperature": None,
                              "heat_output_factor": 1.0, "heat_time_share": 1.0, "water_too_cold": False}


def test_a_smartpi_without_sensor_publishes_the_reason_and_a_zero_holding_power(clock):  # noqa: F811
    reference = _learned()
    algo = _learned()
    algo.water.configure(None, _config(use_sensor=False))
    rooms = (_Room(reference, clock), _Room(algo, clock))
    for _ in range(3):
        for room in rooms:
            room.algo.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT,
                                hvac_mode=VThermHvacMode_HEAT)
    assert reference.get_published_diagnostics()["analysis"]["feedforward"]["reason"] == "ff_none"
    published = algo.get_published_diagnostics()["analysis"]["feedforward"]
    assert published["u_ff1"] == 0.0 and published["reason"] == FF_REASON_NO_SENSOR


# -- SmartPI wiring --------------------------------------------------------------------------------------------
def _with_sensor(algo, water_temp: float | None = 50.0, valve: bool = True) -> _States:
    states = _States()
    if water_temp is not None:
        states.values[SENSOR] = str(water_temp)
    algo.water.configure(SimpleNamespace(states=states), _config())
    if valve:
        algo.configure_valve_linearization(True, CURVE.params, valve_mode=True)
    return states


def _until_factor(room, limit: int = 240) -> None:
    """Run the room until the first factor divides (it waits for heating samples taken an hour apart)."""
    assert room.run(limit, until=lambda: room.algo.water.dividing)


def test_the_learning_is_blocked_while_the_sensor_gives_no_value_and_only_a_waits_for_the_first_factor(
        clock):  # noqa: F811
    algo = _learned()
    states = _with_sensor(algo, None)
    room = _Room(algo, clock)
    room.target = TARGET + 2.0
    room.run(3)
    block = algo.learning_block
    assert block.blocked and algo.get_published_diagnostics()["learning"]["block_reason"] == "water temperature missing"
    assert algo.ctl.last_integral_hold_source != "heating_unavailable"
    assert algo.water.phi == 1.0
    states.values[SENSOR] = "50.0"
    room.run(1)
    assert algo.get_published_diagnostics()["learning"]["block_reason"] == "waiting for water sample"
    assert not block.blocked and block.exclusion is None and algo.water.phi == 1.0
    _until_factor(room)
    assert not block.blocked and algo.get_published_diagnostics()["learning"]["block_reason"] is None
    states.values[SENSOR] = "unavailable"
    room.run(2)
    assert block.blocked and algo.water.dividing and algo.get_published_diagnostics()["learning"][
        "block_reason"] == "water temperature missing"
    states.values[SENSOR] = "50.0"
    room.run(2)
    assert not block.blocked


def test_b_learns_while_waiting_for_the_first_factor_as_without_the_option(clock):  # noqa: F811
    """An emitter that seldom heats takes no heating sample for hours: only the learning of a waits, b, the dead time
    and the measurement events go on as without the option."""
    reference, algo = _learned(), _learned()
    _with_sensor(algo, 50.0)
    deadtime: list[float] = []
    update = algo.dt_est.update
    algo.dt_est.update = lambda **kwargs: (deadtime.append(kwargs["now"]), update(**kwargs))[1]
    before = algo.est.learn_ok_count_b
    rooms = (_Room(reference, clock, temp=TARGET + 1.5), _Room(algo, clock, temp=TARGET + 1.5))
    for _ in range(240):                               # above the setpoint: the emitter stays off
        for room in rooms:
            room.target = TARGET - 1.0
            room.tick()
    assert algo.water.waiting and not algo.water.dividing
    assert algo.get_published_diagnostics()["learning"]["block_reason"] == "waiting for water sample"
    assert not algo.learning_block.blocked and algo.learning_block.exclusion is None and not algo._start._blocked()
    assert algo.est.learn_ok_count_b > before
    assert algo.est.learn_ok_count_b == reference.est.learn_ok_count_b
    assert list(algo.est.b_meas_hist) == pytest.approx(list(reference.est.b_meas_hist))
    assert deadtime


def test_the_pause_and_the_other_causes_keep_their_own_reason(clock):  # noqa: F811
    algo = _learned()
    _with_sensor(algo, None)
    algo.set_learning_enabled(False)
    assert algo.learning_block.reason == "paused"


def test_the_power_limit_is_phi_and_the_actuator_goes_to_full_before_the_command_exceeds_it(clock):  # noqa: F811
    algo = _learned()
    _with_sensor(algo, 50.0)
    room = _Room(algo, clock)
    room.target = TARGET + 5.0
    _until_factor(room)
    room.run(1)
    phi = algo.water.phi
    assert 0.3 < phi < 0.7
    assert algo._linear_max_on() == phi
    assert algo._on_percent <= phi + 1e-12
    assert algo.on_percent == pytest.approx(1.0)
    # the committed command is the power of the applied actuator position
    assert algo.committed_on_percent == pytest.approx(1.0)
    assert algo._committed_on_percent == pytest.approx(phi, rel=1e-6)
    algo._max_on_percent = 0.6
    assert algo._linear_max_on() == pytest.approx(phi * algo.valve_curve.invert(0.6))


def test_the_learning_of_a_is_skipped_while_too_cold_or_clamped_and_b_goes_on(clock):  # noqa: F811
    algo = _learned()
    states = _with_sensor(algo, 85.0)
    seen: list[dict] = []
    original = algo.learn_win.update

    def spy(**kwargs):
        seen.append(kwargs)
        return original(**kwargs)

    algo.learn_win.update = spy
    room = _Room(algo, clock)
    room.target = TARGET + 2.0
    room.run(12)
    assert seen and seen[-1]["a_learning_allowed"] is False
    assert seen[-1]["a_learning_block_reason"] == A_SKIP_WAITING
    _until_factor(room)
    room.run(1)
    assert seen[-1]["a_learning_allowed"] is False
    assert seen[-1]["a_learning_block_reason"] == A_SKIP_LIMITED
    states.values[SENSOR] = "60.0"
    room.run(20)
    assert seen[-1]["a_learning_allowed"] is True and seen[-1]["a_learning_block_reason"] is None
    states.values[SENSOR] = str(_supply(3.0))
    room.run(60)
    assert seen[-1]["a_learning_allowed"] is False and seen[-1]["a_learning_block_reason"] == A_SKIP_TOO_COLD
    assert algo.ctl.last_integral_hold_source not in ("heating_unavailable",)
    assert not algo.learning_block.blocked


def test_the_published_block_has_plain_values(clock):  # noqa: F811
    algo = _learned()
    assert algo.get_published_diagnostics()["water"] == {
        "mode": "off", "emitter": None, "water_temperature": None, "heat_output_factor": 1.0,
        "heat_time_share": 1.0, "water_too_cold": False}
    _with_sensor(algo, 60.0)
    room = _Room(algo, clock)
    room.target = TARGET + 2.0
    _until_factor(room)
    water = algo.get_published_diagnostics()["water"]
    assert water["mode"] == "with sensor" and water["emitter"] == "radiator" and water["water_temperature"] == 60.0
    assert water["heat_output_factor"] == round(algo.water.phi, 3)
    assert water["water_too_cold"] is False


# -- persistence -----------------------------------------------------------------------------------------------
def test_the_factor_and_the_water_temperature_are_saved_and_restored(clock):  # noqa: F811
    algo = _learned()
    _with_sensor(algo, 60.0)
    room = _Room(algo, clock)
    room.target = TARGET + 2.0
    _until_factor(room)
    state = algo.save_state()
    assert state["water_state"]["phi"] == algo.water.phi
    assert state["water_state"]["water_temperature"] == pytest.approx(60.0)

    restored = _learned(saved_state=state)
    restored.water.configure(SimpleNamespace(states=_States()), _config())
    assert restored.water.phi == algo.water.phi and restored.water.dividing
    assert restored.water.public()["water_temperature"] == 60.0
    # a restart keeps the division, and the gap until a first value is read is a gap with the last factor held
    restored.water.read(clock.mono, VThermHvacMode_HEAT, round(room.temp, 2), True)
    assert restored.water.missing and restored.water.phi == algo.water.phi


def test_a_saved_state_without_the_keys_loads_as_before(clock):  # noqa: F811
    algo = _learned()
    state = algo.save_state()
    assert "water_state" not in state
    restored = _learned(saved_state=state)
    assert restored.water.mode == "off" and restored.water.phi == 1.0 and not restored.water.dividing
    restored.water.configure(SimpleNamespace(states=_States()), _config())
    assert (restored.water.missing or restored.water.waiting) and restored.water.phi == 1.0
    for junk in ({"water_state": "x"}, {"water_state": {"phi": 7.0, "water_temperature": "hot"}}):
        broken = _learned(saved_state={**state, **junk})
        assert broken.water.phi == 1.0 and not broken.water.dividing


# -- the option off changes nothing ----------------------------------------------------------------------------
def _script(algo, clock, minutes: int = 90) -> list:
    """A scripted run with setpoint changes; the outputs of every tick."""
    room = _Room(algo, clock)
    trace = []
    for minute in range(minutes):
        room.target = TARGET + (2.0 if 10 <= minute < 40 else 0.0) - (1.0 if minute >= 60 else 0.0)
        room.tick()
        trace.append((algo.on_percent, algo.committed_on_percent, algo._on_percent, algo._committed_on_percent,
                      algo.integral, algo._last_u_ff, algo._last_u_pi, algo.Kp, algo.Ki, algo.a, algo.b,
                      algo._last_ff_reason, algo.learning_block.reason))
    return trace


@pytest.mark.parametrize("valve", [False, True])
def test_the_option_absent_and_the_option_off_give_identical_outputs(clock, valve):  # noqa: F811
    results = []
    for config in (None, {CONF_SMART_PI_WATER_CURVE: False}, {**_config(enabled=False)}):
        clock.mono, clock.wall = 100_000.0, 1_700_000_000.0
        algo = _learned()
        if valve:
            algo.configure_valve_linearization(True, CURVE.params, valve_mode=True)
        if config is not None:
            algo.water.configure(SimpleNamespace(states=_States()), config)
        trace = _script(algo, clock)
        state = algo.save_state()
        state["lw_state"].pop("learning_start_date")   # the real clock of the start of the learning
        results.append((trace, algo.get_published_diagnostics(), state))
    assert any(row[0] > 0.0 for row in results[0][0])
    assert results[0] == results[1] == results[2]
    assert "water_state" not in results[0][2]


# -- thresholds that mean a share of the actuator --------------------------------------------------------------
def test_the_share_of_the_actuator_divides_by_the_factor_only_when_the_conversions_divide():
    water, _ = _water(60.0, enabled=False)
    assert water.share(0.3) == 0.3 and water.cap(0.9) == 0.9 and water.share(1.0) == 1.0
    water, _ = _water(60.0)
    _establish(water)
    phi = water.phi
    assert water.share(0.5 * phi) == pytest.approx(0.5)
    assert water.share(phi) == 1.0 and water.share(1.0) == 1.0     # a power above the factor is the full command
    assert water.cap(0.9) == phi and water.cap(0.5 * phi) == 0.5 * phi


def test_the_switch_record_gives_the_on_edges_the_power_of_the_cycle():
    record = MeasureRecord()
    record.enabled = True
    record.note_cycle(1000.0, 180.0, 600.0, 0.4)
    record.feed(1600.0, 600.0, 0.12, 10.0, [(900.0, 20.0)])
    assert [[round(t, 3), v] for t, v in record.snapshot(1600.0)["power"][:-1]] == [[0.0, 0.4], [180.0, 0.0]]


def test_the_power_classes_of_the_a_and_b_measures_are_shares_of_the_full_command():
    for scale, mid_range in ((1.0, True), (0.5, False)):
        est = ABEstimator()
        est.learn(dT_int_per_min=0.02, u=0.15, t_int=19.0, t_ext=5.0, power_scale=scale)
        assert (est.learn_last_reason == "skip: u mid-range") is mid_range


def test_smartpi_passes_the_factor_to_the_learning_window_and_the_gains(clock):  # noqa: F811
    algo = _learned()
    _with_sensor(algo, 50.0)
    windows: list[dict] = []
    gains: list[dict] = []
    update, calculate = algo.learn_win.update, algo.gain_scheduler.calculate

    def spy_window(**kwargs):
        windows.append(kwargs)
        return update(**kwargs)

    def spy_gains(**kwargs):
        gains.append(kwargs)
        return calculate(**kwargs)

    algo.learn_win.update, algo.gain_scheduler.calculate = spy_window, spy_gains
    room = _Room(algo, clock)
    room.target = TARGET + 2.0
    _until_factor(room)
    room.run(1)
    phi = algo.water.phi
    assert phi < 1.0
    assert windows[-1]["power_scale"] == phi and gains[-1]["kp_min_scale"] == phi

    reference = _learned()
    windows.clear()
    gains.clear()
    reference.learn_win.update, reference.gain_scheduler.calculate = spy_window, spy_gains
    _Room(reference, clock).run(3)
    assert windows[-1]["power_scale"] == 1.0 and gains[-1]["kp_min_scale"] == 1.0


def test_the_on_off_control_keeps_its_full_command_once_the_factor_divides(clock):  # noqa: F811
    from unittest.mock import MagicMock
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0,
                   name="Water", learning_start="bootstrap")
    states = _with_sensor(algo, 50.0, valve=False)
    assert algo.command_is_hysteresis
    algo.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)
    assert algo.on_percent == 1.0 and not algo.water.dividing
    for _ in range(100):                               # inside the band, after the heating samples: the factor divides
        clock.advance(120.0)
        algo.calculate(target_temp=TARGET, current_temp=TARGET - 0.1, ext_current_temp=T_EXT,
                       hvac_mode=VThermHvacMode_HEAT)
        if algo.water.dividing:
            break
    assert algo.water.dividing and algo.water.phi < 1.0
    assert algo.on_percent == 1.0
    assert algo._hysteresis_output_context()["on"] is True
    low = algo.water.phi
    states.values[SENSOR] = "60.0"                     # the factor rises while the room stays inside the band
    for _ in range(4):
        clock.advance(120.0)
        algo.calculate(target_temp=TARGET, current_temp=TARGET - 0.1, ext_current_temp=T_EXT,
                       hvac_mode=VThermHvacMode_HEAT)
    assert algo.water.phi > low
    assert algo.on_percent == 1.0 and algo._on_percent == algo.water.phi
    assert algo._hysteresis_output_context()["on"] is True
