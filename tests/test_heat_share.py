"""Share of the time with heat over the short pauses of a boiler, and what it does to a hot-water command."""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from custom_components.vtherm_smartpi.const import CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.heat_share import GAP_S, SHARE_FLOOR, HeatShare
from custom_components.vtherm_smartpi.smartpi.valve_curve import IdentityValveCurve

from .test_smartpi_calibration import TARGET, _learned, _Room, clock  # noqa: F401
from .test_water_curve import CYCLE_S, ROOM, SENSOR, _config, _establish, _phi, _States, _until_factor, _water

UNAVAILABLE = "input_boolean.heating_unavailable"


class _Boiler:
    """Feeds the share every minute."""

    def __init__(self, share: HeatShare | None = None) -> None:
        self.share, self.now = share or HeatShare(), 1000.0

    def run(self, minutes: int, available: bool) -> float:
        for _ in range(minutes):
            self.now += 60.0
            self.share.update(self.now, available)
        return self.share.value

    def cycles(self, count: int, heat: int = 8, pause: int = 14) -> float:
        for _ in range(count):
            self.run(heat, True)
            self.run(pause, False)
        return self.run(1, True)


def test_the_share_is_one_until_the_cycles_span_an_hour_then_the_time_with_heat():
    boiler = _Boiler()
    assert boiler.cycles(3) == 1.0                      # the first heat was not seen from its start
    assert boiler.cycles(3) == pytest.approx(8 / 22, abs=0.03)


def test_the_share_has_a_floor():
    assert _Boiler().cycles(8, heat=2, pause=25) == SHARE_FLOOR


def test_a_heat_without_a_pause_keeps_the_share_at_one():
    assert _Boiler().run(600, True) == 1.0


def test_pauses_that_are_all_long_are_cuts_and_keep_the_share_at_one():
    assert _Boiler().cycles(8, heat=20, pause=40) == 1.0


@pytest.mark.parametrize("cut", [31, 90, 600])
def test_a_long_cut_keeps_the_share_and_is_not_counted(cut):
    boiler = _Boiler()
    share = boiler.cycles(8)
    assert boiler.run(cut, False) == share
    assert boiler.run(8, True) == pytest.approx(share, abs=0.01)
    boiler.run(14, False)
    assert boiler.cycles(3) == pytest.approx(share, abs=0.03)


def test_a_heat_that_lasts_raises_the_share_up_to_one():
    boiler = _Boiler()
    share = boiler.cycles(8)
    values = [boiler.run(10, True) for _ in range(8)]
    assert values == sorted(values) and share < values[1] < 1.0 and values[-1] == 1.0


def test_a_gap_without_calculation_gives_no_cycle():
    boiler = _Boiler()
    share = boiler.cycles(8)
    boiler.now += GAP_S + 7200.0                        # the thermostat was off: the entity was not followed
    assert boiler.run(1, True) == share
    boiler.run(14, False)
    assert boiler.run(8, True) == share                 # the heat before this pause was not seen from its start
    boiler.run(14, False)
    assert boiler.cycles(3) == pytest.approx(share, abs=0.03)


def test_the_cycles_are_saved_and_junk_is_ignored():
    boiler = _Boiler()
    share = boiler.cycles(8)
    restored = HeatShare()
    restored.load(boiler.share.save())
    assert restored.value == pytest.approx(share)
    assert _Boiler(restored).run(3, False) == pytest.approx(share)
    for junk in (None, "x", 3, [1.0], [[1.0]], [["a", 2.0]], [[4000.0, -1.0]], [[4000.0, float("nan")]],
                 [[600.0, 7200.0]]):
        broken = HeatShare()
        broken.load(junk)
        assert broken.value == 1.0 and broken.save() == []


# -- the hot-water command -------------------------------------------------------------------------------------
def _cycle_water(water, now: float, count: int = 8) -> float:
    for minute in range(count * 22):
        now += 60.0
        water.read(now, VThermHvacMode_HEAT, ROOM, True, heat_available=minute % 22 < 8)
    return now


def test_the_command_is_divided_by_the_factor_and_the_share_and_the_learning_keeps_the_delivered_power():
    water, _ = _water(60.0)
    now = _cycle_water(water, _establish(water))
    published = water.public()
    assert published["heat_output_factor"] == pytest.approx(_phi(60.0), abs=1e-3)
    assert published["heat_time_share"] == pytest.approx(8 / 22, abs=0.02)
    divisor, curve = water.phi, IdentityValveCurve()
    assert divisor == pytest.approx(_phi(60.0) * 8 / 22, rel=0.06)
    assert water.apply(curve, 0.1) == pytest.approx(0.1 / divisor)
    assert water.invert(curve, water.apply(curve, 0.1)) == pytest.approx(0.1)
    assert water.limit(curve, None) == water.ceiling == divisor
    water.read(now + 60.0, VThermHvacMode_HEAT, ROOM, True)
    # the full command delivers the factor while the heat is there
    assert water.ceiling * water.learning_ratio == pytest.approx(_phi(60.0), rel=1e-3)


def test_a_switch_adopts_the_share_at_a_new_cycle():
    water, _ = _water(60.0)
    now = _establish(water, valve=False)
    water.commit(now, 1.0, False, 20 * CYCLE_S)
    held = water.phi
    for minute in range(180):
        now += 60.0
        water.read(now, VThermHvacMode_HEAT, ROOM, False, heat_available=minute % 22 < 8)
    assert water.phi == held and water.level(held) == 1.0
    for minute in range(22):                            # past the end of the committed cycle
        water.read(now + 60.0 * (minute + 1), VThermHvacMode_HEAT, ROOM, False, heat_available=minute < 8)
    assert water.phi < held and water.level(held) == 1.0   # a full command stays full across the adoption


def _hot_water_room(clock, target: float, entity: bool = True):  # noqa: F811
    algo = _learned()
    states = _States()
    states.values[SENSOR] = "60.0"
    hass = SimpleNamespace(states=states)
    algo.water.configure(hass, _config())
    algo.learning_block.configure(hass, {CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY: UNAVAILABLE} if entity else {})
    algo._valve_mode_enabled = True
    room = _Room(algo, clock)
    room.target = target
    _until_factor(room)
    return algo, states, room


def _pause(states, room, minutes: int) -> None:
    states.values[UNAVAILABLE] = "on"
    room.run(minutes)


def _heat(states, room, minutes: int) -> None:
    states.values[UNAVAILABLE] = "off"
    room.run(minutes)


def test_with_a_water_factor_the_integral_is_free_in_a_short_pause_and_held_in_a_long_one(clock):  # noqa: F811
    algo, states, room = _hot_water_room(clock, TARGET + 2.0)
    _pause(states, room, 10)
    assert algo.ctl.last_integral_hold_source != "heating_unavailable"
    _heat(states, room, 1)
    assert algo.ctl.integral_hold_mode == "none"        # no hold after a short pause
    _pause(states, room, 32)
    assert algo.ctl.last_integral_hold_source == "heating_unavailable"
    _heat(states, room, 1)
    assert algo.ctl.integral_hold_mode == "heating_unavailable_resume"


def test_the_share_comes_back_after_a_restart_with_the_command(clock):  # noqa: F811
    algo, states, room = _hot_water_room(clock, TARGET + 2.0)
    for _ in range(6):
        _pause(states, room, 14)
        _heat(states, room, 8)
    share = algo.get_published_diagnostics()["water"]["heat_time_share"]
    assert share == pytest.approx(8 / 22, abs=0.03)
    assert algo.get_published_diagnostics()["water"]["heat_output_factor"] == round(algo.water._phi, 3)
    state = algo.save_state()
    restored = _learned(saved_state=state)
    restored.water.configure(SimpleNamespace(states=states), _config())
    # the cycles kept over an hour: the share in force follows them within the deadband of the valve
    assert restored.water.phi == pytest.approx(algo.water.phi, rel=0.03)
    assert restored.get_published_diagnostics()["water"]["heat_time_share"] == pytest.approx(share, rel=0.03)


def test_without_a_pause_the_entity_changes_nothing(clock):  # noqa: F811
    algo, states, room = _hot_water_room(clock, TARGET + 1.0)
    start = clock.mono
    _heat(states, room, 180)
    assert algo.water._share == 1.0 and algo.water.phi == algo.water._phi and clock.mono > start
    assert "boiler_cycles" not in algo.save_state()["water_state"]
