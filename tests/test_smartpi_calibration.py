"""Calibration: measurement pulses on request once the first model is published, in either start mode, their limits,
the requests, and the correction of the model by an agreeing reading."""

from __future__ import annotations

import json
import time
from unittest.mock import MagicMock

import pytest

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT, VThermHvacMode_OFF
from custom_components.vtherm_smartpi.const import HVAC_OFF_REASON_WINDOW_DETECTION
from custom_components.vtherm_smartpi.smartpi import calibration as calibration_module
from custom_components.vtherm_smartpi.smartpi.calibration import (
    CALIBRATION_GAP_MAX_S,
    CALIBRATION_GAP_MIN_S,
    CALIBRATION_HEAT_MIN_S,
    CALIBRATION_MIN_INTERVAL_S,
    CALIBRATION_REST_EXTRA_S,
    CALIBRATION_STEP_MAX_S,
    DECISION_CLOSE,
    DECISION_MOVING,
    DECISION_NOT_CONFIRMED,
    DECISION_STANDS,
    REQUEST_IN_PROGRESS,
    REQUEST_LEARNING_STAGE,
    REQUEST_OFF,
    REQUEST_PAUSED,
    REQUEST_STARTED,
    RESULT_CONFIRMED,
    RESULT_CANCELLED,
    RESULT_IN_PROGRESS,
    RESULT_PULSES_DONE,
    RESULT_TIME_LIMIT,
    Calibration,
    PulseLimits,
    fall_rate,
    pulse_limits,
)
from custom_components.vtherm_smartpi.smartpi.ab_drift import DriftCandidate
from custom_components.vtherm_smartpi.smartpi.const import CALIBRATION_MAX_S, FreezeReason, GovernanceDecision, SmartPIPhase
from custom_components.vtherm_smartpi.smartpi.measure_pulse import PULSE_MAX_COUNT, MeasurePulse

from .helpers import force_smartpi_stable_mode

TARGET, T_EXT = 20.0, 5.0
A_ROOM, B_ROOM, LAG_MIN = 0.05, 0.0003, 8.0   # C/min at full power, 1/min, emitter lag (min)
STEP_S = 60.0


class _Clock:
    def __init__(self) -> None:
        self.mono, self.wall = 100_000.0, 1_700_000_000.0

    def monotonic(self) -> float:
        return self.mono

    def time(self) -> float:
        return self.wall

    def advance(self, s: float) -> None:
        self.mono += s
        self.wall += s


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> _Clock:
    fake = _Clock()
    monkeypatch.setattr(time, "monotonic", fake.monotonic)
    monkeypatch.setattr(time, "time", fake.time)
    return fake


def _learned(start: str = "bootstrap", saved_state: dict | None = None) -> SmartPI:
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0,
                   name="Cal", learning_start=start, saved_state=saved_state)
    force_smartpi_stable_mode(algo)
    if start == "direct":
        algo.est.give_starting_values(A_ROOM, B_ROOM, "heat", 1.0)
    algo.dt_est.deadtime_heat_s, algo.dt_est.deadtime_heat_reliable = 600.0, True
    if saved_state is None:
        algo._start.model.seed("heat", 60.0, 60.0 * LAG_MIN - 60.0)   # the response model of the room: S = its lag
    assert algo.phase == SmartPIPhase.STABLE
    return algo


class _Room:
    """A 1R1C room behind a first-order emitter, observed every minute; the applied power is the committed one."""

    def __init__(self, algo: SmartPI, clock: _Clock, temp: float = TARGET) -> None:
        self.algo, self.clock, self.temp, self.heat = algo, clock, temp, 0.0
        self.mode = VThermHvacMode_HEAT
        self.target = TARGET
        self.trace: list[tuple[float, str, float]] = []
        # A heating-unavailable entity (anything with ``on_at(wall)``). By default the heat keeps flowing during a cut;
        # with ``cut_stops_heat`` the emitter is fed nothing while the entity is on (burner locked out, pump stopped).
        self.cut, self.cut_stops_heat = None, False

    def tick(self, mode=None) -> None:
        mode = self.mode if mode is None else mode
        u = self.algo.committed_on_percent if mode != VThermHvacMode_OFF else 0.0
        if self.cut_stops_heat and self.cut is not None and self.cut.on_at(self.clock.wall + STEP_S):
            u = 0.0                                  # the entity is read at the calculation, after the clock advance
        self.heat += (u - self.heat) * STEP_S / 60.0 / LAG_MIN
        self.temp += A_ROOM * self.heat - B_ROOM * (self.temp - T_EXT)
        self.clock.advance(STEP_S)
        self.algo.calculate(target_temp=self.target, current_temp=round(self.temp, 2), ext_current_temp=T_EXT,
                            hvac_mode=mode)
        if mode != VThermHvacMode_OFF and not self.algo.command_is_on_off:
            self.algo._commit_applied_command(self.algo.on_percent, mode, cycle_start=True)
        self.algo._start.reading.run_queued_sync()   # the fits of the readings, run by the handler in the product
        self.algo._start.model_reading.run_queued_sync()
        self.trace.append((self.clock.mono, self.algo._start.pulse.state, self.algo.committed_on_percent))

    def run(self, minutes: int, until=None, mode=None) -> bool:
        for _ in range(minutes):
            self.tick(mode)
            if until is not None and until():
                return True
        return False


def _calibration(algo: SmartPI) -> dict:
    return algo.get_published_diagnostics()["calibration"]


# -- request ---------------------------------------------------------------------------------------------------
def test_a_request_during_the_learning_stage_or_with_the_learning_paused_is_refused():
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="C")
    assert algo.phase == SmartPIPhase.HYSTERESIS and algo.force_calibration() is False
    assert _calibration(algo)["last_request"] == REQUEST_LEARNING_STAGE
    force_smartpi_stable_mode(algo)
    algo.set_learning_enabled(False)
    assert algo.force_calibration() is False and _calibration(algo)["state"] == "idle"
    assert _calibration(algo)["last_request"] == REQUEST_PAUSED
    algo.set_learning_enabled(True)
    assert algo.force_calibration() is True and _calibration(algo)["result"] == RESULT_IN_PROGRESS
    assert _calibration(algo)["last_request"] == REQUEST_STARTED
    assert algo.force_calibration() is False     # one at a time
    assert _calibration(algo)["last_request"] == REQUEST_IN_PROGRESS and _calibration(algo)["result"] == RESULT_IN_PROGRESS


def test_a_request_while_off_is_refused_but_a_window_or_a_shedding_only_defers_it(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(5)
    algo.calculate(target_temp=TARGET, current_temp=TARGET, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_OFF)
    assert algo.force_calibration() is False and _calibration(algo)["last_request"] == REQUEST_OFF
    algo.calculate(target_temp=TARGET, current_temp=TARGET, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_OFF,
                   off_reason=HVAC_OFF_REASON_WINDOW_DETECTION)
    assert algo.force_calibration() is True       # the window closes, the pulses wait for it
    algo.set_learning_enabled(False)
    algo.set_learning_enabled(True)
    algo.calculate(target_temp=TARGET, current_temp=TARGET, ext_current_temp=T_EXT, hvac_mode=VThermHvacMode_HEAT,
                   power_shedding=True)
    assert algo.force_calibration() is True


def test_a_request_is_not_refused_after_a_recent_calibration_but_the_automatic_one_waits_a_day(clock):
    algo = _learned()
    assert algo.force_calibration() is True
    algo._start.calibration.finish(RESULT_PULSES_DONE)
    clock.advance(60.0)
    assert algo._start.calibration.too_soon() is True          # the automatic calibration would wait
    assert algo.force_calibration() is True and _calibration(algo)["last_request"] == REQUEST_STARTED
    assert algo.force_calibration() is False and _calibration(algo)["last_request"] == REQUEST_IN_PROGRESS
    algo._start.calibration.finish(RESULT_PULSES_DONE)
    clock.advance(CALIBRATION_MIN_INTERVAL_S)
    assert algo._start.calibration.too_soon() is False


@pytest.mark.parametrize("start", ["bootstrap", "direct"])
def test_a_calibration_runs_pulses_in_either_start_mode_through_the_on_off_path(clock, start):
    algo = _learned(start)
    room = _Room(algo, clock)
    room.run(240)                                # the PI settles near the setpoint
    assert algo.force_calibration() is True
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
    assert algo.phase == SmartPIPhase.CALIBRATION and algo.command_is_on_off is True
    assert _calibration(algo)["state"] == "rest" and _calibration(algo)["pulses_done"] == 0   # counts once it heats
    assert algo.get_published_diagnostics()["learning"]["start"]["pulse"] == "none"
    assert algo._start.event_requested() is True                     # asked for by the user
    algo._start.calibration.automatic = True
    assert algo._start.event_requested() is False                    # an automatic one is not
    algo._start.calibration.automatic = False
    assert room.run(300, until=lambda: not algo._start.pulse.active)
    pulse = algo._start.pulse.history[-1]
    assert pulse["calibration"] is True and pulse["heat_start_s"] is not None and pulse["armed"] is True
    assert pulse["end_reason"] == "peak"                              # the event closed, the stop was measured
    reading = algo._start.model_reading.snapshot()["readings"][-1]
    assert reading["source"] == "calibration" and reading.get("requested") is True and reading["daytime"] is False
    assert algo.phase == SmartPIPhase.STABLE and _calibration(algo)["state"] == "waiting"
    assert _calibration(algo)["deadtime_start_s"] is not None and "deadtime_stop_s" not in _calibration(algo)
    assert _calibration(algo)["pulses_done"] == 1
    # the pulses of a calibration do not count for the learning stage
    assert algo._start.pulse.count_for("heat") == 0
    assert algo.get_published_diagnostics()["learning"]["start"]["pulses_done"] == 0


def test_the_detector_gets_the_committed_command_once_per_calculation_during_a_calibration_pulse(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    algo.force_calibration()
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
    calls: list[tuple[float, float]] = []
    update = algo.dt_est.update

    def spy(**kwargs):
        calls.append((kwargs["now"], kwargs["u_applied"], algo.committed_on_percent, algo.on_percent))
        return update(**kwargs)

    algo.dt_est.update = spy
    while algo._start.pulse.for_calibration:
        before = len(calls)
        room.tick()
        assert len(calls) - before == 1 and calls[-1][0] == clock.mono
        if algo._start.pulse.for_calibration:
            now, u, committed, computed = calls[-1]
            assert u == committed == computed      # committed before the feed, as for any pulse
    assert {u for _, u, _, _ in calls[:-1]} == {0.0, 1.0}


def test_pulses_are_counted_spaced_and_at_most_three_then_the_calibration_ends(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    algo.force_calibration()
    starts: list[float] = []
    for _ in range(int(CALIBRATION_MAX_S / STEP_S)):
        was = algo._start.pulse.for_calibration
        room.tick()
        if algo._start.pulse.for_calibration and not was:
            starts.append(clock.mono)
        if not algo._start.calibration.in_progress:
            break
    ends = [p["end_s"] for p in algo._start.pulse.history if p["calibration"]]
    assert 1 <= len(starts) <= PULSE_MAX_COUNT
    assert all(s - e >= CALIBRATION_GAP_MIN_S for s, e in zip(starts[1:], ends))
    cal = _calibration(algo)
    assert cal["state"] == "idle" and cal["pulses_done"] == len(starts)
    assert cal["result"] in (RESULT_CONFIRMED, RESULT_PULSES_DONE) and cal["last_time"] is not None


# -- ends and interruptions --------------------------------------------------------------------------------------
def _confirm(algo: SmartPI, mode: str = "heat") -> None:
    """Two events of the calibration in progress confirm each other in the response model."""
    algo._start.model._cal[mode] = None


def _start_pulse(clock) -> tuple[SmartPI, _Room]:
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    algo.force_calibration()
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
    return algo, room


def _heating_pulse(clock) -> tuple[SmartPI, _Room]:
    algo, room = _start_pulse(clock)
    assert room.run(300, until=lambda: algo._start.pulse.state == "heat")
    return algo, room


def test_a_confirmed_response_without_agreeing_readings_ends_the_calibration_without_correction(clock):
    algo, room = _start_pulse(clock)
    _confirm(algo)
    room.tick()
    cal = _calibration(algo)
    assert cal["result"] == RESULT_CONFIRMED and cal["corrected"] == [] and cal["reading_a"] is None
    assert cal["response_confirmed"] is True and cal["heating_rate_reading"] == "not read"
    assert algo._start.take_report()["response_confirmed"] is True


def test_no_pulse_starts_once_the_response_is_confirmed_and_the_end_waits_for_the_readings(clock, monkeypatch):
    algo, room = _start_pulse(clock)
    reader = type(algo._start.reading)
    monkeypatch.setattr(reader, "calibration_in_progress", property(lambda self: True))
    _confirm(algo)
    room.tick()
    assert algo._start.pulse.history[-1]["end_reason"] == "calibration ended"   # the pulse in its rest hands back
    for _ in range(600):
        room.tick()
        assert not algo._start.pulse.for_calibration
    assert algo._start.calibration.in_progress and _calibration(algo)["state"] == "waiting"
    monkeypatch.setattr(reader, "calibration_in_progress", property(lambda self: False))
    room.tick()
    assert _calibration(algo)["result"] == RESULT_CONFIRMED


@pytest.mark.parametrize("confirmed", [True, False])
def test_the_end_after_the_last_pulse_waits_for_its_response_which_may_still_confirm_it(clock, monkeypatch, confirmed):
    algo, room = _start_pulse(clock)
    start = algo._start
    start.pulse.interrupt(clock.mono, "calibration ended")
    start.calibration.pulses = PULSE_MAX_COUNT
    monkeypatch.setattr(type(start.model_reading), "calibration_in_progress", property(lambda self: True))
    for _ in range(30):
        room.tick()
    assert start.calibration.in_progress and not start.pulse.for_calibration
    if confirmed:
        _confirm(algo)
    else:
        monkeypatch.setattr(type(start.model_reading), "calibration_in_progress", property(lambda self: False))
    room.tick()
    assert _calibration(algo)["result"] == (RESULT_CONFIRMED if confirmed else RESULT_PULSES_DONE)


def test_a_pulse_ended_during_its_rest_does_not_count_and_the_next_one_starts_at_once(clock):
    algo, room = _start_pulse(clock)
    assert algo._start.pulse.state == "rest"
    room.target = TARGET + 0.5                   # a setpoint change ends the pulse during its rest
    room.tick()
    pulse = algo._start.pulse.history[-1]
    assert pulse["calibration"] is True and pulse["end_reason"] == "setpoint change" and pulse["heat_start_s"] is None
    assert _calibration(algo)["pulses_done"] == 0 and algo._start.calibration.in_progress
    room.target = TARGET
    ended = clock.mono
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
    assert clock.mono - ended < CALIBRATION_GAP_MIN_S   # no gap after a pulse that measured nothing


def test_a_confirmed_response_ends_the_calibration_and_its_pulse(clock):
    algo, room = _start_pulse(clock)
    algo._start.reading._cal_kept = {"heat": {"mode": "heat", "a_per_min": 0.05, "lag_s": 480.0, "b_per_min": 0.002,
                                              "pulses": [1, 2], "at_s": clock.mono}}
    room.tick()
    assert algo._start.calibration.in_progress           # the heating-rate readings agree: not enough to end it
    _confirm(algo)
    room.tick()
    cal = _calibration(algo)
    assert cal["result"] == RESULT_CONFIRMED and cal["state"] == "idle"
    assert cal["response_confirmed"] is True and cal["heating_rate_reading"] == "agree"
    assert cal["reading_a"] == 0.05 and cal["reading_b"] == 0.002 and cal["reading_lag_s"] == 480
    assert algo._start.pulse.active is False and algo._start.pulse.history[-1]["end_reason"] == "calibration ended"


def test_a_stop_ends_the_pulse_which_is_given_back_and_the_calibration_goes_on(clock):
    algo, room = _heating_pulse(clock)
    assert _calibration(algo)["pulses_done"] == 1
    room.run(5, mode=VThermHvacMode_OFF)
    assert algo._start.pulse.active is False and algo._start.pulse.history[-1]["end_reason"] == "thermostat stopped"
    assert algo._start.calibration.in_progress and _calibration(algo)["pulses_done"] == 0
    assert room.run(int(CALIBRATION_MAX_S / STEP_S), until=lambda: algo._start.pulse.state == "heat")
    assert _calibration(algo)["pulses_done"] == 1


def test_give_back_counts_only_for_a_calibration_in_progress_and_never_below_zero():
    cal = Calibration()
    cal.pulses = 2
    cal.give_back(1)
    assert cal.pulses == 2                       # none in progress
    cal.begin()
    cal.pulses = 1
    cal.give_back(3)
    assert cal.pulses == 0


def test_the_time_limit_of_48_hours_ends_the_calibration(clock):
    assert CALIBRATION_MAX_S == 48.0 * 3600.0
    algo, room = _start_pulse(clock)
    algo._start.calibration.start_s = clock.mono - CALIBRATION_MAX_S + 120.0
    room.tick()
    assert algo._start.calibration.in_progress
    room.tick()
    assert _calibration(algo)["result"] == RESULT_TIME_LIMIT and algo._start.pulse.active is False


def test_the_end_of_a_calibration_is_checked_during_a_guard_cut(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(5)
    algo.force_calibration()
    room.tick()
    algo._start.calibration.start_s = clock.mono - CALIBRATION_MAX_S
    algo.guards._guard_cut_active = True
    room.tick()
    assert algo.guards.guard_cut_active and _calibration(algo)["result"] == RESULT_TIME_LIMIT


def test_a_change_of_mode_cancels_the_calibration(clock):
    algo, room = _start_pulse(clock)
    room.run(1, mode=VThermHvacMode_COOL)
    cal = _calibration(algo)
    assert cal["result"] == RESULT_CANCELLED and cal["state"] == "idle" and cal["last_time"] is None


def test_a_learning_reset_cancels_the_calibration(clock):
    algo, _room = _start_pulse(clock)
    algo.reset_learning()
    assert algo._start.calibration.in_progress is False and _calibration(algo)["result"] == RESULT_CANCELLED
    assert algo._start.pulse.active is False


def test_pausing_the_learning_cancels_the_calibration(clock):
    algo, _room = _start_pulse(clock)
    algo.set_learning_enabled(False)
    assert algo._start.calibration.in_progress is False and _calibration(algo)["result"] == RESULT_CANCELLED


# -- persistence ----------------------------------------------------------------------------------------------------
def test_the_calibration_and_its_count_survive_a_restart_and_the_pulse_in_progress_counts(clock):
    algo, room = _heating_pulse(clock)
    state = json.loads(json.dumps(algo.save_state()))
    clock.advance(600.0)
    other = _learned(saved_state=state)
    cal = other._start.calibration
    assert cal.in_progress and cal.pulses == 1 and cal.mode == "heat"
    assert cal.start_s == pytest.approx(algo._start.calibration.start_s)
    assert other._start.pulse.active is False and other._start.pulse.count == 1
    assert other.get_published_diagnostics()["calibration"]["state"] == "waiting"


def test_a_saved_state_of_the_former_calibration_and_automatic_calibration_loads_without_a_calibration(clock):
    algo = _learned()
    state = json.loads(json.dumps(algo.save_state()))
    state["cal_state"] = {
        "last_calibration_time": 1_699_000_000.0, "calibration_state": "HeatUp", "calibration_start_time": 1_699_990_000.0,
        "force_calibration_requested": True, "calibration_mode": "heat", "calibration_pause_start": None,
        "calibration_pause_mode": None, "calibration_result": "Pending", "retry_count": 2,
    }
    state["ac_state"] = {"state": "triggered", "retry_count": 2, "model_degraded": True, "snapshot_ts": 1_699_000_000.0}
    other = _learned(saved_state=state)
    assert other._start.calibration.in_progress is False and other.phase == SmartPIPhase.STABLE
    cal = other.get_published_diagnostics()["calibration"]
    assert cal["state"] == "idle" and cal["result"] is None and cal["last_time"] is not None
    assert "autocalib" not in other.get_published_diagnostics()
    assert "cal_state" not in other.save_state() and "ac_state" not in other.save_state()


# -- limits of the calibration pulses --------------------------------------------------------------------------------
class _Est:
    """Dead-time estimator as the pulses read it."""

    def __init__(self, active=(None, False), history=()) -> None:
        self._active = active
        self.tin_history = list(history)
        self.heat_start_time = None
        self.state = "WAITING_HEAT_RESPONSE"
        self.last_outcome: dict = {}

    def active_deadtime(self, _mode):
        return self._active


def test_the_limits_follow_the_response_model_and_the_horizon_within_their_bounds():
    """theta 1200 s, tau_e 2400 s: effective dead time 2400 s, emitter lag 3600 s (the horizon in use)."""
    lim = pulse_limits({"theta_s": 1200.0, "tau_e_s": 2400.0}, VThermHvacMode_HEAT, 3600.0)
    assert lim.gap_s == 7200.0 and lim.rest_s == 3600.0 + CALIBRATION_REST_EXTRA_S
    assert lim.heat_max_s == 2.0 * (2400.0 + 3600.0) and lim.trough_lead_s == 2400.0
    short = pulse_limits(None, VThermHvacMode_HEAT, 0.0)       # no model: the lower bounds
    assert short.gap_s == CALIBRATION_GAP_MIN_S and short.heat_max_s == CALIBRATION_HEAT_MIN_S
    assert short.rest_s == CALIBRATION_REST_EXTRA_S and short.trough_lead_s == 0.0
    slow = pulse_limits({"theta_s": 3000.0, "tau_e_s": 12000.0}, VThermHvacMode_HEAT, 15000.0)
    assert slow.gap_s == CALIBRATION_GAP_MAX_S and slow.heat_max_s == CALIBRATION_STEP_MAX_S
    assert slow.rest_s == CALIBRATION_STEP_MAX_S


def test_the_limits_with_an_assumed_split_take_the_cautious_ends():
    """theta = S / 2: the fall is counted over 3 S / 4, the rest waits S."""
    lim = pulse_limits({"theta_s": 2000.0, "tau_e_s": 2000.0}, VThermHvacMode_HEAT, 4000.0)
    assert lim.trough_lead_s == 3000.0 and lim.rest_s == 4000.0 + CALIBRATION_REST_EXTRA_S
    assert lim.heat_max_s == 2.0 * (3000.0 + 4000.0)


def test_the_fall_rate_is_read_on_the_demand_side():
    falling = [(t * 60.0, 20.0 - 0.001 * t) for t in range(30)]    # 0.001 C/min
    assert fall_rate(falling, cooling=False) == pytest.approx(0.001 / 60.0)
    assert fall_rate(falling, cooling=True) == 0.0
    assert fall_rate([(0.0, 20.0)], cooling=False) == 0.0


def _limits(**kw) -> PulseLimits:
    base = dict(start_over_c=0.2, gap_s=3600.0, rest_s=1200.0, trough_lead_s=0.0, fall_c_per_s=0.0,
                heat_max_s=7200.0, depth_cap_c=0.8, step_max_s=CALIBRATION_STEP_MAX_S)
    base.update(kw)
    return PulseLimits(**base)


def _step(pulse: MeasurePulse, now: float, temp: float, est: _Est, limits: PulseLimits | None, calibration=True,
          learning_stage=False) -> None:
    pulse.update(now, TARGET, temp, VThermHvacMode_HEAT, cooling=False, heat_or_cool=True,
                 learning_stage=learning_stage, model_known=False,
                 dt_est=est, calibration=calibration, calibration_pulses_left=calibration,
                 limits=limits if calibration else None)


def test_a_calibration_pulse_may_start_past_the_setpoint_a_pulse_of_the_learning_stage_may_not():
    est = _Est()
    learning = MeasurePulse()
    _step(learning, 0.0, TARGET + 0.15, est, None, calibration=False, learning_stage=True)
    assert not learning.active
    pulse = MeasurePulse()
    _step(pulse, 0.0, TARGET + 0.25, est, _limits())
    assert not pulse.active                       # further than the window
    _step(pulse, 60.0, TARGET + 0.15, est, _limits())
    assert pulse.active and pulse.for_calibration


def test_a_calibration_pulse_waits_its_gap_after_the_previous_one():
    pulse = MeasurePulse()
    pulse._last_end_s = 0.0
    _step(pulse, 3000.0, TARGET, _Est(), _limits(gap_s=3600.0))
    assert not pulse.active
    _step(pulse, 3600.0, TARGET, _Est(), _limits(gap_s=3600.0))
    assert pulse.active


def test_the_rest_of_a_calibration_pulse_holds_the_free_running_window_or_ends_on_the_predicted_lowest_point():
    est = _Est()
    pulse = MeasurePulse()
    _step(pulse, 0.0, TARGET, est, _limits(rest_s=1500.0))
    _step(pulse, 1440.0, TARGET - 0.45, est, _limits(rest_s=1500.0))
    assert pulse.state == "rest"                  # 0.45 C under, no fall counted: the window goes on
    _step(pulse, 1500.0, TARGET - 0.45, est, _limits(rest_s=1500.0))
    assert pulse.state == "heat" and pulse.current["rest_end_reason"] == "time limit"
    falling = MeasurePulse()
    lim = _limits(rest_s=1500.0, trough_lead_s=1200.0, fall_c_per_s=0.2 / 1200.0)
    _step(falling, 0.0, TARGET, est, lim)
    _step(falling, 600.0, TARGET - 0.25, est, lim)
    assert falling.state == "rest"                # lowest point 0.45 C under
    _step(falling, 660.0, TARGET - 0.31, est, lim)
    assert falling.state == "heat" and falling.current["rest_end_reason"] == "room under the setpoint"


def _to_stop(pulse: MeasurePulse, est: _Est, lim: PulseLimits, stop_temp: float) -> None:
    _step(pulse, 0.0, TARGET, est, lim)
    _step(pulse, lim.rest_s, TARGET - 0.2, est, lim)
    assert pulse.state == "heat"
    est.heat_start_time = lim.rest_s              # the estimator armed its detection at that start
    _step(pulse, lim.rest_s + 60.0, TARGET - 0.3, est, lim)
    _step(pulse, lim.rest_s + lim.heat_max_s, stop_temp, est, lim)


def test_the_heating_step_of_a_calibration_pulse_ends_on_its_own_limit():
    est, lim = _Est(), _limits(heat_max_s=9000.0)
    pulse = MeasurePulse()
    _to_stop(pulse, est, lim, TARGET - 0.1)
    assert pulse.state == "stop" and pulse.current["heat_s"] == 9000.0


def test_the_regulation_takes_over_a_calibration_stop_only_once_the_room_goes_deeper_or_at_the_cap():
    est, lim = _Est(), _limits()
    pulse = MeasurePulse()
    _to_stop(pulse, est, lim, TARGET - 0.6)       # the heating ends 0.6 C under: the stop step runs
    assert pulse.state == "stop"
    now = lim.rest_s + lim.heat_max_s
    _step(pulse, now + 60.0, TARGET - 0.6, est, lim)
    assert pulse.state == "stop"
    _step(pulse, now + 120.0, TARGET - 0.61, est, lim)
    assert not pulse.active and pulse.history[-1]["end_reason"] == "room under the setpoint"
    capped = MeasurePulse()
    _to_stop(capped, est, lim, TARGET - 0.8)
    assert not capped.active and capped.history[-1]["end_reason"] == "room under the setpoint"


# -- correction of the model ------------------------------------------------------------------------------------------
def _modelled(start: str = "bootstrap", a: float = A_ROOM, b: float = B_ROOM, mode=VThermHvacMode_HEAT) -> SmartPI:
    """A learned thermostat whose model is ``a`` and ``b`` (``a`` signed by the mode)."""
    algo = _learned(start)
    est = algo.est
    sign = -1.0 if mode == VThermHvacMode_COOL else 1.0
    if mode == VThermHvacMode_COOL:
        est.ensure_hvac_mode(VThermHvacMode_COOL)
        est.learn_ok_count_a = 1
    est.a_meas_hist.clear()
    est.a_meas_hist.extend([sign * a] * 31)
    est.b_meas_hist.clear()
    est.b_meas_hist.extend([b] * 31)
    est._b_hat_hist.extend([b] * 5)
    est.a, est.b = sign * a, b
    est.learn_ok_count, est.learn_ok_count_b = 30, 5   # the feed-forward ramp is complete, b reliable
    algo._cycles_since_reset = 100
    if start == "bootstrap":
        est.start.own_b = True
    assert algo.phase == SmartPIPhase.STABLE
    return algo


def _agree(algo: SmartPI, clock: _Clock, room: _Room, a=A_ROOM, b=B_ROOM, lag=480.0, b_agree=True, mode="heat") -> None:
    """A calibration whose response is confirmed and whose two readings agree on ``a``, ``b`` and ``lag`` ends at the
    next calculation."""
    assert algo.force_calibration() is True
    room.tick(VThermHvacMode_COOL if mode == "cool" else None)
    algo._start.reading._cal_kept = {mode: {"mode": mode, "a_per_min": a, "lag_s": lag, "b_per_min": b,
                                            "b_agree": b_agree, "pulses": [1, 2], "at_s": clock.mono}}
    _confirm(algo, mode)
    room.tick(VThermHvacMode_COOL if mode == "cool" else None)
    assert _calibration(algo)["result"] == RESULT_CONFIRMED


def _no_own_heating_rate(algo: SmartPI, collected: list[float] | None = None) -> None:
    """The learning has not published its own heating rate: the value in force stands as a starting value, with the
    measures ``collected`` so far (none by default)."""
    est = algo.est
    est.a_meas_hist.clear()
    est._a_obs_hist.clear()
    est._a_hat_hist.clear()
    est.a_meas_hist.extend(collected or [])
    est.learn_ok_count_a = 0
    est.start.stand("a", est.a)


@pytest.mark.parametrize("start", ["bootstrap", "direct"])
def test_without_own_measures_a_heating_rate_more_than_30_percent_off_stands_until_the_learning_has_its_own(clock, start):
    algo = _modelled(start)
    room = _Room(algo, clock)
    room.run(5)
    _no_own_heating_rate(algo)
    ramp = algo.est.ramp_count
    _agree(algo, clock, room, a=0.08)
    cal = _calibration(algo)
    assert cal["corrected"] == ["heating rate"] and cal["in_force_a"] == A_ROOM and cal["reading_a"] == 0.08
    assert cal["heating_rate_decision"] == DECISION_STANDS
    assert algo.est.a == pytest.approx(0.08) and algo.est.start.standing("a") and algo.est.start.value("a") == 0.08
    assert len(algo.est.a_meas_hist) == 0 and algo.est.learn_ok_count_a == 0
    assert algo.est.ramp_count >= ramp            # a correction does not lower the ramp
    assert algo.phase == SmartPIPhase.STABLE


def test_the_measures_collected_before_the_first_publication_are_kept_and_must_confirm_the_reading(clock):
    algo = _modelled("direct")
    room = _Room(algo, clock)
    room.run(5)
    _no_own_heating_rate(algo, collected=[0.078, 0.079, 0.081])
    _agree(algo, clock, room, a=0.08)
    assert _calibration(algo)["heating_rate_decision"] == DECISION_STANDS
    assert list(algo.est.a_meas_hist) == [0.078, 0.079, 0.081] and algo.est.start.value("a") == 0.08
    other = _modelled("direct")
    room = _Room(other, clock)
    room.run(5)
    _no_own_heating_rate(other, collected=[0.05, 0.051, 0.049])
    clock.advance(CALIBRATION_MIN_INTERVAL_S)
    _agree(other, clock, room, a=0.08)
    assert _calibration(other)["heating_rate_decision"] == DECISION_NOT_CONFIRMED
    assert other.est.a == A_ROOM and list(other.est.a_meas_hist) == [0.05, 0.051, 0.049]


def test_a_reading_the_learnings_own_measures_do_not_confirm_changes_nothing(clock):
    """Two agreeing pulses of one disturbed day read half the heating rate of a settled learning: the value in force
    and its history stay, the reading is only published."""
    algo = _modelled(a=0.039)
    room = _Room(algo, clock)
    room.run(5)
    est = algo.est
    before = (est.a, list(est.a_meas_hist), est.learn_ok_count_a, est.a_drift.state)
    _agree(algo, clock, room, a=0.0186)
    cal = _calibration(algo)
    assert cal["heating_rate_decision"] == DECISION_NOT_CONFIRMED and cal["corrected"] == []
    assert cal["reading_a"] == 0.0186 and cal["in_force_a"] == 0.039
    assert (est.a, list(est.a_meas_hist), est.learn_ok_count_a, est.a_drift.state) == before
    assert not est.start.standing("a")


def test_a_reading_confirmed_by_the_learnings_own_measures_moves_the_learning_without_erasing_it(clock):
    """Drift candidates of the learning confirm the reading: they join the history, nothing is erased, no value is
    imposed, and the gate of the learning recenters on them so that the measures of the new regime are accepted."""
    fresh = _modelled()
    outlier = fresh.est._process_param_measure(name="a", value=0.077, history=fresh.est.a_meas_hist,
                                               drift_channel=fresh.est.a_drift, min_collect_count=5, allow_drift=True,
                                               seq=1)
    assert not outlier.accepted                   # without the calibration, a measure of the new regime is an outlier
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(5)
    est = algo.est
    old, count = list(est.a_meas_hist), est.learn_ok_count_a
    for seq in (101, 102, 103):
        est.a_drift.drift_buffer.append(DriftCandidate(value=0.075, seq=seq, side=1))
    est.a_drift.state = "DRIFT_SUSPECTED"
    _agree(algo, clock, room, a=0.08)
    cal = _calibration(algo)
    assert cal["heating_rate_decision"] == DECISION_MOVING and cal["corrected"] == []
    assert list(est.a_meas_hist) == (old + [0.075] * 3)[-31:]
    assert est.learn_ok_count_a == count + 3 and not est.start.standing("a")
    assert est.a == pytest.approx(A_ROOM)         # the weighted median of the history: nothing imposed yet
    assert est.a_drift.state == "RECENTERING" and est.a_drift.virtual_center == pytest.approx(0.075)
    delta = TARGET - T_EXT
    for _ in range(13):                           # measures of the new regime (a = 0.077) are accepted ...
        est.learn(0.077 - est.b * delta, 1.0, TARGET, T_EXT)
        assert est.diag_a_last_reason in ("ACCEPTED_BY_RECENTERING", "RECENTERING_FINISHED")
    assert est.a_drift.state == "NORMAL"          # ... until they hold the median of the history
    assert est.a == pytest.approx(0.077, abs=1e-6)
    assert list(est.a_meas_hist).count(A_ROOM) == 15   # the older history is still there
    est.learn(0.077 - est.b * delta, 1.0, TARGET, T_EXT)
    assert est.diag_a_last_reason == "NORMAL_ACCEPT"


def test_the_heating_rate_decision_reads_the_learnings_own_recent_measures():
    decide, confirming = calibration_module.heating_rate_decision, calibration_module.confirming_measures
    assert decide(False, True, True, 0) == DECISION_CLOSE
    assert decide(True, False, False, 0) == DECISION_STANDS
    assert decide(True, True, True, 2) == DECISION_NOT_CONFIRMED
    assert decide(True, True, True, 3) == DECISION_MOVING
    assert decide(True, True, False, 3) == DECISION_STANDS
    assert confirming([0.05] * 28 + [0.075] * 3, [], 0.08) == [0.075] * 3
    assert confirming([0.075] * 3 + [0.05] * 3, [0.07], 0.08) == [0.07]   # the last three accepted ones only
    assert confirming([-0.075] * 3, [], 0.08) == [-0.075] * 3              # cooling: signed measures, magnitudes compared


def test_a_heating_rate_within_30_percent_is_not_corrected(clock):
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(5)
    _agree(algo, clock, room, a=0.06)
    assert _calibration(algo)["corrected"] == [] and algo.est.a == A_ROOM and not algo.est.start.standing("a")
    assert _calibration(algo)["heating_rate_decision"] == DECISION_CLOSE
    assert _calibration(algo)["in_force_a"] == A_ROOM


def test_the_heating_rate_of_cooling_is_corrected_with_its_sign(clock):
    algo = _modelled(mode=VThermHvacMode_COOL)
    room = _Room(algo, clock)
    room.mode = VThermHvacMode_COOL
    room.run(5)
    _no_own_heating_rate(algo)
    _agree(algo, clock, room, a=0.08, mode="cool")
    assert _calibration(algo)["corrected"] == ["heating rate"] and algo.est.a == pytest.approx(-0.08)


def test_with_its_switch_the_loss_coefficient_is_corrected_only_when_both_readings_agree_on_it(clock, monkeypatch):
    monkeypatch.setattr(calibration_module, "CALIBRATION_CORRECT_B", True)
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(5)
    _agree(algo, clock, room, b=2.0 * B_ROOM, b_agree=False)
    assert _calibration(algo)["corrected"] == [] and algo.est.b == B_ROOM
    clock.advance(CALIBRATION_MIN_INTERVAL_S)
    _agree(algo, clock, room, b=2.0 * B_ROOM)
    assert _calibration(algo)["corrected"] == ["loss coefficient"] and _calibration(algo)["in_force_b"] == B_ROOM
    est = algo.est
    assert est.b == 2.0 * B_ROOM and est.start.standing("b") and not est.start.own_b
    assert len(est.b_meas_hist) == 0 and len(est._b_hat_hist) == 0
    room.run(5)
    assert algo.phase == SmartPIPhase.STABLE      # the bootstrap start does not go back to its learning stage


def test_the_loss_coefficient_is_read_and_published_but_not_corrected(clock):
    assert calibration_module.CALIBRATION_CORRECT_B is False
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(5)
    _no_own_heating_rate(algo)
    _agree(algo, clock, room, a=0.08, b=2.0 * B_ROOM)
    cal = _calibration(algo)
    assert cal["corrected"] == ["heating rate"] and algo.est.b == B_ROOM and not algo.est.start.standing("b")
    assert cal["reading_b"] == round(2.0 * B_ROOM, 6) and cal["in_force_b"] == B_ROOM


def test_the_emitter_lag_of_the_reading_is_published_not_corrected_by_the_calibration(clock):
    """The emitter lag is corrected by the response model's own rule on the calibration events, not here."""
    for start in ("bootstrap", "direct"):
        algo = _modelled(start)
        room = _Room(algo, clock)
        room.run(5)
        horizon = algo.anticipation_horizon(VThermHvacMode_HEAT)
        _agree(algo, clock, room, lag=3.0 * horizon.seconds)
        room.tick()
        cal = _calibration(algo)
        assert cal["in_force_lag_s"] == round(horizon.seconds)
        assert cal["reading_lag_s"] == round(3.0 * horizon.seconds)
        assert cal["corrected"] == []
        assert algo.anticipation_horizon(VThermHvacMode_HEAT) == horizon


def test_the_command_stays_continuous_at_a_correction(clock):
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(360)                                 # the PI settles with its feed-forward
    _no_own_heating_rate(algo)
    before = algo.on_percent
    ff_before = algo._last_ff_result.u_ff1
    _agree(algo, clock, room, a=0.08)
    ff_after = algo._last_ff_result.u_ff1
    assert abs(ff_after - ff_before) > 0.02       # the learned holding power stepped ...
    assert algo._ff_step.last_delta == pytest.approx(ff_after - ff_before, abs=2e-3)   # ... into the integral
    assert abs(algo.on_percent - before) <= 0.02  # the command moves by 2 points at most


def test_corrected_values_survive_a_restart(clock, monkeypatch):
    monkeypatch.setattr(calibration_module, "CALIBRATION_CORRECT_B", True)
    algo = _modelled("bootstrap")
    room = _Room(algo, clock)
    room.run(5)
    assert not algo.est.start.handed              # nothing was handed over by the readings of the start
    _no_own_heating_rate(algo)
    _agree(algo, clock, room, a=0.08, b=2.0 * B_ROOM)
    state = json.loads(json.dumps(algo.save_state()))
    other = _learned(saved_state=state)
    est = other.est
    assert est.start.standing("a") and est.start.value("a") == pytest.approx(0.08) and est.a == pytest.approx(0.08)
    assert est.start.standing("b") and est.b == 2.0 * B_ROOM and est.start.corrected == {"a", "b"}
    cal = other.get_published_diagnostics()["calibration"]
    assert cal["corrected"] == ["heating rate", "loss coefficient"] and cal["in_force_a"] == A_ROOM
    assert cal["heating_rate_decision"] == DECISION_STANDS and cal["last_request"] == REQUEST_STARTED


def test_a_learning_reset_drops_the_corrections(clock):
    algo = _modelled("direct")
    room = _Room(algo, clock)
    room.run(5)
    _no_own_heating_rate(algo)
    _agree(algo, clock, room, a=0.08, lag=2400.0)
    assert algo.est.start.standing("a")
    algo.reset_learning()
    assert not algo.est.start.standing("a")


def test_the_threshold_is_relative_to_the_reading():
    """A heating rate in force 34 % over the reading is corrected, although it is only 25 % off the value in force."""
    reading = {"a_per_min": 0.0331, "b_per_min": None, "lag_s": 300.0, "b_agree": False}
    in_force = {"a": 0.0443, "b": 0.0007, "lag_s": 300.0}
    assert "a" in calibration_module.corrections(reading, in_force)
    in_force["a"] = 0.0420   # 27 % over the reading: left as it is
    assert "a" not in calibration_module.corrections(reading, in_force)


# -- the end of a calibration, the learning and the integral around its pulses ------------------------------------------
def _cal_heating(clock, a: float = A_ROOM) -> tuple[SmartPI, _Room]:
    """A learned model (``a`` in force) whose calibration pulse is in its heating step."""
    algo = _modelled(a=a)
    room = _Room(algo, clock)
    room.run(240)
    algo.force_calibration()
    assert room.run(900, until=lambda: algo._start.pulse.for_calibration and algo._start.pulse.state == "heat")
    return algo, room


def _keep(algo: SmartPI, clock: _Clock, a: float) -> None:
    """The response of the calibration is confirmed and its readings agree on ``a``."""
    algo._start.reading._cal_kept = {"heat": {"mode": "heat", "a_per_min": a, "lag_s": 480.0, "b_per_min": B_ROOM,
                                              "b_agree": True, "pulses": [1, 2], "at_s": clock.mono}}
    _confirm(algo)


def test_an_end_during_the_heating_step_lets_the_pulse_stop_and_the_calibration_ends_with_it(clock):
    algo, room = _cal_heating(clock)
    _no_own_heating_rate(algo)
    _keep(algo, clock, 0.08)
    room.tick()
    pulse = algo._start.pulse
    assert pulse.for_calibration and pulse.state == "stop" and pulse.current["heat_end_reason"] == "calibration ended"
    assert algo._start.calibration.in_progress and algo.est.a == A_ROOM      # nothing corrected yet
    while pulse.for_calibration:
        room.tick()
        assert algo._start.calibration.in_progress == pulse.for_calibration
    ended = pulse.history[-1]
    assert ended["end_reason"] != "calibration ended" and ended["end_s"] == clock.mono   # its own stop rules
    cal = _calibration(algo)
    assert cal["result"] == RESULT_CONFIRMED and cal["corrected"] == ["heating rate"] and algo.est.a == pytest.approx(0.08)
    assert algo.phase == SmartPIPhase.STABLE


def test_a_cancellation_during_the_heating_step_ends_the_pulse_at_once(clock):
    algo, room = _cal_heating(clock)
    room.run(1, mode=VThermHvacMode_COOL)
    assert not algo._start.pulse.active and _calibration(algo)["result"] == RESULT_CANCELLED


def test_no_heating_rate_is_measured_while_a_calibration_is_in_progress(clock):
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(5)
    est = algo.est
    assert est.calibrating is False
    algo.force_calibration()
    room.tick()
    assert est.calibrating is True
    measures, b_count = list(est.a_meas_hist), est.learn_ok_count_b
    est.learn(0.02, 1.0, TARGET, T_EXT)                  # a heating window: no a measure
    assert est.learn_last_reason == "skip: calibration in progress" and list(est.a_meas_hist) == measures
    est.learn(-0.0003 * (TARGET - T_EXT), 0.0, TARGET, T_EXT)   # a passive window: b goes on
    assert est.learn_last_reason != "skip: calibration in progress" and est.learn_ok_count_b == b_count + 1
    _keep(algo, clock, A_ROOM)
    room.tick()
    assert not algo._start.calibration.in_progress and est.calibrating is False


def test_the_integral_is_held_after_a_calibration_pulse_until_the_room_reaches_the_setpoint(clock):
    algo, room = _cal_heating(clock)
    assert room.run(600, until=lambda: algo._start.pulse.state == "stop")
    room.temp = TARGET - 0.7                     # the room falls under the setpoint: the regulation takes over
    room.tick()
    assert not algo._start.pulse.active and algo._start.pulse.history[-1]["end_reason"] == "room under the setpoint"
    for _ in range(30):                          # the room stays under (the dead-time hold comes first)
        room.temp = TARGET - 0.7
        room.tick()
        if algo.ctl.last_integral_hold_source != "deadtime":
            break
    assert algo._start.recovering and algo.ctl.last_integral_hold_source == "calibration_recovery"
    assert algo.get_published_diagnostics()["temperature"]["integral_hold_source"] == "calibration_recovery"
    held = algo.Ki * algo.integral
    room.temp = TARGET - 0.7
    room.tick()
    assert algo.Ki * algo.integral == pytest.approx(held)
    room.temp = TARGET + 0.05                    # the setpoint is reached: the integral runs again
    room.tick()
    assert not algo._start.recovering and algo.ctl.last_integral_hold_source != "calibration_recovery"


def _correction_away_from_the_setpoint(clock, corrected: bool) -> dict:
    """Terms of the command at the calculation where a calibration corrects ``a`` with the room 0.6 C under the
    setpoint (no calibration pulse starts); without the correction (``corrected`` False) the same calculations."""
    clock.mono, clock.wall = 100_000.0, 1_700_000_000.0
    algo = _modelled()
    room = _Room(algo, clock)
    room.run(360)
    room.temp -= 0.6
    room.run(3)
    _no_own_heating_rate(algo)
    algo.force_calibration()
    room.tick()
    if corrected:
        _keep(algo, clock, 0.08)
    room.tick()
    assert _calibration(algo)["corrected"] == (["heating rate"] if corrected else []) and algo.error > 0.3
    ctl = algo.ctl
    return {"u_ff": ctl.u_ff, "u_pi": ctl.u_pi, "u_p": ctl.u_p, "ki_i": algo.Ki * ctl.integral, "kp": algo.Kp,
            "ki": algo.Ki, "error": algo.error}


def test_the_feedforward_step_of_a_correction_goes_into_the_integral_and_the_kp_change_does_not(clock):
    without = _correction_away_from_the_setpoint(clock, False)
    after = _correction_away_from_the_setpoint(clock, True)
    assert abs(after["kp"] - without["kp"]) > 0.1 * without["kp"]       # the correction changes Kp
    ff_step = after["u_ff"] - without["u_ff"]
    assert abs(ff_step) > 0.02
    # the feed-forward step is moved into the integral: feed-forward + integral term does not move
    assert abs((after["u_ff"] + after["ki_i"]) - (without["u_ff"] + without["ki_i"])) <= 0.005
    # the Kp change x error is not: the command follows the change of the proportional term
    assert abs((after["u_ff"] + after["u_pi"]) - (without["u_ff"] + without["u_pi"])
               - (after["u_p"] - without["u_p"])) <= 0.005


# -- heating cuts: the pulses of a calibration under a heating-unavailable entity --------------------------------------
_CUT_ENTITY = "binary_sensor.heating_cut"
_HOUR, _DAY = 3600.0, 86400.0


class _Cut:
    """The heating-unavailable entity of a burner that locks out for ``length_s`` at the start of every ``period_s`` of
    the wall clock (never when ``period_s`` is 0), and during each ``[start, end)`` wall window of ``windows``;
    ``forced`` holds it on."""

    def __init__(self, clock: _Clock, period_s: float = 0.0, length_s: float = 0.0) -> None:
        self.clock, self.period_s, self.length_s, self.forced = clock, period_s, length_s, False
        self.windows: list[tuple[float, float]] = []

    def on_at(self, wall: float) -> bool:
        return (self.forced or any(a <= wall < b for a, b in self.windows)
                or (self.period_s > 0.0 and wall % self.period_s < self.length_s))

    def on(self) -> bool:
        return self.on_at(self.clock.wall)

    def get(self, entity_id: str):
        from types import SimpleNamespace

        return SimpleNamespace(state="on" if self.on() else "off")

    def past(self, days: float = 3.0) -> list[list[float]]:
        """The cuts of the last ``days`` that are over, as the heating cut log keeps them."""
        if self.period_s <= 0.0:
            return []
        wall, cuts = self.clock.wall, []
        start = (int((wall - days * _DAY) // self.period_s) + 1) * self.period_s
        while start + self.length_s <= wall:
            cuts.append([start, start + self.length_s])
            start += self.period_s
        return cuts


def _cut_room(clock: _Clock, period_s: float = 1200.0, length_s: float = 120.0,
              heat_flows: bool = False) -> tuple[SmartPI, _Room, _Cut]:
    """A learned thermostat whose configuration holds a heating-unavailable entity driven by ``_Cut``. The room gets no
    heat while the entity is on, unless ``heat_flows`` (a lockout with the pump circulating warm water)."""
    from custom_components.vtherm_smartpi.const import CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY

    algo, cut, hass = _learned(), _Cut(clock, period_s, length_s), MagicMock()
    hass.states.get = cut.get
    algo.learning_block.configure(hass, {CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY: _CUT_ENTITY})
    room = _Room(algo, clock)
    room.cut, room.cut_stops_heat = cut, not heat_flows
    return algo, room, cut


def _remember_cuts(algo: SmartPI, clock: _Clock, cut: _Cut, days: float = 3.0) -> None:
    """The heating cut log holds the cuts of the last ``days`` (and covers them)."""
    log = algo._start.cuts
    log.cuts = cut.past(days)
    log.since = clock.wall - days * _DAY


def _remember_long_cuts(algo: SmartPI, clock: _Clock, length_s: float = 2.0 * _HOUR) -> None:
    """The log holds a long cut in the hours looked at of each of the two previous days (and covers them)."""
    log = algo._start.cuts
    log.cuts = [[clock.wall - d * _DAY + 600.0, clock.wall - d * _DAY + 600.0 + length_s] for d in (2, 1)]
    log.since = clock.wall - 3.0 * _DAY


def test_a_requested_calibration_starts_its_pulses_by_day_with_brief_recurring_cuts(clock):
    algo, room, cut = _cut_room(clock)                  # 2 minutes of lockout every 20 minutes, all day
    room.run(240)
    _remember_cuts(algo, clock, cut)
    assert algo.force_calibration() is True
    assert room.run(30, until=lambda: algo._start.pulse.for_calibration) is True
    assert room.run(300, until=lambda: algo._start.pulse.state == "heat") is True
    assert _calibration(algo)["pulses_done"] == 1 and algo._start.pulse.calibration_heated == 1
    assert any(state == "heat" and power == 1.0 for _, state, power in room.trace)


def test_the_second_and_later_pulses_of_a_calibration_start_under_brief_recurring_cuts(clock):
    algo, room, cut = _cut_room(clock, period_s=0.0)    # the first pulse runs with no cut at all
    room.run(240)
    assert algo.force_calibration() is True
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
    assert room.run(600, until=lambda: not algo._start.pulse.active)
    assert algo._start.calibration.in_progress and _calibration(algo)["pulses_done"] == 1
    cut.period_s, cut.length_s = 1200.0, 120.0           # the burner now cuts every 20 minutes, as on the days before
    _remember_cuts(algo, clock, cut)
    assert room.run(12 * 60, until=lambda: algo._start.pulse.for_calibration) is True
    assert algo._start.calibration.in_progress and _calibration(algo)["result"] != RESULT_TIME_LIMIT


def test_a_heat_step_that_begins_in_a_real_cut_arms_at_the_return_of_the_heat_and_counts_as_an_attempt(clock):
    algo, room, cut = _cut_room(clock, period_s=0.0)
    room.run(240)
    assert algo.force_calibration() is True
    cut.forced = True                                    # a cut that lasts, from the request on
    assert room.run(600, until=lambda: algo._start.pulse.state == "heat") is True
    pulse = algo._start.pulse
    assert pulse.calibration_heated == 1 and not pulse._cur.get("armed")    # counted, not delivering: not armed
    room.run(60)
    assert pulse.state == "heat" and not pulse._cur.get("armed")
    cut.forced = False                                   # the heat returns
    assert room.run(30, until=lambda: pulse._cur is not None and bool(pulse._cur.get("armed"))) is True
    assert pulse.calibration_heated == 1


def test_a_long_daily_cut_still_holds_the_pulses_back_up_to_the_time_limit_and_says_why(clock):
    algo, room, cut = _cut_room(clock, period_s=0.0)
    room.run(240)
    _remember_long_cuts(algo, clock)
    assert algo.force_calibration() is True
    room.run(10)
    assert algo._start.calibration.in_progress and not algo._start.pulse.active and algo._start.calibration.pulses == 0
    assert _calibration(algo)["waiting_reason"] == "heating cut expected"
    algo._start.calibration.start_s = clock.mono - CALIBRATION_MAX_S + 120.0
    room.run(3)
    cal = _calibration(algo)
    assert cal["result"] == RESULT_TIME_LIMIT and cal["pulses_done"] == 0 and cal["waiting_reason"] is None
    report = algo._start.take_report()
    assert report["result"] == RESULT_TIME_LIMIT and report["pulses"] == 0
    assert report["waiting_reason"] == "heating cut expected"


def test_without_the_entity_nothing_is_logged_and_the_calibration_runs_as_with_an_entity_that_never_cuts(clock):
    runs = []
    for configured in (False, True):
        clock.mono, clock.wall = 100_000.0, 1_700_000_000.0
        if configured:
            algo, room, _cut = _cut_room(clock, period_s=0.0)
        else:
            algo = _learned()
            room = _Room(algo, clock)
        room.run(240)
        assert algo.force_calibration() is True
        assert room.run(600, until=lambda: algo._start.pulse.for_calibration)
        room.run(200)
        assert algo._start.cuts.cuts == []
        runs.append(([(state, round(power, 6)) for _, state, power in room.trace], _calibration(algo)["pulses_done"]))
    assert runs[0] == runs[1]


def test_the_waiting_reason_follows_the_wait_of_the_calibration(clock):
    algo, room, _cut = _cut_room(clock, period_s=0.0)
    assert _calibration(algo)["waiting_reason"] is None                   # no calibration
    room.run(240)
    assert _calibration(algo)["waiting_reason"] is None
    _remember_long_cuts(algo, clock)
    assert algo.force_calibration() is True
    room.tick()
    assert _calibration(algo)["waiting_reason"] == "heating cut expected" and not algo._start.pulse.active
    algo._start.cuts.cuts = []                                            # no cut expected any more
    assert room.run(30, until=lambda: algo._start.pulse.for_calibration) is True
    assert algo._start.pulse.state == "rest" and _calibration(algo)["waiting_reason"] is None
    assert room.run(300, until=lambda: algo._start.pulse.state == "heat") is True
    assert _calibration(algo)["waiting_reason"] is None
    assert room.run(300, until=lambda: not algo._start.pulse.active) is True
    assert algo._start.calibration.in_progress                            # waiting for the next pulse
    assert _calibration(algo)["waiting_reason"] == "pulse start conditions"
    algo.set_learning_enabled(False)                                      # cancelled: nothing waits any more
    room.tick()
    assert _calibration(algo)["state"] == "idle" and _calibration(algo)["waiting_reason"] is None


def test_a_calibration_with_no_pulse_left_to_start_only_waits_for_its_readings(clock):
    algo, room, _cut = _cut_room(clock, period_s=0.0)
    room.run(240)
    _remember_long_cuts(algo, clock)
    assert algo.force_calibration() is True
    room.tick()
    assert _calibration(algo)["waiting_reason"] == "heating cut expected"
    start = algo._start
    start.calibration.pulses = PULSE_MAX_COUNT                            # none left to start
    assert start._wait_reason(False, start._calibration_pulses_left(True)) is None
    start._start_obstacle = None
    assert start._wait_reason(False, False) is None                       # not the start rules of the pulse either
    assert start._wait_reason(True, False) == "learning blocked"
    start.calibration.pulses = 0
    assert start._wait_reason(False, start._calibration_pulses_left(True)) == "pulse start conditions"


def test_the_waiting_reason_of_a_previous_calibration_is_not_kept_by_the_next(clock):
    algo, room, _cut = _cut_room(clock, period_s=0.0)
    room.run(240)
    algo._start.waiting_reason = "heating cut expected"                   # left by an earlier calibration
    assert algo.force_calibration() is True
    assert algo._start.waiting_reason is None
    algo._start.waiting_reason = "heating cut expected"
    algo._start.cancel_calibration(report=False)                          # a reset gives no end report
    assert algo._start.waiting_reason is None


def test_a_calibration_waiting_for_the_end_of_a_learning_block_says_so(clock):
    from types import SimpleNamespace

    from custom_components.vtherm_smartpi.const import CONF_SMART_PI_DISTURBANCE_ENTITY

    algo, room, _cut = _cut_room(clock, period_s=0.0)
    room.run(240)
    hass = MagicMock()
    hass.states.get = lambda entity_id: SimpleNamespace(state="on")
    algo.learning_block.configure(hass, {CONF_SMART_PI_DISTURBANCE_ENTITY: "binary_sensor.disturbance"})
    assert algo.force_calibration() is True
    room.run(10)
    assert algo._start.calibration.in_progress and not algo._start.pulse.active
    assert _calibration(algo)["waiting_reason"] == "learning blocked"


# -- a requested calibration under brief recurring cuts, by the room that gets no heat in them or keeps it --------------
_DAYLIGHT = 1_768_478_400.0       # 2026-01-15 12:00 UTC: a requested calibration does not care, the day is the point


def _requested_under_cuts(clock: _Clock, heat_flows: bool) -> tuple[SmartPI, _Room, int]:
    """Request a calibration by day with 2 minutes of lockout every 20 minutes, run it to its end."""
    clock.wall = _DAYLIGHT - 4 * 3600.0
    algo, room, cut = _cut_room(clock, heat_flows=heat_flows)
    room.run(240)
    _remember_cuts(algo, clock, cut)
    assert algo.force_calibration() is True
    ticks = 0
    while algo._start.calibration.in_progress and ticks < CALIBRATION_MAX_S / STEP_S:
        room.tick()
        ticks += 1
    assert not algo._start.calibration.in_progress
    return algo, room, ticks


def _calibration_pulses(algo: SmartPI) -> list[dict]:
    return [p for p in algo._start.pulse.history if p["calibration"]]


def test_a_requested_calibration_by_day_under_brief_cuts_with_no_heat_in_them_reads_the_room(clock):
    algo, _room, _ticks = _requested_under_cuts(clock, heat_flows=False)
    cal, pulses = _calibration(algo), _calibration_pulses(algo)
    assert 1 <= cal["pulses_done"] <= PULSE_MAX_COUNT and pulses
    assert any(p["armed"] and p["heat_s"] and p["end_reason"] == "peak" for p in pulses)       # the pulses start and heat
    assert cal["reading_a"] == pytest.approx(A_ROOM, rel=0.3)                                  # truth of the double
    assert cal["reading_lag_s"] == pytest.approx(60.0 * LAG_MIN, rel=0.3)
    assert cal["result"] in (RESULT_CONFIRMED, RESULT_PULSES_DONE)


def test_a_requested_calibration_by_day_under_brief_cuts_with_no_heat_in_them_confirms_the_response(clock):
    algo, _room, _ticks = _requested_under_cuts(clock, heat_flows=False)
    cal = _calibration(algo)
    assert cal["result"] == RESULT_CONFIRMED and cal["response_confirmed"] is True
    assert all(p["end_reason"] != "not armed" for p in _calibration_pulses(algo))
    assert cal["reading_a"] == pytest.approx(A_ROOM, rel=0.3)
    assert cal["reading_lag_s"] == pytest.approx(60.0 * LAG_MIN, rel=0.3)


def test_lockout_with_circulation_the_pulses_of_a_requested_calibration_start_and_heat(clock):
    """The heat keeps flowing during the 2 minute cuts: the cut log says zero delivered power, the room gets heat."""
    algo, _room, _ticks = _requested_under_cuts(clock, heat_flows=True)
    cal, pulses = _calibration(algo), _calibration_pulses(algo)
    assert 1 <= cal["pulses_done"] <= PULSE_MAX_COUNT and len(pulses) == cal["pulses_done"]
    assert all(p["armed"] and p["heat_s"] for p in pulses)                    # every heat step armed and heated
    assert all(p["end_reason"] != "not armed" for p in pulses)
    assert cal["result"] in (RESULT_CONFIRMED, RESULT_PULSES_DONE) and cal["interruptions"] == []
    if cal["reading_a"] is not None:                                          # when a reading is published it is right
        assert cal["reading_a"] == pytest.approx(A_ROOM, rel=0.3)


def test_a_heat_step_that_begins_inside_a_real_cut_of_15_minutes_arms_when_the_heat_returns(clock):
    def build() -> tuple[SmartPI, _Room, _Cut]:
        clock.mono, clock.wall = 100_000.0, _DAYLIGHT - 4 * 3600.0
        algo, room, cut = _cut_room(clock, period_s=0.0)
        room.run(240)
        assert algo.force_calibration() is True
        return algo, room, cut

    algo, room, _cut = build()                           # without cut: when the heat step begins
    assert room.run(600, until=lambda: algo._start.pulse.state == "heat") is True
    entry = clock.wall
    algo, room, cut = build()
    cut.windows = [(entry - 3 * 60.0, entry + 12 * 60.0)]    # 15 minutes of lockout, the heat step begins inside
    assert room.run(600, until=lambda: algo._start.pulse.state == "heat") is True
    pulse = algo._start.pulse
    assert cut.on() and not pulse._cur.get("armed") and pulse.calibration_heated == 1
    assert room.run(60, until=lambda: bool(pulse._cur.get("armed"))) is True
    assert not cut.on() and clock.wall >= entry + 12 * 60.0 - STEP_S
    assert pulse.calibration_heated == 1 and pulse.state == "heat"
