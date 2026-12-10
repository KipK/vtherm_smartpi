"""Change of the hot-water heating curve option: the learned state follows the unit the command is expressed in."""

from __future__ import annotations

from collections import deque
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.ab_drift import DriftCandidate
from custom_components.vtherm_smartpi.smartpi.ab_estimator import ABEstimator
from custom_components.vtherm_smartpi.smartpi.restart_bridge import RestartBridge
from custom_components.vtherm_smartpi.smartpi.room_model.manager import RoomModelManager
from custom_components.vtherm_smartpi.smartpi.water_curve import (
    HEATING_SAMPLE_SPACING_S,
    HEATING_SAMPLES,
    START_GRACE_S,
)

from .test_smartpi_calibration import TARGET, T_EXT, _learned, _Room, clock  # noqa: F401
from .test_water_curve import CYCLE_S, SENSOR, _States, _config, _phi

HEAT = str(VThermHvacMode_HEAT)
A0 = 0.05
PHI = 0.5          # factor used where the conversion is called directly


def _teach(algo, a: float = A0, integral: float = 0.3) -> None:
    """A heating state in actuator units: published a, measurements, observations, drift, starting value, PI."""
    est = algo.est
    est.a, est.model_hvac_mode = a, HEAT
    est.a_meas_hist = deque([a * 0.99, a * 1.01], maxlen=31)
    est._a_obs_hist = deque([(0.04, 10.0, 1.0), (0.05, 11.0, 0.8, (0.8, 120.0, 900.0))], maxlen=31)
    est._a_hat_hist = deque([a, a * 1.01], maxlen=20)
    est.a_drift.drift_buffer.append(DriftCandidate(value=a * 1.4, seq=3, side=1))
    est.a_drift.virtual_center, est.a_drift.last_candidate_center = a * 1.3, a * 1.4
    est.a_drift.last_candidate_mad, est.a_drift.last_shift, est.a_drift.last_gate_center = a * 0.1, a * 0.3, a * 1.2
    est._b_obs_hist = deque([(0.01, 8.0, 0.5, 1.0), (0.02, 8.0, 0.4, -1.0)], maxlen=31)
    est.b_meas_hist = deque([0.001, 0.001], maxlen=31)
    est.start.correct("a", a)
    est.start.correct("b", 0.001)
    est.learn_ok_count = est.learn_ok_count_a = 20
    algo.ctl.integral = integral
    algo.gain_scheduler.ki = 0.01


def _off() -> dict:
    return {}


def _loaded(state: dict | None, config: dict | None, sensor: str | None = "60.0"):
    """An algorithm configured as the handler does (the option first), then given the saved state."""
    algo = _learned()
    states = _States()
    if sensor is not None:
        states.values[SENSOR] = sensor
    if config is not None:
        algo.water.configure(SimpleNamespace(states=states), config)
    if state is not None:
        algo.load_state(state)
    return algo, states


def _with_sensor_state(phi: float = PHI) -> tuple[dict, float]:
    """A state saved while the conversions divided by ``phi``, built by the activation itself; its a in power."""
    algo = _learned()
    _teach(algo)
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    algo.water._phi, algo.water._t_w = phi, 60.0
    algo.water._active = True
    algo.water_transition.activate(algo)
    assert algo.water_transition.power_unit
    return algo.save_state(), algo.est.a


def _spy_absorb(algo) -> list[float]:
    seen: list[float] = []
    original = algo.ctl.absorb_feedforward_step

    def spy(*, ki, delta_ff):
        seen.append(delta_ff)
        return original(ki=ki, delta_ff=delta_ff)

    algo.ctl.absorb_feedforward_step = spy
    return seen


def _tick(algo, clock, target=TARGET + 1.0, temp=TARGET - 1.0):  # noqa: F811
    clock.advance(60.0)
    algo.calculate(target_temp=target, current_temp=temp, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)


def _heating_sample(algo, states, clock, value: str) -> None:  # noqa: F811
    """A heating-sample spacing later, the emitter is commanded on for the start grace and a calculation reads the
    water at ``value``."""
    clock.advance(HEATING_SAMPLE_SPACING_S)
    states.values[SENSOR] = value
    algo.water.commit(clock.mono, 1.0, True, CYCLE_S)
    clock.advance(START_GRACE_S + 1.0)
    _tick(algo, clock)


def _heating_samples_but_one(algo, value: float, now: float) -> None:
    """All the heating samples but the last one, at the water temperature ``value``, taken a spacing before ``now``."""
    algo.water._heating = [_phi(value)] * (HEATING_SAMPLES - 1)
    algo.water._heating_ts = now - HEATING_SAMPLE_SPACING_S


# -- activation ------------------------------------------------------------------------------------------------
def test_the_activation_waits_for_the_heating_samples_and_converts_once_at_their_median(clock):  # noqa: F811
    """The option is set on while the boiler is stopped: the first sample reads standing water cooling down. The
    learned state is converted at the median of the heating samples, not at that first reading."""
    source = _learned()
    _teach(source)
    state = source.save_state()
    assert "water_unit" not in state                       # saved in actuator units: no marker
    algo, states = _loaded(state, _config(), sensor=None)
    calls: list[tuple[float, float]] = []
    original = algo.water_transition._convert
    algo.water_transition._convert = lambda *a, **k: (calls.append((a[1], a[2])), original(*a, **k))[1]
    for _ in range(3):
        _tick(algo, clock)
    assert calls == [] and not algo.water_transition.power_unit and algo.est.a == pytest.approx(A0)
    _heating_sample(algo, states, clock, "30.0")         # standing water
    for _ in range(HEATING_SAMPLES - 2):
        _heating_sample(algo, states, clock, "60.0")
    assert calls == [] and not algo.water.dividing and algo.est.a == pytest.approx(A0)
    _heating_sample(algo, states, clock, "60.0")
    assert algo.water.dividing and len(calls) == 1 and algo.water_transition.power_unit
    learned, command = calls[0]
    standing, heating = algo.water._heating[0], algo.water._heating[-1]   # the samples at 30 and 60 C
    assert learned == pytest.approx(heating, rel=1e-3) and learned > 1.3 * standing
    assert command == algo.water.phi
    assert algo.est.a == pytest.approx(A0 / learned, rel=1e-3)
    for _ in range(3):
        _tick(algo, clock)
    assert len(calls) == 1
    assert algo.save_state()["water_unit"] == {"power_unit": True, "holding_power_off": False}


def test_the_activation_converts_what_was_learned_at_the_heating_factor_and_the_command_at_the_factor_in_force():
    algo = _learned()
    _teach(algo, integral=0.3)
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    algo.water._heating, algo.water._phi, algo.water._active = [0.4, 0.5, 0.45], 0.25, True
    algo.water_transition.activate(algo)
    assert algo.est.a == pytest.approx(A0 / 0.45)
    assert algo.ctl.integral == pytest.approx(0.3 * 0.25)


def test_the_activation_keeps_the_command_continuous(clock):  # noqa: F811
    algo = _learned()
    _teach(algo, integral=0.2)
    states = _States()
    algo.water.configure(SimpleNamespace(states=states), _config())
    room = _Room(algo, clock)
    room.target = TARGET + 1.0
    room.run(3)                                          # no value yet: the command is in actuator units
    before = algo.on_percent
    states.values[SENSOR] = "60.0"
    _heating_samples_but_one(algo, 60.0, clock.mono)
    algo.water.commit(clock.mono, 1.0, True, CYCLE_S)
    clock.advance(START_GRACE_S + 1.0)
    room.tick()
    assert algo.water.dividing and algo.water_transition.power_unit
    assert 0.0 < before < 1.0
    assert algo.on_percent == pytest.approx(before, abs=0.12)


def test_the_conversion_goes_where_the_state_lives():
    algo = _learned()
    _teach(algo)
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    state_before = algo.save_state()
    algo.water._phi, algo.water._active = PHI, True
    algo.water_transition.activate(algo)
    est, k = algo.est, 1.0 / PHI
    assert est.a == pytest.approx(A0 * k)
    assert list(est.a_meas_hist) == pytest.approx([v * k for v in state_before["est_state"]["a_meas_hist"]])
    assert list(est._a_hat_hist) == pytest.approx([v * k for v in state_before["est_state"]["a_hat_hist"]])
    assert est._a_obs_hist[0] == pytest.approx((0.04, 10.0, 1.0 / k))
    assert est._a_obs_hist[1][2] == pytest.approx(0.8 / k) and est._a_obs_hist[1][3][0] == pytest.approx(0.8 / k)
    drift = est.a_drift
    assert drift.drift_buffer[0].value == pytest.approx(A0 * 1.4 * k) and drift.virtual_center == pytest.approx(A0 * 1.3 * k)
    assert drift.last_candidate_mad == pytest.approx(A0 * 0.1 * k) and drift.last_gate_center == pytest.approx(A0 * 1.2 * k)
    assert est.start.value("a") == pytest.approx(A0 * k)
    # b: the observations of the heating mode keep a p, those of the other mode and the b itself stay
    assert est._b_obs_hist[0][2] == pytest.approx(0.5 / k) and est._b_obs_hist[1][2] == 0.4
    assert est.b == state_before["est_state"]["b"]
    assert est.a * est._b_obs_hist[0][2] == pytest.approx(A0 * 0.5)


def test_the_pi_state_follows_so_that_the_power_of_the_command_does_not_jump():
    algo = _learned()
    _teach(algo, integral=0.3)
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    algo._last_u_limited, algo._last_u_cmd, algo._last_u_pi, algo._last_u_ff = 0.4, 0.5, 0.2, 0.1
    algo._last_u_applied = algo.u_prev = 0.4
    algo._on_percent = algo._committed_on_percent = 0.4
    algo._actuator_committed_on_percent = 0.8
    algo.water._phi, algo.water._active = PHI, True
    algo.water_transition.activate(algo)
    assert algo.ctl.integral == pytest.approx(0.3 * PHI) and algo.u_prev == pytest.approx(0.4 * PHI)
    for name in ("_last_u_limited", "_last_u_cmd", "_last_u_pi", "_last_u_ff", "_on_percent", "_committed_on_percent"):
        assert getattr(algo, name) == pytest.approx({"_last_u_limited": 0.4, "_last_u_cmd": 0.5, "_last_u_pi": 0.2,
                                                     "_last_u_ff": 0.1, "_on_percent": 0.4,
                                                     "_committed_on_percent": 0.4}[name] * PHI)
    assert algo._actuator_committed_on_percent == 0.8          # the actuator share is not a power


# -- removal and the round trip -----------------------------------------------------------------------------------
def test_with_off_with_keeps_a_b_and_the_pi_state():
    reference = _learned()
    _teach(reference)
    state_power, a_power = _with_sensor_state()
    assert a_power == pytest.approx(A0 / PHI) and state_power["water_unit"]["power_unit"] is True
    assert state_power["ctl_state"]["integral"] == pytest.approx(0.3 * PHI)
    # the option is switched off: the state is converted back at the load, with the last saved factor
    off, _ = _loaded(state_power, _config(enabled=False))
    assert off.est.a == pytest.approx(A0) and off.est.b == reference.est.b
    assert list(off.est.a_meas_hist) == pytest.approx(list(reference.est.a_meas_hist))
    assert off.est._a_obs_hist[0] == pytest.approx((0.04, 10.0, 1.0))
    assert off.est._b_obs_hist[0][2] == pytest.approx(0.5)
    assert off.ctl.integral == pytest.approx(0.3)
    assert not off.water_transition.power_unit and "water_unit" not in off.save_state()
    # and switched on again: the state is in actuator units, the conversion waits for the first factor
    on, _ = _loaded(off.save_state(), _config(), sensor=None)
    assert on.est.a == pytest.approx(A0) and not on.water_transition.power_unit and not on.water.dividing
    assert "water_state" not in off.save_state()


def test_off_converts_back_what_was_learned_at_the_saved_heating_factor():
    """Switched off after the last factor in force fell on standing water: the learned state goes back at the heating
    factor, the PI state at the factor in force."""
    state_power, a_power = _with_sensor_state()
    state_power["water_state"] = {"phi": 0.25, "water_temperature": 40.0, "heating_factors": [0.5, 0.45, 0.55]}
    off, _ = _loaded(state_power, _config(enabled=False))
    assert off.est.a == pytest.approx(a_power * 0.5)
    assert off.ctl.integral == pytest.approx(0.3 * PHI / 0.25)


def test_a_state_that_stays_with_a_sensor_is_not_converted():
    state, a_power = _with_sensor_state()
    algo, _ = _loaded(state, _config())
    assert algo.water_transition.power_unit and algo.water.dividing and algo.water.phi == PHI
    assert algo.est.a == pytest.approx(a_power) and algo.ctl.integral == pytest.approx(0.3 * PHI)


def test_the_heating_channel_set_aside_while_cooling_is_converted_and_the_cooling_one_is_not():
    est = ABEstimator()
    est.a, est.model_hvac_mode = A0, HEAT
    est.a_meas_hist = deque([A0, A0 * 1.02], maxlen=31)
    est._a_obs_hist = deque([(0.04, 10.0, 1.0), None], maxlen=31)
    est._a_hat_hist = deque([A0], maxlen=20)
    est.learn_ok_count_a = 2
    est.start.correct("a", A0)
    est.ensure_hvac_mode(VThermHvacMode_COOL)       # the heating channel is set aside, the cooling one starts blank
    est.a, est.model_hvac_mode = -0.03, str(VThermHvacMode_COOL)
    est.a_meas_hist = deque([-0.03], maxlen=31)
    stash = est._mode_stash[HEAT]
    assert stash["a"] == A0
    assert est.scale_a_channel(2.0, HEAT) is False
    assert stash["a"] == pytest.approx(2 * A0) and stash["a_meas_hist"] == pytest.approx([2 * A0, 2 * A0 * 1.02])
    assert stash["a_obs_hist"][0] == pytest.approx([0.04, 10.0, 0.5]) and stash["a_obs_hist"][1] is None
    assert stash["start_a"] == pytest.approx(2 * A0)
    assert est.a == -0.03 and list(est.a_meas_hist) == [-0.03]          # the cooling channel
    est.ensure_hvac_mode(VThermHvacMode_HEAT)       # taken back, in the new unit
    assert est.a == pytest.approx(2 * A0)


def test_a_state_saved_while_cooling_converts_the_stash_at_the_load_and_leaves_the_pi_alone():
    algo = _learned()
    _teach(algo)
    algo.est.ensure_hvac_mode(VThermHvacMode_COOL)
    algo.est.a, algo.est.model_hvac_mode = -0.03, str(VThermHvacMode_COOL)
    algo.ctl.integral = 0.6                                   # the integral of the cooling
    state = algo.save_state()
    state["water_unit"] = {"power_unit": True, "holding_power_off": False}
    state["water_state"] = {"phi": PHI, "water_temperature": 60.0}
    restored, _ = _loaded(state, _config(enabled=False))
    assert restored.est._mode_stash[HEAT]["a"] == pytest.approx(A0 * PHI)
    assert restored.est.a == -0.03 and restored.ctl.integral == pytest.approx(0.6)


def test_the_bound_of_a_is_reported_and_a_realistic_a_does_not_reach_it():
    est = ABEstimator()
    est.a, est.model_hvac_mode, est.learn_ok_count_a = 0.1, HEAT, 5
    assert est.scale_a_channel(1.0 / 0.05, HEAT) is True and est.a == est.A_MAX      # a = 0.1 at the lowest factor
    est.a = 0.1
    assert est.scale_a_channel(1.0 / 0.25, HEAT) is False and est.a == pytest.approx(0.4)
    est.a = 3e-4
    assert est.scale_a_channel(0.05, HEAT) is False and est.a == pytest.approx(1.5e-5)  # removal at the lowest factor


# -- no marker, without sensor ------------------------------------------------------------------------------------
@pytest.mark.parametrize("config", [None, _config(enabled=False), _config(use_sensor=False)])
def test_a_state_without_marker_is_in_actuator_units_and_is_never_converted(config):
    source = _learned()
    _teach(source)
    algo, _ = _loaded(source.save_state(), config)
    assert algo.est.a == pytest.approx(A0) and algo.ctl.integral == pytest.approx(0.3)
    assert algo.est._b_obs_hist[0][2] == pytest.approx(0.5) and not algo.water_transition.power_unit
    assert algo.water_transition._move is None


def test_passing_between_off_and_without_sensor_changes_nothing():
    source = _learned()
    _teach(source)
    without, _ = _loaded(source.save_state(), _config(use_sensor=False))
    saved = without.save_state()
    assert saved["water_unit"] == {"power_unit": False, "holding_power_off": True}
    back, _ = _loaded(saved, _config(enabled=False))
    assert back.est.a == pytest.approx(A0) and back.ctl.integral == pytest.approx(0.3)
    assert back.water_transition._move is None and "water_unit" not in back.save_state()
    absorbed = _spy_absorb(back)
    back.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)
    assert absorbed == []


# -- holding power ------------------------------------------------------------------------------------------------
def _holding_power(state: dict | None, config: dict | None) -> float:
    """The learned holding power the regulation computes at the first calculation of a state (actuator units)."""
    algo, _ = _loaded(state, config)
    algo.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)
    return algo._last_ff_result.u_ff1


def test_into_without_sensor_the_holding_power_moves_into_the_integral():
    source = _learned()
    _teach(source)
    off_state = source.save_state()
    reference = _holding_power(off_state, None)              # what the regulation added with the sensor, in actuator units
    assert reference > 0.0
    power_state, _ = _with_sensor_state()
    algo, _ = _loaded(power_state, _config(use_sensor=False))
    assert algo.water_transition._move == "into the integral"
    absorbed = _spy_absorb(algo)
    integral = algo.ctl.integral
    algo.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)
    assert algo._last_ff_result.u_ff1 == 0.0 and len(absorbed) == 1
    assert absorbed[0] == pytest.approx(-reference, rel=1e-3)
    assert algo.water_transition._move is None
    assert algo.ctl.integral > integral                     # I <- I + holding power / Ki


def test_out_of_without_sensor_the_holding_power_leaves_the_integral(clock):  # noqa: F811
    source = _learned()
    _teach(source)
    state = source.save_state()
    reference = _holding_power(state, None)
    without, _ = _loaded(state, _config(use_sensor=False))
    saved = without.save_state()
    assert saved["water_unit"]["holding_power_off"] is True
    algo, states = _loaded(saved, _config())
    absorbed = _spy_absorb(algo)
    _heating_samples_but_one(algo, 60.0, clock.mono)
    algo.water.commit(clock.mono, 1.0, True, CYCLE_S)
    clock.advance(START_GRACE_S + 1.0)
    algo.calculate(target_temp=TARGET, current_temp=TARGET - 1.0, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT)
    assert algo.water.dividing and len(absorbed) == 1
    # the holding power, in power at the heating factor of the conversion
    assert absorbed[0] == pytest.approx(algo.water.heating_factor * reference, rel=1e-3)
    assert absorbed[0] > 0.0 and algo.water_transition._move is None


def test_the_marker_survives_a_restart_that_comes_before_the_first_factor():
    source = _learned()
    _teach(source)
    without, _ = _loaded(source.save_state(), _config(use_sensor=False))
    waiting, _ = _loaded(without.save_state(), _config(), sensor=None)
    assert waiting.save_state()["water_unit"] == {"power_unit": False, "holding_power_off": True}


# -- what is cleared or reset -------------------------------------------------------------------------------------
def test_the_short_lived_power_stores_are_cleared_and_what_was_learned_stays():
    algo = _learned()
    _teach(algo)
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    win = algo.learn_win
    win._active, win._u_int, win._u_count, win._restart_window = True, 5.0, 4, {"u_int": 3.0}
    win._balance.observe(10.0, 60.0, 0.5, 19.0, 5.0)
    win._balance.observe(70.0, 60.0, 0.5, 19.1, 5.0)
    assert win._balance.is_open
    steps = win._steps
    steps._durations.extend([600.0, 700.0])
    steps._episodes = 2
    steps._hist.append((1.0, 0.5))
    steps._cmd.append((1.0, 0.5))
    steps._ep_start, steps._ep_u0 = 1.0, 0.5
    win._events._phase = {"stage": "heating", "u_max": 0.5}
    algo._start.record.enabled = True
    algo._start.record.feed(100.0, 60.0, 0.5, 5.0, [(90.0, 19.0)])
    algo._start.reading._kept[HEAT] = {"mode": HEAT, "a_per_min": 0.05, "lag_s": 480.0, "b_per_min": 0.001}
    algo.water._phi, algo.water._active = PHI, True
    algo.water_transition.activate(algo)
    assert not win._active and win._u_int == 0.0 and win._restart_window is None and not win._balance.is_open
    assert win._balance.pool_size("a") == 0 and win._balance.pool_size("b") == 0
    assert not steps._hist and not steps._cmd and steps._ep_start is None and steps._ep_u0 == 0.0
    assert list(steps._durations) == [600.0, 700.0] and steps._episodes == 2
    assert win._events._phase is None
    assert algo._start.record.rows == 0
    assert algo.est.learn_ok_count_a == 20 and len(algo.est.a_meas_hist) == 2        # the learning stays


def test_the_readings_and_the_calibration_are_converted_by_mode():
    algo = _learned()
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    reader = algo._start.reading
    cool = str(VThermHvacMode_COOL)
    reader._kept = {HEAT: {"mode": HEAT, "a_per_min": 0.05}, cool: {"mode": cool, "a_per_min": 0.03}}
    reader._cal_kept = {HEAT: {"mode": HEAT, "a_per_min": 0.06}}
    fit = {"a_per_min": 0.04, "lag_s": 400.0}
    reader._done = [{"mode": HEAT, "a_per_min": 0.04, "index": 1}, {"mode": cool, "a_per_min": 0.02, "index": 2}]
    reader._readings = [{"mode": HEAT, "state": "waiting", "fits": [fit], "result": fit, "fitting": False, "reason": None,
                         "end_s": None}]
    algo._start.calibration.in_force, algo._start.calibration.mode = {"a": 0.05, "b": 0.001, "lag_s": 480.0}, HEAT
    algo.water._phi, algo.water._active = PHI, True
    algo.water_transition.activate(algo)
    k = 1.0 / PHI
    assert reader._kept[HEAT]["a_per_min"] == pytest.approx(0.05 * k) and reader._kept[cool]["a_per_min"] == 0.03
    assert reader._cal_kept[HEAT]["a_per_min"] == pytest.approx(0.06 * k)
    assert reader._done[0]["a_per_min"] == pytest.approx(0.04 * k) and reader._done[1]["a_per_min"] == 0.02
    assert fit["a_per_min"] == pytest.approx(0.04 * k)                  # the result is the last fit: scaled once
    assert reader._readings[0]["state"] == "ended"                      # its record held the former unit
    assert algo._start.calibration.in_force["a"] == pytest.approx(0.05 * k)
    assert algo._start.calibration.in_force["b"] == 0.001


def test_the_room_model_starts_again_at_a_change_and_at_the_load_of_a_state_saved_in_power():
    algo = _learned()
    algo.room_model = MagicMock()
    algo.water.configure(SimpleNamespace(states=_States()), _config())
    algo.water._phi, algo.water._active = PHI, True
    algo.water_transition.activate(algo)
    algo.room_model.reset.assert_called_once()
    state, _ = _with_sensor_state()
    removed = _learned()
    removed.room_model = MagicMock()
    removed.load_state(state)
    removed.room_model.discard_next_load.assert_called_once()
    removed.room_model.reset.assert_not_called()


def test_a_room_model_that_is_told_to_discard_its_next_load_ignores_the_saved_state():
    model = RoomModelManager("room", None, None)
    saved = model.save_state()
    model.discard_next_load()
    model.dirty = False
    model.load_state(saved)
    assert model.dirty is True                      # it was reset (and will be saved again)
    model.dirty = False
    model.load_state(saved)                         # the next load is a normal one
    assert model.dirty is False


def test_the_committed_command_saved_for_a_restart_follows_the_unit():
    bridge = RestartBridge()
    bridge.load({"tick": 1000.0, "hvac_mode": HEAT, "committed": [0.2, 0.4]})
    saved = bridge.saved
    bridge.scale_committed(2.0, HEAT)
    assert bridge.saved["committed"] == [0.4, 0.4] and saved["committed"] == [0.2, 0.4]   # replaced, not changed in place
    bridge.scale_committed(2.0, str(VThermHvacMode_COOL))                                  # another mode: untouched
    assert bridge.saved["committed"] == [0.4, 0.4]
    state, _ = _with_sensor_state()
    state["restart"] = {"tick": 1000.0, "hvac_mode": HEAT, "committed": [0.2, 0.4]}
    removed, _ = _loaded(state, None)
    assert removed.restart.saved["committed"] == pytest.approx([0.2 / PHI, 0.4])


# -- persistence of the water state -------------------------------------------------------------------------------------
def test_the_factor_is_saved_only_with_a_sensor():
    algo, _ = _loaded(None, _config())
    algo.water._phi, algo.water._t_w, algo.water._heating = 0.6, 55.0, [0.6, 0.55]
    assert algo.save_state()["water_state"] == {"phi": 0.6, "water_temperature": 55.0, "heating_factors": [0.6, 0.55]}
    restored, _ = _loaded(algo.save_state(), _config())
    assert restored.water._heating == [0.6, 0.55] and restored.water.heating_factor is None
    off, _ = _loaded(algo.save_state(), _config(enabled=False))
    assert "water_state" not in off.save_state()
    without, _ = _loaded(algo.save_state(), _config(use_sensor=False))
    assert "water_state" not in without.save_state()
