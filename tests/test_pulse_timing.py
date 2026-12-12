"""Timing of the measurement pulses: the quiet window, the setpoint log, the automatic calibration after an upgrade, the
gate on the start of the pulses, and the end-of-calibration report."""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT, VThermHvacMode_OFF
from custom_components.vtherm_smartpi.smartpi import calibration_report
from custom_components.vtherm_smartpi.smartpi.auto_calibration import (
    AUTO_CALIBRATION_ATTEMPTS,
    AUTO_CALIBRATION_NOTICE_S,
    AUTO_CALIBRATION_RETRY_S,
    AUTO_CALIBRATION_WAIT_S,
    NOTICE_GAP_S,
    NOTICE_NO_NIGHT,
    NOTICE_NO_POSITION,
    AutoCalibration,
)
from custom_components.vtherm_smartpi.smartpi.calibration import (
    REQUEST_TAKEN_OVER,
    RESULT_CANCELLED,
    RESULT_CONFIRMED,
    RESULT_PULSES_DONE,
    RESULT_TIME_LIMIT,
)
from custom_components.vtherm_smartpi.smartpi.measure_event import MODE_HEAT, SOURCE_PULSE
from custom_components.vtherm_smartpi.smartpi.measure_pulse import MeasurePulse
from custom_components.vtherm_smartpi.smartpi.pulse_timing import (
    DAY_S,
    LOG_MAX,
    QUIET_STABLE_S,
    CutLog,
    SetpointLog,
    cut_expected,
    is_dark,
    pulse_window_s,
    quiet_window,
)
from custom_components.vtherm_smartpi.smartpi.quiet_periods.solar import validate_position

from .test_smartpi_calibration import TARGET, _calibration, _Clock, _learned, _Room, _start_pulse, clock  # noqa: F401

POSITION = validate_position(48.85, 2.35)
H = 3600.0
NIGHT = datetime(2026, 1, 15, 2, 0, tzinfo=timezone.utc).timestamp()    # dark at the position
NOON = datetime(2026, 1, 15, 12, 0, tzinfo=timezone.utc).timestamp()    # light


def _log(wall: float, since_days: float = 0.0, changes: tuple[float, ...] = ()) -> SetpointLog:
    """A log that has watched since ``since_days`` before ``wall`` with the given changes (as ``wall - hours``)."""
    log = SetpointLog()
    log.load({"since": wall - since_days * DAY_S, "changes": [wall - c * H for c in changes], "target": TARGET,
              "mode": "heat", "seen": wall})
    return log


# -- the quiet window --------------------------------------------------------------------------------------------------
def test_the_window_needs_darkness_and_a_known_position():
    assert is_dark(POSITION, NIGHT) and not is_dark(POSITION, NOON)
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 0.5)) is True
    assert quiet_window(NOON, POSITION, _log(NOON, 0.5)) is False
    assert quiet_window(NIGHT, None, _log(NIGHT, 0.5)) is False


def test_the_darkness_must_last_over_the_hours_looked_at():
    # 06:30 local in winter: still dark, but the sunrise comes within the three hours a pulse looks at, so its event
    # would be cut at the sunrise and read in daylight
    dawn = datetime(2026, 1, 15, 5, 30, tzinfo=timezone.utc).timestamp()
    assert is_dark(POSITION, dawn) and not is_dark(POSITION, dawn, dawn + pulse_window_s(None))
    assert quiet_window(dawn, POSITION, _log(dawn, 0.5)) is False
    # at 03:00 local three hours of darkness remain, not six: the window follows the emitter lag
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 0.5), lag_s=1800.0) is True
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 0.5), lag_s=3600.0) is False
    # the blocks of a polar night follow each other
    polar = validate_position(80.0, 15.0)
    assert is_dark(polar, NIGHT, NIGHT + 30.0 * H)


def test_the_setpoint_and_the_mode_must_have_been_unchanged_for_an_hour():
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 5, changes=(0.9,))) is False
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 5, changes=(1.1,))) is True
    # a log that began less than an hour ago does not know how long the setpoint has stood
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 0.02)) is False
    assert QUIET_STABLE_S == H


def test_the_two_previous_days_are_looked_at_only_when_the_log_covers_them():
    short = _log(NIGHT, 1.5, changes=(24 + 1.0,))        # a change in the hours of yesterday, but the log is short
    assert quiet_window(NIGHT, POSITION, short) is True
    assert quiet_window(NIGHT, POSITION, short, require_history=True) is False
    for day in (1, 2):
        busy = _log(NIGHT, 3, changes=(24.0 * day - 1.0,))   # an hour into the window of that day
        assert quiet_window(NIGHT, POSITION, busy) is False
        assert quiet_window(NIGHT, POSITION, _log(NIGHT, 3, changes=(24.0 * day + 1.0,))) is True   # before the window
    assert quiet_window(NIGHT, POSITION, _log(NIGHT, 3), require_history=True) is True


def test_the_hours_looked_at_follow_six_emitter_lags_within_three_and_six_hours():
    assert pulse_window_s(None) == 3 * H and pulse_window_s(0.0) == 3 * H and pulse_window_s(600.0) == 3 * H
    assert pulse_window_s(3600.0) == 6 * H and pulse_window_s(7200.0) == 6 * H and pulse_window_s(2700.0) == 4.5 * H
    # a change 24 h - 5 h before: inside the window of an emitter lag of 1 h (6 h), outside the one of 30 min (3 h);
    # at midnight local six hours of darkness remain
    evening = datetime(2026, 1, 14, 23, 0, tzinfo=timezone.utc).timestamp()
    log = _log(evening, 3, changes=(24.0 - 5.0,))
    assert quiet_window(evening, POSITION, log, lag_s=3600.0) is False
    assert quiet_window(evening, POSITION, log, lag_s=1800.0) is True
    assert quiet_window(evening, POSITION, log, lag_s=None) is True
    assert quiet_window(evening, POSITION, _log(evening, 3, changes=(24.0 - 6.5,)), lag_s=7200.0) is True


# -- the setpoint log -------------------------------------------------------------------------------------------------
def test_the_log_records_the_changes_of_the_setpoint_and_of_the_mode_once():
    log = SetpointLog()
    log.note(1000.0, 20.0, VThermHvacMode_HEAT)
    assert log.since == 1000.0 and log.changes == [] and log.last_change == 1000.0
    log.note(1060.0, 20.0, VThermHvacMode_HEAT)
    log.note(1120.0, 19.0, VThermHvacMode_HEAT)
    log.note(1180.0, 19.0, VThermHvacMode_COOL)
    log.note(1240.0, None, VThermHvacMode_COOL)          # no setpoint: nothing noted
    assert log.changes == [1120.0, 1180.0] and log.last_change == 1180.0


def test_the_log_keeps_72_hours_within_a_bounded_size_and_counts_a_long_gap_as_a_change():
    log = SetpointLog()
    log.note(0.0, 20.0, VThermHvacMode_HEAT)
    for k in range(1, 400):
        log.note(float(k) * 60.0, 20.0 + (k % 2), VThermHvacMode_HEAT)
    assert len(log.changes) == LOG_MAX
    log.note(100 * H, 20.0, VThermHvacMode_HEAT)          # the setpoint 399 % 2 = 1: back to 20 after a long gap
    assert log.changes == [100 * H] and log.since == 0.0
    log.note(100 * H + 5 * H, 20.0, VThermHvacMode_HEAT)  # a gap with no change of value: still a change
    assert log.changes[-1] == 105 * H
    log.note(105 * H + 200 * H, 20.0, VThermHvacMode_HEAT)
    assert all(c >= 305 * H - 72 * H for c in log.changes)


def test_the_log_survives_save_and_load_and_tolerates_a_missing_or_damaged_state():
    log = SetpointLog()
    log.note(1000.0, 20.0, VThermHvacMode_HEAT)
    log.note(1500.0, 21.0, VThermHvacMode_HEAT)
    other = SetpointLog()
    other.load(log.save())
    assert (other.since, other.changes, other.last_change) == (1000.0, [1500.0], 1500.0)
    other.note(1560.0, 21.0, VThermHvacMode_HEAT)          # same value after the load: no change
    assert other.changes == [1500.0]
    for bad in (None, {}, "x", {"since": "x"}, {"since": 5.0, "changes": "x", "target": "y", "mode": 3, "seen": "z"}):
        other.load(bad)
        assert other.since is None or other.changes == []


# -- the automatic calibration after an upgrade ------------------------------------------------------------------------
def _prime(algo: SmartPI, clock: _Clock, wall: float, since_days: float = 3.0, seen_days: float | None = 4.0) -> None:
    """The wall clock at ``wall``, a setpoint log that began ``since_days`` ago without change, a carried-over state
    seen ``seen_days`` ago, a known position."""
    clock.wall = wall
    start = algo._start
    start.setpoints.load({"since": wall - since_days * DAY_S, "changes": [], "target": TARGET, "mode": "heat",
                          "seen": wall})
    if seen_days is not None:
        start.auto.seen["heat"] = wall - seen_days * DAY_S
    start.model_reading.position = POSITION


def _auto(algo: SmartPI) -> bool:
    """One look of the automatic calibration; True when it started one."""
    started = algo._start.calibration.in_progress
    algo._start._auto_calibrate(VThermHvacMode_HEAT, False)
    return algo._start.calibration.in_progress and not started


def test_the_automatic_calibration_starts_at_a_quiet_night_after_three_days(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT, seen_days=AUTO_CALIBRATION_WAIT_S / DAY_S - 0.01)
    assert _auto(algo) is False
    assert _calibration(algo)["automatic_status"] == "waiting: 3 days after the update"
    _prime(algo, clock, NIGHT, seen_days=AUTO_CALIBRATION_WAIT_S / DAY_S)
    assert _auto(algo) is True
    cal = _calibration(algo)
    assert cal["automatic"] is True and cal["automatic_status"] == "in progress" and cal["state"] == "waiting"
    assert algo._start.auto.attempts == {"heat": 1}


def test_the_automatic_calibration_needs_the_quiet_window_with_two_days_of_history(clock):
    algo = _learned()
    _prime(algo, clock, NOON)
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "waiting: quiet night"
    _prime(algo, clock, NIGHT, since_days=1.5)
    assert _auto(algo) is False
    _prime(algo, clock, NIGHT)
    algo._start.setpoints.changes = [NIGHT - 24 * H + H]    # the setpoint moved in the same hours yesterday
    assert _auto(algo) is False
    algo._start.setpoints.changes = [NIGHT - 0.5 * H]       # and not an hour of stability
    assert _auto(algo) is False
    algo._start.setpoints.changes = []
    assert _auto(algo) is True


def test_without_a_home_position_there_is_no_automatic_calibration(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT)
    algo._start.model_reading.position = None
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "home position unknown"


def test_the_automatic_calibration_waits_while_the_learning_is_blocked_off_or_busy_or_a_calibration_just_ended(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT)
    algo.set_learning_enabled(False)
    assert _auto(algo) is False
    algo.set_learning_enabled(True)
    _prime(algo, clock, NIGHT)
    algo._last_restart_reason = "off"
    assert _auto(algo) is False
    algo._last_restart_reason = "none"
    algo._start.calibration.last_end_wall = NIGHT - 23 * H
    assert _auto(algo) is False
    algo._start.calibration.last_end_wall = NIGHT - 25 * H
    algo._start._auto_calibrate(VThermHvacMode_HEAT, True)         # the learning stage
    assert algo._start.calibration.in_progress is False
    assert _auto(algo) is True
    assert _auto(algo) is False and algo._start.auto.attempts == {"heat": 1}   # one in progress: no second request
    algo._start.calibration.finish(RESULT_CANCELLED)
    assert algo._start.auto.attempts == {"heat": 1}


def test_at_most_three_attempts_per_mode_twenty_hours_apart(clock):
    algo = _learned()
    wall = NIGHT
    for attempt in range(AUTO_CALIBRATION_ATTEMPTS):
        _prime(algo, clock, wall)
        assert _auto(algo) is True
        algo._start.calibration.finish(RESULT_CANCELLED)             # a cancelled calibration does not hold the 24 h
        wall += AUTO_CALIBRATION_RETRY_S - 0.5 * H
        _prime(algo, clock, wall)
        assert _auto(algo) is False                                  # dark (evening), but 20 h are not over
        wall += H
    assert algo._start.auto.attempts == {"heat": AUTO_CALIBRATION_ATTEMPTS}
    _prime(algo, clock, NIGHT + 30 * DAY_S)
    algo._start.auto.attempts, algo._start.auto.last = {"heat": AUTO_CALIBRATION_ATTEMPTS}, {"heat": NIGHT}
    assert _auto(algo) is False and _calibration(algo)["automatic_status"] == "attempts used"


def test_the_automatic_calibration_stops_for_good_once_two_measured_events_agree(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT)
    assert algo._start.model.values(MODE_HEAT)["source"] == "previous"
    fit = {"theta_s": 60.0, "tau_e_s": 440.0, "s_s": 500.0, "split_ok": True, "rms_c": 0.01, "reject": None}
    algo._start.model.add(MODE_HEAT, SOURCE_PULSE, fit, 0.0)
    assert algo._start.model.carried(MODE_HEAT)           # one event: the carried-over values still stand
    algo._start.model.add(MODE_HEAT, SOURCE_PULSE, dict(fit, tau_e_s=460.0, s_s=520.0), 1.0)
    assert _auto(algo) is False
    assert "heat" not in algo._start.auto.seen and _calibration(algo)["automatic_status"] == "not needed"


def test_the_first_sight_of_the_carried_over_state_is_kept_and_survives_a_restart(clock):
    algo = _learned()
    clock.wall = NIGHT
    algo._start.model_reading.position = POSITION
    algo._start._auto_calibrate(VThermHvacMode_HEAT, False)
    assert algo._start.auto.seen == {"heat": NIGHT}
    algo._start.auto.started(NIGHT + H, "heat")
    algo._start.setpoints.note(NIGHT, TARGET, VThermHvacMode_HEAT)
    saved = algo.save_state()
    clock.advance(10 * DAY_S)
    other = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="R")
    other.load_state(saved)
    assert other._start.auto.seen == {"heat": NIGHT} and other._start.auto.attempts == {"heat": 1}
    assert other._start.auto.last == {"heat": NIGHT + H}
    assert other._start.setpoints.since == NIGHT
    old = dict(saved)
    for key in ("setpoint_log", "auto_calibration"):
        old.pop(key, None)
    third = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="T")
    third.load_state(old)                                     # a state of an earlier version: nothing known yet
    assert third._start.auto.seen == {} and third._start.setpoints.since is None


def test_the_auto_state_loads_tolerantly():
    auto = AutoCalibration()
    for bad in (None, 3, {"seen": 3, "attempts": [], "last": "x"}, {"seen": {"heat": "x"}, "attempts": {"heat": -2}}):
        auto.load(bad)
        assert auto.seen == {} and auto.attempts == {}
    auto.load({"attempts": {"heat": 9}})
    assert auto.attempts == {"heat": AUTO_CALIBRATION_ATTEMPTS}


# -- the notice when the automatic calibration cannot start -----------------------------------------------------------
def test_waiting_three_days_for_a_quiet_night_gives_one_notice(clock):
    algo = _learned()
    start = algo._start
    wall = NOON
    _prime(algo, clock, wall)
    steps = int(AUTO_CALIBRATION_NOTICE_S // (0.5 * H))
    for _ in range(steps):                          # due, held back by the quiet window only (by day, or a moving setpoint)
        _prime(algo, clock, wall)
        algo._start.setpoints.changes = [wall - 0.5 * H]
        assert _auto(algo) is False
        wall += 0.5 * H
    assert start.take_notice() is None
    _prime(algo, clock, wall)
    start.setpoints.changes = [wall - 0.5 * H]
    assert _auto(algo) is False
    notice = start.take_notice()
    assert notice["notice"] == NOTICE_NO_NIGHT and notice["mode"] == "heat" and notice["waited_days"] == 3
    assert notice["duration_s"] == pulse_window_s(algo.anticipation_horizon(VThermHvacMode_HEAT).seconds)
    assert start.take_notice() is None              # taken once
    _prime(algo, clock, wall + 0.5 * H)
    start.setpoints.changes = [wall]
    assert _auto(algo) is False and start.take_notice() is None   # given once per wait


def test_time_held_back_by_something_else_or_a_long_gap_is_not_waiting(clock):
    auto = AutoCalibration()
    auto.note_wait(0.0, "heat", True)
    auto.note_wait(10 * H, "heat", True)            # a gap: at most an hour counts
    assert auto.waited == {"heat": NOTICE_GAP_S}
    auto.note_wait(10.5 * H, "heat", False)         # off, blocked, busy: not counted, and the next wait starts again
    auto.note_wait(20 * H, "heat", True)
    assert auto.waited == {"heat": NOTICE_GAP_S}
    algo = _learned()
    _prime(algo, clock, NOON)
    algo._last_restart_reason = "off"
    for _ in range(4):
        clock.wall += H
        _auto(algo)
    assert algo._start.auto.waited == {}


def test_a_start_or_a_confirmation_ends_the_wait_and_its_notice():
    auto = AutoCalibration()
    auto.waited, auto.noticed = {"heat": AUTO_CALIBRATION_NOTICE_S}, {"heat": NOTICE_NO_NIGHT}
    auto.started(0.0, "heat")
    assert auto.waited == {} and auto.noticed == {}
    auto.waited, auto.noticed = {"heat": 1.0}, {"heat": NOTICE_NO_NIGHT}
    auto.observe(0.0, "heat", carried=False, confirmed=True)
    assert auto.waited == {} and auto.noticed == {}


def test_a_due_calibration_without_a_home_position_gives_its_notice_at_once(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT)
    algo._start.model_reading.position = None
    assert _auto(algo) is False
    notice = algo._start.take_notice()
    assert notice["notice"] == NOTICE_NO_POSITION
    assert _auto(algo) is False and algo._start.take_notice() is None
    _prime(algo, clock, NIGHT, seen_days=1.0)            # not due yet: no notice
    algo._start.auto.noticed = {}
    algo._start.model_reading.position = None
    assert _auto(algo) is False and algo._start.take_notice() is None


def test_the_wait_and_its_notice_are_saved_and_load_tolerantly():
    auto = AutoCalibration()
    auto.waited, auto.noticed = {"heat": 7200.0}, {"heat": NOTICE_NO_NIGHT}
    other = AutoCalibration()
    other.load(auto.save())
    assert other.waited == {"heat": 7200.0} and other.noticed == {"heat": NOTICE_NO_NIGHT}
    other.load({"waited": {"heat": -1, "cool": "x"}, "noticed": {"heat": "other"}})
    assert other.waited == {} and other.noticed == {}


async def test_the_notice_uses_the_notification_of_the_thermostat(notifier):
    create, _dismiss = notifier
    thermostat = _thermostat()
    await calibration_report.async_notify_waiting(
        thermostat, {"mode": "heat", "notice": NOTICE_NO_NIGHT, "waited_days": 3, "duration_s": 3 * H})
    message = create.call_args.args[1]
    assert create.call_args.kwargs["notification_id"] == "vtherm_smartpi_calibration_uid1"
    assert "no quiet night" in message and "in 3 days" in message and "about 3 h" in message
    assert "force_smartpi_calibration" in message and "no sun reaches the room" in message
    await calibration_report.async_notify_waiting(
        thermostat, {"mode": "heat", "notice": NOTICE_NO_POSITION, "waited_days": 0, "duration_s": 3 * H})
    assert "home position is not set" in create.call_args.args[1]
    assert thermostat.hass.bus.async_fire.call_count == 0


async def test_the_handler_side_function_sends_a_pending_notice_once(clock):
    algo = _learned()
    _prime(algo, clock, NIGHT)
    algo._start.model_reading.position = None
    _auto(algo)
    thermostat = _thermostat()
    tasks = []
    thermostat.hass.async_create_task = lambda coro: (tasks.append(coro.__qualname__), coro.close())
    calibration_report.schedule_report(thermostat, algo)
    calibration_report.schedule_report(thermostat, algo)
    assert tasks == ["async_notify_waiting"]


# -- the start of the pulses -------------------------------------------------------------------------------------------
class _Dt:
    state = "WAITING_HEAT_RESPONSE"
    heat_start_time = None
    last_outcome: dict = {}


def _update(pulse: MeasurePulse, allowed: bool, learning_stage: bool = True) -> None:
    pulse.update(0.0, TARGET, TARGET, VThermHvacMode_HEAT, cooling=False, heat_or_cool=True,
                 learning_stage=learning_stage, model_known=False, dt_est=_Dt(), start_allowed=allowed)


def test_a_pulse_starts_only_when_the_start_is_allowed():
    pulse = MeasurePulse()
    _update(pulse, False)
    assert not pulse.active
    _update(pulse, True)
    assert pulse.active


def test_the_pulses_of_the_direct_start_have_no_timing_rule(clock):
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="D",
                   learning_start="direct")
    start = algo._start
    assert start._start_allowed(VThermHvacMode_HEAT, True, False) is True            # no position
    start.model_reading.position = POSITION
    clock.wall = NOON
    start.setpoints.load({"since": NOON - 0.1 * DAY_S, "changes": [], "target": TARGET, "mode": "heat", "seen": NOON})
    assert start._start_allowed(VThermHvacMode_HEAT, True, False) is True            # light
    clock.wall = NIGHT
    start.setpoints.load({"since": NIGHT - 0.1 * DAY_S, "changes": [], "target": TARGET, "mode": "heat", "seen": NIGHT})
    assert start._start_allowed(VThermHvacMode_HEAT, True, False) is True            # dark
    start.setpoints.changes = [NIGHT - 0.5 * H]
    assert start._start_allowed(VThermHvacMode_HEAT, True, False) is True            # the setpoint just moved
    assert start._start_allowed(VThermHvacMode_HEAT, False, False) is True          # not in the learning stage


def test_a_requested_calibration_has_no_timing_rule_an_automatic_one_has(clock):
    algo = _learned()
    _prime(algo, clock, NOON, since_days=0.1, seen_days=None)
    start = algo._start
    assert algo.force_calibration() is True
    assert start._start_allowed(VThermHvacMode_HEAT, False, True) is True
    start.calibration.finish(RESULT_CANCELLED)
    start.calibration.begin(automatic=True)
    assert start._start_allowed(VThermHvacMode_HEAT, False, True) is False          # light
    _prime(algo, clock, NIGHT, since_days=0.1, seen_days=None)
    assert start._start_allowed(VThermHvacMode_HEAT, False, True) is False          # night, but no two days of history
    _prime(algo, clock, NIGHT, since_days=3, seen_days=None)
    assert start._start_allowed(VThermHvacMode_HEAT, False, True) is True


def test_an_automatic_calibration_runs_its_pulse_at_night_and_a_requested_one_at_once(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    _prime(algo, clock, NOON, seen_days=None)
    algo._start.calibration.begin(automatic=True)
    assert room.run(180, until=lambda: algo._start.pulse.for_calibration) is False   # daytime: no pulse
    algo._start.calibration.finish(RESULT_CANCELLED)
    algo.force_calibration()
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration) is True    # requested: starts at once


def test_a_request_takes_over_an_automatic_calibration_and_drops_its_night_wait(clock):
    algo = _learned()
    _prime(algo, clock, NOON, since_days=3, seen_days=None)
    start = algo._start
    start.calibration.begin(automatic=True)
    start.calibration.pulses = 1
    start.reading._done.append({"index": 7, "mode": "heat", "a_per_min": 0.05, "lag_s": 600.0, "b_per_min": 0.001,
                                "calibration": True, "at_s": clock.mono})   # the reading of its first pulse
    assert start._start_allowed(VThermHvacMode_HEAT, False, True) is False          # automatic: waits for the night
    assert algo.force_calibration() is True
    assert [d["index"] for d in start.reading._done if d.get("calibration")] == [7]   # kept for the next pulse
    cal = _calibration(algo)
    assert cal["last_request"] == REQUEST_TAKEN_OVER and cal["automatic"] is False and cal["pulses_done"] == 1
    assert start.calibration.in_progress and start._start_allowed(VThermHvacMode_HEAT, False, True) is True
    assert algo.force_calibration() is False and _calibration(algo)["last_request"] == "ignored: in progress"


# -- heating cuts ------------------------------------------------------------------------------------------------------
def test_the_cut_log_records_each_period_once_keeps_72_hours_and_a_bounded_size():
    log = CutLog()
    log.note(NIGHT, False)
    assert log.cuts == []
    log.note(NIGHT + 60.0, True)
    log.note(NIGHT + 120.0, True)
    log.note(NIGHT + H, False)
    assert log.cuts == [[NIGHT + 60.0, NIGHT + H]]
    log.note(NIGHT + 4 * DAY_S, False)
    assert log.cuts == []
    for i in range(LOG_MAX + 5):
        log.note(NIGHT + i * 120.0, True)
        log.note(NIGHT + i * 120.0 + 60.0, False)
    assert len(log.cuts) == LOG_MAX and log.cuts[-1][0] == NIGHT + (LOG_MAX + 4) * 120.0


def test_the_cut_log_survives_save_and_load_and_tolerates_a_missing_or_damaged_state():
    log = CutLog()
    log.note(NIGHT, True)
    log.note(NIGHT + H, False)
    log.note(NIGHT + 2 * H, True)
    restored = CutLog()
    restored.load(log.save())
    assert restored.cuts == [[NIGHT, NIGHT + H], [NIGHT + 2 * H, None]]
    assert CutLog().save() is None
    for damaged in (None, "x", {"cuts": "x"}, {"cuts": [[1.0], ["x", None], [NIGHT, NIGHT - 1.0]]}):
        restored.load(damaged)
        assert restored.cuts == []


def test_a_cut_is_expected_when_the_heating_was_unavailable_in_the_same_hours_of_one_of_the_two_previous_days():
    window = pulse_window_s(None)
    log = CutLog()
    assert cut_expected(NIGHT, log) is False
    log.cuts = [[NIGHT - DAY_S + window - 60.0, NIGHT - DAY_S + window + H]]       # yesterday, before the window ends
    assert cut_expected(NIGHT, log) is True
    log.cuts = [[NIGHT - 2 * DAY_S - 2 * H, NIGHT - 2 * DAY_S + 60.0]]             # two days ago, at the start
    assert cut_expected(NIGHT, log) is True
    log.cuts = [[NIGHT - DAY_S + window + 60.0, NIGHT - DAY_S + window + H]]       # after the window
    assert cut_expected(NIGHT, log) is False
    assert cut_expected(NIGHT, log, lag_s=H) is True                              # six lags: a longer window
    log.cuts = [[NIGHT - 3 * DAY_S, NIGHT - 3 * DAY_S + window]]                   # three days ago
    assert cut_expected(NIGHT, log) is False


def test_the_pulses_of_every_calibration_wait_while_a_cut_is_expected(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    algo._start.cuts.cuts = [[clock.wall - DAY_S + H, clock.wall - DAY_S + 2 * H]]
    assert algo.force_calibration() is True
    assert room.run(30, until=lambda: algo._start.pulse.for_calibration) is False
    algo._start.cuts.cuts = []
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration) is True


def test_the_pulses_of_the_learning_stage_ignore_the_cut_log(clock):
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="D",
                   learning_start="direct")
    algo._start.cuts.cuts = [[clock.wall - DAY_S, None]]
    assert algo._start._start_allowed(VThermHvacMode_HEAT, True, False) is True


def test_the_heating_unavailable_entity_feeds_the_cut_log_and_it_is_saved(clock):
    from types import SimpleNamespace

    from custom_components.vtherm_smartpi.const import CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY

    algo = _learned()
    states = {"input_boolean.cut": SimpleNamespace(state="on")}
    algo.learning_block.configure(SimpleNamespace(states=SimpleNamespace(get=states.get)),
                                  {CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY: "input_boolean.cut"})
    room = _Room(algo, clock)
    room.run(3)
    states["input_boolean.cut"] = SimpleNamespace(state="off")
    room.run(2, mode=VThermHvacMode_OFF)                                           # noted while off too
    assert len(algo._start.cuts.cuts) == 1 and algo._start.cuts.cuts[0][1] is not None
    restored = _learned(saved_state=algo.save_state())
    assert restored._start.cuts.cuts == algo._start.cuts.cuts


# -- the interruptions and the report ---------------------------------------------------------------------------------
def test_a_setpoint_change_during_a_pulse_is_recorded_with_its_time_and_the_calibration_goes_on(clock):
    algo, room = _start_pulse(clock)
    room.target = TARGET + 0.5
    room.tick()
    cal = _calibration(algo)
    assert [i["reason"] for i in cal["interruptions"]] == ["setpoint change"]
    assert cal["interruptions"][0]["at"] == datetime.fromtimestamp(clock.wall).isoformat()
    assert algo._start.calibration.in_progress and cal["automatic"] is False


def test_each_kind_of_interruption_has_its_plain_reason(clock):
    algo, room = _start_pulse(clock)
    room.run(1, mode=VThermHvacMode_OFF)
    assert [i["reason"] for i in _calibration(algo)["interruptions"]] == ["thermostat stopped"]
    algo, room = _start_pulse(clock)
    room.run(1, mode=VThermHvacMode_COOL)
    cal = _calibration(algo)
    assert [i["reason"] for i in cal["interruptions"]] == ["mode change"] and cal["result"] == RESULT_CANCELLED
    algo, room = _start_pulse(clock)
    algo.set_learning_enabled(False)
    cal = _calibration(algo)
    assert [i["reason"] for i in cal["interruptions"]] == ["learning paused"] and cal["result"] == RESULT_CANCELLED


def test_a_pulse_of_the_learning_stage_interrupted_is_not_a_calibration_interruption(clock):
    algo = SmartPI(hass=MagicMock(), cycle_min=10, minimal_activation_delay=0, minimal_deactivation_delay=0, name="L",
                   learning_start="direct")
    algo._start.pulse.interrupt(0.0, "thermostat stopped")
    assert algo._start.pulse.take_interruptions() == []


def test_the_report_is_taken_once_with_its_result_origin_and_interruptions(clock):
    algo, room = _start_pulse(clock)
    assert algo._start.take_report() is None
    room.target = TARGET + 0.5
    room.tick()
    room.target = TARGET
    assert room.run(600, until=lambda: algo._start.pulse.for_calibration)     # the next pulse
    algo.set_learning_enabled(False)
    report = algo._start.take_report()
    assert report["result"] == RESULT_CANCELLED and report["automatic"] is False
    assert [i["reason"] for i in report["interruptions"]] == ["setpoint change", "learning paused"]
    assert all(set(i) == {"reason", "at"} for i in report["interruptions"])
    assert report["duration_s"] == pulse_window_s(algo._start._lag_s("heat")) and report["duration_s"] >= 3 * H
    assert algo._start.take_report() is None


def test_a_learning_reset_gives_no_report_and_a_new_calibration_starts_with_no_interruption(clock):
    algo, room = _start_pulse(clock)
    room.target = TARGET + 0.5
    room.tick()
    algo.reset_learning()
    assert algo._start.take_report() is None
    cal = algo._start.calibration
    cal.begin(automatic=True)
    assert cal.interruptions == [] and cal.automatic is True


def test_the_calibration_flags_and_interruptions_survive_a_restart(clock):
    algo, room = _start_pulse(clock)
    algo._start.calibration.automatic = True
    room.target = TARGET + 0.5
    room.tick()
    other = _learned(saved_state=algo.save_state())
    cal = _calibration(other)
    assert cal["automatic"] is True and [i["reason"] for i in cal["interruptions"]] == ["setpoint change"]


# -- the event and the notification ----------------------------------------------------------------------------------
def _thermostat() -> MagicMock:
    thermostat = MagicMock()
    thermostat.entity_id, thermostat.unique_id, thermostat.name = "climate.room", "uid1", "Room"
    return thermostat


def _report(result: str = RESULT_CONFIRMED, interruptions=(), automatic: bool = False, retry: bool = False,
            responses: int = 2, heating_rate: str = "not read") -> dict:
    return {"result": result, "automatic": automatic, "mode": "heat", "duration_s": 4 * H, "pulses": 3,
            "response_confirmed": result == RESULT_CONFIRMED, "responses": responses, "heating_rate": heating_rate,
            "outcomes": ["accepted"] * responses, "retry": retry,
            "interruptions": [{"reason": r, "at": "2026-01-15T02:10:00"} for r in interruptions]}


@pytest.fixture
def notifier():
    with patch.object(calibration_report.persistent_notification, "async_create") as create, patch.object(
            calibration_report.persistent_notification, "async_dismiss") as dismiss, patch.object(
            calibration_report.translation, "async_get_translations", new=AsyncMock(return_value={})):
        yield create, dismiss


async def test_the_event_carries_the_result_origin_interruptions_and_what_was_measured(notifier):
    thermostat = _thermostat()
    report = _report(RESULT_TIME_LIMIT, ("setpoint change",), automatic=True, retry=True, responses=1)
    await calibration_report.async_report_calibration(thermostat, report)
    event, payload = thermostat.hass.bus.async_fire.call_args.args
    assert event == "vtherm_smartpi_event"
    assert payload == {"entity_id": "climate.room", "type": "calibration_ended", "result": "time limit",
                       "automatic": True, "interruptions": report["interruptions"], "pulses": 3,
                       "response_confirmed": False, "responses": 1, "heating_rate": "not read",
                       "outcomes": ["accepted"], "retry": True}


async def test_an_unconfirmed_calibration_notifies_when_the_user_can_act(notifier):
    create, dismiss = notifier
    thermostat = _thermostat()
    await calibration_report.async_report_calibration(thermostat, _report(RESULT_PULSES_DONE, automatic=True, retry=True))
    assert create.call_count == 0 and dismiss.call_count == 0          # SmartPI asks for it again: event only
    await calibration_report.async_report_calibration(thermostat, _report(RESULT_PULSES_DONE, automatic=True))
    await calibration_report.async_report_calibration(thermostat, _report(RESULT_TIME_LIMIT, ("mode change",)))
    assert create.call_count == 2 and dismiss.call_count == 0
    assert {c.kwargs["notification_id"] for c in create.call_args_list} == {"vtherm_smartpi_calibration_uid1"}
    message = create.call_args.args[1]
    assert "Room" in message and "mode change" in message and "2026-01-15 02:10" in message
    assert "do not agree with each other" in message and "request a calibration again" in message
    assert "keep the setpoint unchanged" not in message and "Room" in create.call_args.kwargs["title"]
    assert "No pulse was interrupted" in create.call_args_list[0].args[1]
    thermostat.unique_id = None
    assert calibration_report.notification_id(thermostat) == "vtherm_smartpi_calibration_climate.room"


def test_the_message_says_what_happened_what_it_means_and_what_to_do():
    words: dict = {}
    few = calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE, responses=1, heating_rate="disagree"))
    assert "pulses done" in few and "Too few heating responses could be measured: 1 for 3 pulses." in few
    assert "The heating rate readings do not agree." in few and "goes on with the values it has learned" in few
    retry = calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE, retry=True))
    assert "try again by itself" in retry
    moved = calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE, ("setpoint change",)))
    assert "A pulse lasts about 4 h: keep the setpoint unchanged" in moved
    cancelled = calibration_report.compose(words, "Room", _report(RESULT_CANCELLED, ("learning paused",)))
    assert "heating responses" not in cancelled and "learning paused" in cancelled


async def test_a_confirmed_calibration_dismisses_the_notification_even_with_interruptions(notifier):
    create, dismiss = notifier
    thermostat = _thermostat()
    await calibration_report.async_report_calibration(thermostat, _report(interruptions=("setpoint change",)))
    assert create.call_count == 0
    dismiss.assert_called_once_with(thermostat.hass, "vtherm_smartpi_calibration_uid1")


async def test_a_failure_of_the_report_is_logged_and_never_raised(notifier, caplog):
    thermostat = _thermostat()
    thermostat.hass.bus.async_fire.side_effect = RuntimeError("bus")
    await calibration_report.async_report_calibration(thermostat, _report(RESULT_CANCELLED))
    assert "Calibration report failed" in caplog.text


async def test_the_handler_side_function_sends_a_pending_report_once(clock):
    algo, _room = _start_pulse(clock)
    algo.set_learning_enabled(False)
    thermostat = _thermostat()
    tasks = []
    thermostat.hass.async_create_task = lambda coro: (tasks.append(coro), coro.close())
    calibration_report.schedule_report(thermostat, algo)
    calibration_report.schedule_report(thermostat, algo)
    assert len(tasks) == 1


def test_every_word_of_the_report_is_translated_in_english_french_and_german():
    import json
    import re
    from pathlib import Path

    folder = Path(calibration_report.__file__).parents[1] / "translations"
    for language in ("en", "fr", "de"):
        issues = json.loads((folder / f"{language}.json").read_text(encoding="utf-8"))["issues"]
        for key in calibration_report._KEYS.values():
            assert issues[key]["title"]
        for key, english in calibration_report._TEXTS.items():
            placeholders = set(re.findall(r"{\w+}", english))
            assert issues[key]["title"] and set(re.findall(r"{\w+}", issues[key]["title"])) == placeholders, key
        for key, english in calibration_report._NOTICE_TEXTS.items():
            placeholders = set(re.findall(r"{\w+}", english))
            assert issues[key]["title"] and set(re.findall(r"{\w+}", issues[key]["description"])) == placeholders, key
        report = issues["calibration_report"]
        for placeholder in ("{name}", "{result}", "{details}", "{meaning}", "{action}"):
            assert placeholder in report["description"]
        assert "{name}" in report["title"]
