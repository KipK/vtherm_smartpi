"""Measurement pulses until something is kept (the direct start), the service during the learning stage and the automatic
calibration of a mode whose learning stage ended with no values kept by the start readings."""

from __future__ import annotations

import json
from unittest.mock import MagicMock

import pytest

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.auto_calibration import (
    AUTO_CALIBRATION_ATTEMPTS,
    AUTO_CALIBRATION_RETRY_S,
    AutoCalibration,
)
from custom_components.vtherm_smartpi.smartpi.calibration import (
    CALIBRATION_START_OVER_C,
    REQUEST_IN_PROGRESS,
    REQUEST_LEARNING_STAGE,
    REQUEST_OFF,
    REQUEST_PAUSED,
    REQUEST_PULSE_STARTED,
    RESULT_CONFIRMED,
)
from custom_components.vtherm_smartpi.smartpi.measure_event import MODE_HEAT, SOURCE_PULSE, SOURCE_REGULATION
from custom_components.vtherm_smartpi.smartpi.measure_pulse import (
    PULSE_EXTRA_GAP_S,
    PULSE_MAX_COUNT,
    PULSE_HEAT_OVER_C,
    PULSE_MIN_GAP_S,
    PULSE_REST_MAX_S,
    PULSE_RESTART_WAIT_S,
    PULSE_START_UNDER_C,
    MeasurePulse,
)

from .test_pulse_timing import DAY_S, NIGHT, NOON, POSITION, H, _auto, _prime
from .test_smartpi_measure_event import _Rig
from .test_smartpi_calibration import TARGET, _calibration, _learned, clock  # noqa: F401

KEPT = {"mode": "heat", "a_per_min": 0.08, "lag_s": 300.0, "b_per_min": 0.0004, "pulses": [1, 2], "at_s": 0.0}


def _direct() -> SmartPI:
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="SP",
                   learning_start="direct")
    algo.est.ensure_hvac_mode(VThermHvacMode_HEAT)
    return algo


def _look(algo: SmartPI, now: float, temp: float = TARGET - 0.1, mode=VThermHvacMode_HEAT) -> None:
    algo._start.advance(now, TARGET, temp, mode, 0.0)


def _end(pulse: MeasurePulse, now: float) -> None:
    """End the pulse in progress after it has heated (a pulse that never heated does not count)."""
    pulse._enter_heat(now, "test", TARGET)
    pulse.interrupt(now, "test")


def _three_pulses(algo: SmartPI, now: float) -> float:
    """The first three pulses, each ended at once; the time of the end of the last."""
    for _ in range(PULSE_MAX_COUNT):
        _look(algo, now)
        assert algo._start.pulse.active
        _end(algo._start.pulse, now)
        now += PULSE_MIN_GAP_S + 1.0
    return now - PULSE_MIN_GAP_S - 1.0


# -- the pulses beyond the first three ------------------------------------------------------------------------------
def test_the_first_three_pulses_keep_the_six_hour_gap(clock):
    algo = _direct()
    start = algo._start
    _look(algo, 1000.0)
    _end(start.pulse, 1000.0)
    _look(algo, 1000.0 + PULSE_MIN_GAP_S - 1.0)
    assert not start.pulse.active
    _look(algo, 1000.0 + PULSE_MIN_GAP_S)
    assert start.pulse.active and start.pulse.count_for("heat") == 2
    assert start.event_requested() is False              # a pulse of the learning stage keeps the daylight rule


def test_the_fourth_pulse_waits_twenty_hours_after_the_end_of_the_third(clock):
    algo = _direct()
    start = algo._start
    end = _three_pulses(algo, 1000.0)
    assert start.pulse.count_for("heat") == PULSE_MAX_COUNT
    assert PULSE_EXTRA_GAP_S == AUTO_CALIBRATION_RETRY_S > PULSE_MIN_GAP_S
    _look(algo, end + PULSE_MIN_GAP_S + 1.0)
    assert not start.pulse.active
    _look(algo, end + PULSE_EXTRA_GAP_S - 1.0)
    assert not start.pulse.active
    _look(algo, end + PULSE_EXTRA_GAP_S)
    assert start.pulse.active and start.pulse.count_for("heat") == PULSE_MAX_COUNT + 1
    _end(start.pulse, end + PULSE_EXTRA_GAP_S)
    _look(algo, end + 2 * PULSE_EXTRA_GAP_S - 1.0)
    assert not start.pulse.active                        # one per 20 hours, counted from the end of the previous one
    _look(algo, end + 2 * PULSE_EXTRA_GAP_S)
    assert start.pulse.active and start.pulse.count_for("heat") == PULSE_MAX_COUNT + 2


def _extra_pulse() -> tuple[MeasurePulse, MagicMock]:
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    pulse._count, pulse._mode_counts, pulse._last_end_s = 3, {"heat": 3}, 0.0
    return pulse, dt


def _update_extra(pulse: MeasurePulse, dt: MagicMock, now: float = PULSE_EXTRA_GAP_S + 1.0, **kwargs) -> None:
    args = dict(cooling=False, heat_or_cool=True, learning_stage=True, model_known=False, dt_est=dt)
    pulse.update(now, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, **{**args, **kwargs})


def test_an_extra_pulse_needs_the_learning_stage_and_the_timing_rule():
    pulse, dt = _extra_pulse()
    _update_extra(pulse, dt, readings_pending=True, learning_stage=False)   # the stage ended
    assert not pulse.active
    _update_extra(pulse, dt, readings_pending=True, start_allowed=False)    # the caller's timing rule
    assert not pulse.active
    _update_extra(pulse, dt, readings_pending=True, now=PULSE_EXTRA_GAP_S - 1.0)   # 20 h after the end of the previous one
    assert not pulse.active
    _update_extra(pulse, dt, readings_pending=True)
    assert pulse.active and pulse.count_for("heat") == 4


def test_the_pulses_beyond_three_go_on_while_values_are_kept_but_the_model_is_not_published():
    pulse, dt = _extra_pulse()
    _update_extra(pulse, dt, readings_pending=False, model_known=False)
    assert pulse.active and pulse.count_for("heat") == 4
    _end(pulse, PULSE_EXTRA_GAP_S + 1.0)
    end = PULSE_EXTRA_GAP_S + 1.0
    _update_extra(pulse, dt, end + PULSE_EXTRA_GAP_S - 1.0, readings_pending=False)
    assert not pulse.active                              # the 20 hours gap holds
    _update_extra(pulse, dt, end + PULSE_EXTRA_GAP_S, readings_pending=False)
    assert pulse.active and pulse.count_for("heat") == 5


def test_the_pulses_beyond_three_stop_when_values_are_kept_and_the_model_is_published():
    pulse, dt = _extra_pulse()
    _update_extra(pulse, dt, readings_pending=False, model_known=True)
    assert not pulse.active
    _update_extra(pulse, dt, readings_pending=True, model_known=True)   # no values kept yet: they go on
    assert pulse.active


def test_the_first_three_pulses_go_on_while_the_model_is_not_published_even_with_values_kept():
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    pulse.update(0.0, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, False, True, True, False, dt, readings_pending=False)
    assert pulse.active                                  # the same rule as the later ones


def test_the_pulses_beyond_the_first_three_wait_for_the_quiet_window_when_the_position_is_known(clock):
    algo = _direct()
    start = algo._start
    end = _three_pulses(algo, 1000.0)
    start.model_reading.position = POSITION
    now = end + PULSE_EXTRA_GAP_S
    clock.wall = NOON
    algo._start.auto.staged["heat"] = clock.wall   # the test moves the wall clock, not the stage
    start.setpoints.load({"since": NOON - 0.1 * DAY_S, "changes": [], "target": TARGET, "mode": "heat", "seen": NOON})
    _look(algo, now)
    assert not start.pulse.active                        # daylight
    clock.wall = NIGHT
    algo._start.auto.staged["heat"] = clock.wall   # the test moves the wall clock, not the stage
    start.setpoints.load({"since": NIGHT - 0.1 * DAY_S, "changes": [NIGHT - 0.5 * H], "target": TARGET, "mode": "heat",
                          "seen": NIGHT})
    _look(algo, now)
    assert not start.pulse.active                        # the setpoint just moved
    start.setpoints.changes = []
    _look(algo, now)
    assert start.pulse.active                            # dark, stable, and no two-day history needed


def test_without_a_home_position_the_extra_pulses_start_at_any_hour(clock):
    algo = _direct()
    end = _three_pulses(algo, 1000.0)
    clock.wall = NOON
    algo._start.auto.staged["heat"] = clock.wall   # the test moves the wall clock, not the stage
    _look(algo, end + PULSE_EXTRA_GAP_S)
    assert algo._start.pulse.active


def test_the_extra_pulses_do_not_wait_for_an_expected_heating_cut(clock):
    """A burner that cuts every few minutes leaves a cut in the same hours of every day: the pulses of the learning
    stage do not wait for it (one pulse stays one event and its dead time is measured from the return of the heat)."""
    algo = _direct()
    end = _three_pulses(algo, 1000.0)
    clock.wall = NOON
    algo._start.auto.staged["heat"] = clock.wall   # the test moves the wall clock, not the stage
    algo._start.cuts.cuts = [[clock.wall - DAY_S + H, clock.wall - DAY_S + 2 * H]]
    _look(algo, end + PULSE_EXTRA_GAP_S)
    assert algo._start.pulse.active


# -- the end of a learning stage whose readings never agree -----------------------------------------------------------
def test_a_learning_stage_without_values_kept_for_three_days_stops_its_pulses_and_opens_its_windows(clock):
    from custom_components.vtherm_smartpi.smartpi.learning_start import LEARNING_STAGE_MAX_S, STAGE_LIMIT_REASON

    algo = _direct()
    start = algo._start
    end = _three_pulses(algo, 1000.0)
    assert start.auto.staged.get("heat") is not None and start.learning_stage
    assert start.stage_overdue(VThermHvacMode_HEAT) is False
    assert algo.get_published_diagnostics()["learning"]["start"]["stage_limit"] is None
    clock.wall = start.auto.staged["heat"] + LEARNING_STAGE_MAX_S
    assert start.stage_overdue(VThermHvacMode_HEAT) is True
    _look(algo, end + PULSE_EXTRA_GAP_S)
    assert not start.pulse.active                        # the stage wants no more pulses
    assert start.learning_stage                          # the a/b windows end it
    assert algo.get_published_diagnostics()["learning"]["start"]["stage_limit"] == STAGE_LIMIT_REASON
    start.pulse.force(VThermHvacMode_HEAT)                # a pulse the user asks for still starts
    _look(algo, end + PULSE_EXTRA_GAP_S + 60.0, temp=TARGET)
    assert start.pulse.active


def test_the_windows_of_an_overdue_learning_stage_open_without_a_response_model(clock):
    from custom_components.vtherm_smartpi.smartpi.learning_start import LEARNING_STAGE_MAX_S

    algo = _direct()
    start = algo._start
    _look(algo, 1000.0)
    assert algo.learn_win.model(VThermHvacMode_HEAT) is None
    algo.learn_win.update(dt_min=1.0, current_temp=19.0, ext_temp=5.0, u_active=0.0, estimator=algo.est,
                          governance=algo.gov, now=2000.0, is_hysteresis=True, hvac_mode=VThermHvacMode_HEAT,
                          target_temp=TARGET)
    assert algo.est.learn_last_reason == "skip: learning stage - response model not yet published"
    clock.wall = start.auto.staged["heat"] + LEARNING_STAGE_MAX_S
    algo.learn_win.update(dt_min=1.0, current_temp=19.0, ext_temp=5.0, u_active=0.0, estimator=algo.est,
                          governance=algo.gov, now=2060.0, is_hysteresis=True, hvac_mode=VThermHvacMode_HEAT,
                          target_temp=TARGET)
    assert algo.est.learn_last_reason != "skip: learning stage - response model not yet published"


def test_values_kept_with_a_response_model_before_the_limit_end_the_stage_clock(clock):
    from custom_components.vtherm_smartpi.smartpi.learning_start import LEARNING_STAGE_MAX_S

    algo = _direct()
    start = algo._start
    _look(algo, 1000.0)
    staged = start.auto.staged["heat"]
    start.reading._kept["heat"] = dict(KEPT)
    start.model.seed("heat", 120.0, 300.0)
    _look(algo, 1060.0)
    clock.wall = staged + LEARNING_STAGE_MAX_S
    assert "heat" not in start.auto.staged and start.stage_overdue(VThermHvacMode_HEAT) is False


def test_the_pulse_counts_and_the_last_end_survive_a_restart():
    pulse = MeasurePulse()
    pulse._count, pulse._mode_counts, pulse._last_end_s = 5, {"heat": 5}, 100.0
    other = MeasurePulse()
    other.load(json.loads(json.dumps(pulse.save(200.0))))
    assert other.count_for("heat") == 5 and other.count == 5 and other._last_end_s == pytest.approx(100.0, abs=5.0)


# -- no pulse right after a restart ----------------------------------------------------------------------------------
def _restarted() -> SmartPI:
    """A direct start whose saved state holds one pulse that heated long ago, loaded in a new session."""
    algo = _direct()
    state = json.loads(json.dumps(algo.save_state()))
    state["learning_start"] = "direct"
    state["measure_pulse"] = {"count": 1, "mode_counts": {"heat": 1}, "last_end_wall": None}
    other = _direct()
    other.load_state(state)
    return other


def test_no_pulse_starts_in_the_ten_minutes_after_a_restart(clock):
    algo = _restarted()
    assert algo._start.pulse.count_for("heat") == 1
    _look(algo, 1000.0, temp=TARGET - 0.2)               # the first calculation after the load
    _look(algo, 1000.0 + PULSE_RESTART_WAIT_S - 1.0)
    assert not algo._start.pulse.active and algo._start.pulse.count_for("heat") == 1
    _look(algo, 1000.0 + PULSE_RESTART_WAIT_S)
    assert algo._start.pulse.active and algo._start.pulse.count_for("heat") == 2


def test_the_pulse_asked_for_by_the_service_waits_for_the_end_of_the_restart_wait_too(clock):
    algo = _restarted()
    _look(algo, 1000.0)
    assert algo.force_calibration() is True
    _look(algo, 1000.0 + PULSE_RESTART_WAIT_S - 1.0)
    assert not algo._start.pulse.active and algo._start.pulse.forced
    _look(algo, 1000.0 + PULSE_RESTART_WAIT_S)
    assert algo._start.pulse.active and not algo._start.pulse.forced


def test_a_blank_start_has_no_restart_wait(clock):
    algo = _direct()
    algo.load_state({})                                  # no saved state: a blank first start
    _look(algo, 1000.0)
    assert algo._start.pulse.active and algo._start.pulse.count_for("heat") == 1


# -- a pulse that never heated does not count ------------------------------------------------------------------------
def test_a_pulse_interrupted_in_its_rest_does_not_count_and_leaves_no_gap(clock):
    algo = _direct()
    start = algo._start
    _look(algo, 1000.0)
    assert start.pulse.active and start.public()["pulses_done"] == 1
    start.interrupt(1010.0, "thermostat stopped")
    assert not start.pulse.active
    assert start.pulse.count == 0 and start.pulse.count_for("heat") == 0 and start.public()["pulses_done"] == 0
    assert start.pulse.history[-1]["heat_start_s"] is None and start.pulse.save(1010.0) is None
    _look(algo, 1020.0)
    assert start.pulse.active and start.pulse.count_for("heat") == 1        # no 6 h gap after it
    assert start.pulse.history[-1]["index"] == 1 and start.pulse.current["index"] == 2


def test_a_pulse_that_heated_counts_and_keeps_its_gap(clock):
    algo = _direct()
    start = algo._start
    _look(algo, 1000.0)
    _end(start.pulse, 1010.0)
    assert start.pulse.count == 1 and start.pulse.count_for("heat") == 1
    _look(algo, 1010.0 + PULSE_MIN_GAP_S - 1.0)
    assert not start.pulse.active
    _look(algo, 1010.0 + PULSE_MIN_GAP_S)
    assert start.pulse.active


def test_the_pulses_that_never_heated_do_not_use_up_the_first_three(clock):
    algo = _direct()
    start = algo._start
    for k in range(PULSE_MAX_COUNT + 2):
        _look(algo, 1000.0 + k)
        assert start.pulse.active
        start.pulse.interrupt(1000.0 + k, "test")
    assert start.pulse.count_for("heat") == 0


def test_a_pulse_whose_rest_ends_with_the_room_over_the_setpoint_ends_without_heating():
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    args = dict(cooling=False, heat_or_cool=True, learning_stage=True, model_known=False, dt_est=dt)
    pulse.update(0.0, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, **args)
    assert pulse.active and pulse.count_for("heat") == 1
    pulse.update(PULSE_REST_MAX_S - 1.0, TARGET, TARGET + PULSE_HEAT_OVER_C + 0.2, VThermHvacMode_HEAT, **args)
    assert pulse.active                                  # still resting: the limit has not come
    pulse.update(PULSE_REST_MAX_S, TARGET, TARGET + PULSE_HEAT_OVER_C, VThermHvacMode_HEAT, **args)
    last = pulse.history[-1]
    assert not pulse.active and last["end_reason"] == "room over the setpoint" and last["heat_start_s"] is None
    assert pulse.count == 0 and pulse.count_for("heat") == 0 and pulse._last_end_s is None
    now = PULSE_REST_MAX_S + 1.0
    pulse.update(now, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, **args)      # the room is back: no gap to wait
    assert pulse.active and pulse.count_for("heat") == 1


def test_a_rest_that_ends_with_the_room_just_under_the_over_limit_still_heats():
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    args = dict(cooling=False, heat_or_cool=True, learning_stage=True, model_known=False, dt_est=dt)
    pulse.update(0.0, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, **args)
    pulse.update(PULSE_REST_MAX_S, TARGET, TARGET + PULSE_HEAT_OVER_C - 0.05, VThermHvacMode_HEAT, **args)
    assert pulse.state == "heat" and pulse.count_for("heat") == 1


def test_the_cooling_pulse_mirrors_the_room_over_the_setpoint_rule():
    pulse, dt = MeasurePulse(), MagicMock(state="x", cool_start_time=None, last_outcome={})
    args = dict(cooling=True, heat_or_cool=True, learning_stage=True, model_known=False, dt_est=dt)
    pulse.update(0.0, TARGET, TARGET + 0.1, VThermHvacMode_COOL, **args)
    assert pulse.active
    pulse.update(PULSE_REST_MAX_S, TARGET, TARGET - PULSE_HEAT_OVER_C, VThermHvacMode_COOL, **args)
    assert not pulse.active and pulse.count_for("cool") == 0 and pulse.history[-1]["heat_start_s"] is None


def test_a_pulse_in_its_rest_at_a_restart_is_saved_without_counting():
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    pulse._count, pulse._mode_counts, pulse._last_end_s = 2, {"heat": 2}, 100.0
    pulse.update(PULSE_EXTRA_GAP_S + 200.0, TARGET, TARGET - 0.1, VThermHvacMode_HEAT, cooling=False, heat_or_cool=True,
                 learning_stage=True, model_known=False, dt_est=dt)
    assert pulse.active and pulse.count == 3
    other = MeasurePulse()
    other.load(json.loads(json.dumps(pulse.save(PULSE_EXTRA_GAP_S + 300.0))))
    assert other.count == 2 and other.count_for("heat") == 2
    pulse._enter_heat(PULSE_EXTRA_GAP_S + 400.0, "test", TARGET)                # a pulse that heated counts
    other.load(json.loads(json.dumps(pulse.save(PULSE_EXTRA_GAP_S + 500.0))))
    assert other.count == 3 and other.count_for("heat") == 3


def test_a_state_saved_before_the_rule_loads_as_it_was():
    pulse = MeasurePulse()
    pulse.load({"count": 4, "mode_counts": {"heat": 3, "cool": 1}, "last_end_wall": None})
    assert pulse.count == 4 and pulse.count_for("heat") == 3 and pulse.count_for("cool") == 1
    pulse.load({"count": 2})                                                    # no per-mode counts, no end time
    assert pulse.count == 2 and pulse.count_for("heat") == 0 and pulse._last_end_s is None


# -- the service during the learning stage ---------------------------------------------------------------------------
def test_the_service_in_the_learning_stage_of_the_direct_start_starts_a_pulse_with_no_gap_in_the_wider_window(clock):
    algo = _direct()
    start = algo._start
    start.pulse._count, start.pulse._mode_counts, start.pulse._last_end_s = 1, {"heat": 1}, 990.0
    over = TARGET + CALIBRATION_START_OVER_C - 0.01
    _look(algo, 1000.0, temp=over)
    assert not start.pulse.active                        # the ordinary rules: 6 h gap, room not over the setpoint
    assert algo.force_calibration() is True
    assert _calibration(algo)["last_request"] == REQUEST_PULSE_STARTED == "started: measurement pulse"
    assert start.pulse.forced and not start.calibration.in_progress
    _look(algo, 1010.0, temp=TARGET + CALIBRATION_START_OVER_C + 0.05)
    assert not start.pulse.active                        # too far over: it waits
    _look(algo, 1020.0, temp=TARGET - PULSE_START_UNDER_C - 0.05)
    assert not start.pulse.active                        # too far under
    _look(algo, 1030.0, temp=over)
    assert start.pulse.active and not start.pulse.for_calibration and not start.pulse.forced
    assert start.pulse.count_for("heat") == 2            # it counts as a pulse of the learning stage
    assert start.event_source() == SOURCE_REGULATION    # its rest drives no event
    start.pulse._enter_heat(1040.0, "test", TARGET)
    assert start.event_source() == SOURCE_PULSE          # its heating step's event is read with the start readings
    assert start.event_requested() is True               # asked for by the user: read by the response model in daylight
    assert algo.get_published_diagnostics()["learning"]["start"]["pulses_done"] == 2
    assert algo.get_published_diagnostics()["calibration"]["state"] == "idle"


@pytest.mark.parametrize("rest_min", [5, 50])
def test_power_left_in_the_rest_of_a_pulse_opens_no_reading_and_its_heating_step_opens_one(clock, rest_min):
    """The tail of the command before a pulse, seen in its rest, is no event of the pulse: its heating step alone gives
    the pulse's reading, from that step, whether the rest after the tail is shorter or longer than a cut that ends a
    phase."""
    algo = _direct()
    start = algo._start
    rig = _Rig()
    rig.detector = algo.learn_win.events
    _look(algo, rig.now)
    assert start.pulse.active and start.pulse.state == "rest"
    rig.run(0.05, 1)                        # the tail of the previous command, with no rest seen before it
    rig.run(0.0, rest_min)
    heat_start = rig.now
    start.pulse._enter_heat(heat_start, "test", TARGET)
    rig.run(1.0, 40)
    start.pulse.interrupt(rig.now, "test")
    rig.run(0.0, 300)
    closed = [e for e in rig.events if e.closed]
    assert [e.source for e in closed] == ["regulation", "pulse"]
    assert closed[0].reason == "rest before heating too short"
    assert closed[1].phase["t_start"] == heat_start
    readings = start.reading._readings
    assert len(readings) == 1 and readings[0]["heat_start_s"] == heat_start


def test_a_request_while_a_pulse_runs_or_is_awaited_is_ignored_and_the_other_refusals_stand(clock):
    algo = _direct()
    assert algo.force_calibration() is True
    assert algo.force_calibration() is False and _calibration(algo)["last_request"] == REQUEST_IN_PROGRESS
    _look(algo, 1000.0)
    assert algo._start.pulse.active
    assert algo.force_calibration() is False and _calibration(algo)["last_request"] == REQUEST_IN_PROGRESS
    other = _direct()
    other.set_learning_enabled(False)
    assert other.force_calibration() is False and _calibration(other)["last_request"] == REQUEST_PAUSED
    other.set_learning_enabled(True)
    other._last_restart_reason = "off"
    assert other.force_calibration() is False and _calibration(other)["last_request"] == REQUEST_OFF
    assert not other._start.pulse.forced


def test_the_service_starts_a_pulse_when_values_are_kept_but_the_model_is_not_published():
    algo = _direct()
    algo._start.reading._kept["heat"] = dict(KEPT)
    assert algo.learn_win.model(VThermHvacMode_HEAT) is None
    assert algo.force_calibration() is True
    assert _calibration(algo)["last_request"] == REQUEST_PULSE_STARTED and algo._start.pulse.forced


def test_the_service_is_refused_once_values_are_kept_and_the_model_is_published():
    """The stage then waits for the learning itself: a pulse would measure nothing that is used."""
    algo = _direct()
    algo._start.reading._kept["heat"] = dict(KEPT)
    algo.learn_win.model = lambda mode: {"a": 1.0}      # a stub: only its presence is read here
    assert algo.force_calibration() is False
    assert algo._start.calibration.last_request == REQUEST_LEARNING_STAGE == "refused: learning stage"
    assert not algo._start.pulse.forced


def test_the_service_during_the_learning_stage_of_the_bootstrap_start_is_refused():
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="B")
    assert algo.force_calibration() is False
    assert _calibration(algo)["last_request"] == REQUEST_LEARNING_STAGE and not algo._start.pulse.forced


def test_a_request_for_a_pulse_lapses_with_the_stage_or_the_mode_and_is_not_saved():
    pulse, dt = MeasurePulse(), MagicMock(state="x", heat_start_time=None, last_outcome={})
    pulse.force(VThermHvacMode_HEAT)
    pulse.update(0.0, TARGET, TARGET - 0.5, VThermHvacMode_COOL, True, True, True, False, dt)
    assert not pulse.forced
    pulse.force(VThermHvacMode_HEAT)
    pulse.update(0.0, TARGET, TARGET - 0.5, VThermHvacMode_HEAT, False, True, False, False, dt)
    assert not pulse.forced and not pulse.active
    pulse.force(VThermHvacMode_HEAT)
    assert pulse.save(0.0) is None
    pulse.reset()
    assert not pulse.forced


def test_a_forced_pulse_that_started_leaves_the_following_ones_to_the_usual_rules(clock):
    algo = _direct()
    start = algo._start
    algo.force_calibration()
    _look(algo, 1000.0)
    assert start.pulse.active
    _end(start.pulse, 1000.0)
    _look(algo, 1000.0 + PULSE_MIN_GAP_S - 1.0)
    assert not start.pulse.active                        # the usual 6 h gap holds after it


# -- the automatic calibration of a mode whose response model is not confirmed --------------------------------------------
_FIT = {"theta_s": 60.0, "tau_e_s": 440.0, "s_s": 500.0, "split_ok": True, "rms_c": 0.01, "reject": None}


def _provisional(algo: SmartPI) -> None:
    """The response model of the mode holds one event: nothing is carried over, nothing is confirmed."""
    algo._start.model._seed.pop(MODE_HEAT, None)
    algo._start.model.add(MODE_HEAT, SOURCE_PULSE, dict(_FIT), 0.0)
    assert not algo._start.model.carried(MODE_HEAT) and not algo._start.model.confirmed(MODE_HEAT)


def _measured(algo: SmartPI) -> None:
    """The response model of the mode holds two events that agree: it is confirmed."""
    algo._start.model.add(MODE_HEAT, SOURCE_PULSE, dict(_FIT), 0.0)
    algo._start.model.add(MODE_HEAT, SOURCE_PULSE, dict(_FIT, tau_e_s=460.0, s_s=520.0), 1.0)
    assert algo._start.model.confirmed(MODE_HEAT)


def _after_a_stage(clock, wall: float = NIGHT, **prime) -> SmartPI:
    """A thermostat whose learning stage was seen in heat with an unconfirmed response model and has just ended."""
    algo = _learned()
    _provisional(algo)
    _prime(algo, clock, wall, seen_days=None, **prime)
    algo._start._auto_calibrate(VThermHvacMode_HEAT, True)
    assert algo._start.auto.staged == {"heat": wall} and algo._start.auto.unconfirmed == {}
    return algo


def test_an_unconfirmed_mode_gets_a_calibration_at_the_first_quiet_night_after_its_stage(clock):
    algo = _after_a_stage(clock)
    assert _calibration(algo)["automatic_status"] == "not needed"          # during the stage nothing is asked
    assert _auto(algo) is True                                             # no 3 days wait
    cal = _calibration(algo)
    assert cal["automatic"] is True and cal["automatic_status"] == "in progress"
    assert algo._start.auto.attempts == {"heat": 1} and algo._start.auto.staged == {}


def test_the_calibration_of_an_unconfirmed_mode_waits_for_the_quiet_window_with_two_days_of_history_and_a_position(clock):
    algo = _after_a_stage(clock, NOON)
    assert _auto(algo) is False
    assert _calibration(algo)["automatic_status"] == "waiting: quiet night (response not confirmed)"
    _prime(algo, clock, NIGHT, since_days=1.5, seen_days=None)
    assert _auto(algo) is False
    _prime(algo, clock, NIGHT, seen_days=None)
    algo._start.model_reading.position = None
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "home position unknown"
    algo._start.model_reading.position = POSITION
    assert _auto(algo) is True


def test_the_response_model_decides_whatever_the_values_kept(clock):
    kept = _after_a_stage(clock)
    kept._start.reading._kept = {"heat": dict(KEPT)}
    assert _auto(kept) is True                                   # values kept, response model unconfirmed
    confirmed = _learned()
    _measured(confirmed)
    _prime(confirmed, clock, NIGHT, seen_days=None)
    confirmed._start._auto_calibrate(VThermHvacMode_HEAT, True)
    assert _auto(confirmed) is False                             # no values kept, response model confirmed
    assert confirmed._start.auto.unconfirmed == {} and _calibration(confirmed)["automatic_status"] == "not needed"


def test_a_confirmed_state_asks_for_nothing(clock):
    algo = _learned()
    _measured(algo)
    _prime(algo, clock, NIGHT, seen_days=None)
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "not needed"


def test_the_calibration_of_an_unconfirmed_mode_stops_once_confirmed_or_when_the_attempts_are_used(clock):
    algo = _after_a_stage(clock)
    assert _auto(algo) is True
    start = algo._start
    start.follow_calibration(clock.mono, VThermHvacMode_HEAT, TARGET)     # the first look gives it its mode
    start.model._cal["heat"] = None                                       # two of its events confirm each other
    start.follow_calibration(clock.mono, VThermHvacMode_HEAT, TARGET)
    assert start.calibration.result == RESULT_CONFIRMED
    _measured(algo)                                                       # and the model holds them
    clock.advance(3 * DAY_S)
    _prime(algo, clock, NIGHT + 3 * DAY_S, seen_days=None)
    assert _auto(algo) is False and start.auto.unconfirmed == {}
    # attempts used
    used = _after_a_stage(clock)
    used._start.auto.attempts, used._start.auto.last = {"heat": AUTO_CALIBRATION_ATTEMPTS}, {"heat": NIGHT - DAY_S}
    used._start._auto_calibrate(VThermHvacMode_HEAT, False)
    assert _auto(used) is False and _calibration(used)["automatic_status"] == "attempts used"


def test_the_upgrade_case_keeps_its_three_days_wait(clock):
    algo = _learned()                                        # the seeded model is carried over
    _prime(algo, clock, NIGHT, seen_days=2.0)
    algo._start.auto.unconfirmed["heat"] = NIGHT - 5 * DAY_S
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "waiting: 3 days after the update"
    _prime(algo, clock, NIGHT, seen_days=3.0)
    assert _auto(algo) is True


def test_the_auto_state_survives_a_restart_and_loads_tolerantly(clock):
    algo = _after_a_stage(clock)
    algo._start._auto_calibrate(VThermHvacMode_HEAT, False)    # the stage ends: unconfirmed
    assert algo._start.auto.unconfirmed == {"heat": NIGHT}
    saved = json.loads(json.dumps(algo.save_state()))
    other = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="R")
    other.load_state(saved)
    auto = other._start.auto
    assert auto.unconfirmed == {"heat": NIGHT} and auto.staged == {}
    staged = AutoCalibration()
    staged.observe_stage(50.0, "heat", True, False)
    again = AutoCalibration()
    again.load(json.loads(json.dumps(staged.save())))
    assert again.staged == {"heat": 50.0}
    again.load({"lost": {"heat": 10.0}, "done": ["heat"], "staged": {"heat": 20.0}})   # keys of an earlier version
    assert again.staged == {"heat": 20.0} and again.unconfirmed == {}
    for bad in (None, 3, {"staged": 3, "unconfirmed": []}, {"unconfirmed": {"heat": "x"}}):
        again.load(bad)
        assert again.staged == {} and again.unconfirmed == {}


# -- a learning stage whose readings keep values but whose events never give a response model --------------------------
def _bootstrap() -> SmartPI:
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="SP")
    algo.est.ensure_hvac_mode(VThermHvacMode_HEAT)
    return algo


def test_values_kept_without_a_response_model_seed_the_model_from_the_kept_lag_after_three_days(clock):
    """Every fit rejected (a floor with two lags in a massive room): the values kept by the readings stop no clock;
    three days into the stage the model of the mode starts on the kept lag, the dead time assumed, and the windows of
    the stage open on it."""
    from custom_components.vtherm_smartpi.smartpi.learning_start import LEARNING_STAGE_MAX_S, STAGE_LIMIT_NO_MODEL

    algo = _bootstrap()
    start = algo._start
    start.reading._kept["heat"] = dict(KEPT, lag_s=6000.0)
    _look(algo, 1000.0)
    assert start.learning_stage and start.auto.staged.get("heat") is not None   # kept values, no model: the clock runs
    assert algo.learn_win.model(VThermHvacMode_HEAT) is None
    assert start.stage_overdue(VThermHvacMode_HEAT) is False
    clock.wall = start.auto.staged["heat"] + LEARNING_STAGE_MAX_S
    _look(algo, 2000.0)
    model = algo.learn_win.model(VThermHvacMode_HEAT)
    assert model == {"theta_s": 3000.0, "tau_e_s": 3000.0, "source": "start_readings", "confidence": "dead time assumed"}
    assert start.stage_overdue(VThermHvacMode_HEAT) is True                     # the seed is no fitted model
    assert start.learning_stage                                                 # the a/b windows end the stage
    live = algo.get_published_diagnostics()
    assert live["learning"]["start"]["stage_limit"] == STAGE_LIMIT_NO_MODEL
    assert live["model"]["response_source"] == "start readings"
    assert live["model"]["response_confidence"] == "dead time assumed"
    assert start.model.carried("heat") is False                                # not a carried-over state
    clock.wall += 3600.0
    _look(algo, 3000.0)
    assert algo.learn_win.model(VThermHvacMode_HEAT)["theta_s"] == 3000.0        # seeded once


def test_a_fitted_response_model_stops_the_clock_of_a_stage_with_values_kept(clock):
    algo = _bootstrap()
    start = algo._start
    start.reading._kept["heat"] = dict(KEPT)
    _look(algo, 1000.0)
    assert start.auto.staged.get("heat") is not None
    start.model.seed("heat", 120.0, 300.0)      # a model of the mode (any source but the start readings)
    _look(algo, 2000.0)
    assert "heat" not in start.auto.staged
    start.model.reset()
    start.model.seed("heat", 120.0, 300.0, "start_readings")
    _look(algo, 3000.0)
    assert start.auto.staged.get("heat") is not None   # the seed of the start readings does not stop it


def test_the_clock_of_a_stage_without_values_kept_is_unchanged():
    auto = AutoCalibration()
    auto.observe_stage(10.0, "heat", True, False)
    auto.observe_stage(20.0, "heat", True, False, False)
    assert auto.staged == {"heat": 10.0}
    auto.observe_stage(30.0, "heat", True, True)                 # values kept, a model (the default)
    assert auto.staged == {}
    auto.observe_stage(40.0, "heat", True, True, False)          # values kept, no model
    assert auto.staged == {"heat": 40.0}
    auto.observe_stage(50.0, "heat", False, True, False)         # the stage is over
    assert auto.staged == {}


def test_the_seed_of_the_start_readings_survives_a_restart_and_two_events_replace_it(clock):
    from custom_components.vtherm_smartpi.smartpi.response_model import ResponseModel

    model = ResponseModel()
    model.seed("heat", 3000.0, 3000.0, "start_readings")
    model.seed("cool", 100.0, 200.0)
    again = ResponseModel()
    again.load(json.loads(json.dumps(model.save())))
    assert again.values("heat")["source"] == "start_readings" and again.from_readings("heat")
    assert again.values("cool")["source"] == "previous" and again.carried("cool") and not again.from_readings("cool")
    saved = json.loads(json.dumps(model.save()))
    saved["seed"]["heat"]["source"] = "unknown"
    again.load(saved)
    assert again.values("heat")["source"] == "previous"         # an unknown source reads as the carried-over one
    assert "source" not in model.save()["seed"]["cool"]         # the carried-over seed saves as before
