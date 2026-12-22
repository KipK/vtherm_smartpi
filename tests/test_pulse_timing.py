"""Timing of the measurement pulses: the quiet window, the setpoint log, the automatic calibration after an upgrade, the
gate on the start of the pulses, and the end-of-calibration report."""

from __future__ import annotations

from datetime import datetime, timezone
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT, VThermHvacMode_OFF
from custom_components.vtherm_smartpi.smartpi import auto_calibration, calibration_report
from custom_components.vtherm_smartpi.smartpi import pulse_timing as pt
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
    CUT_LOG_MAX,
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

from .test_smartpi_calibration import (  # noqa: F401
    TARGET,
    _calibration,
    _Clock,
    _cut_room,
    _learned,
    _remember_cuts,
    _Room,
    _start_pulse,
    clock,
)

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
    assert len(log.changes) == LOG_MAX == 256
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
    for i in range(CUT_LOG_MAX + 5):
        log.note(NIGHT + i * 120.0, True)
        log.note(NIGHT + i * 120.0 + 60.0, False)
    assert len(log.cuts) == CUT_LOG_MAX and log.cuts[-1][0] == NIGHT + (CUT_LOG_MAX + 4) * 120.0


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
    log.cuts = [[NIGHT - DAY_S + window - 2 * H, NIGHT - DAY_S + window + H]]      # yesterday, 2 h of it in the window
    assert cut_expected(NIGHT, log) is True
    log.cuts = [[NIGHT - 2 * DAY_S - 2 * H, NIGHT - 2 * DAY_S + 2 * H]]            # two days ago, 2 h of it in the window
    assert cut_expected(NIGHT, log) is True
    log.cuts = [[NIGHT - DAY_S + window + 60.0, NIGHT - DAY_S + window + 3 * H]]   # after the window
    assert cut_expected(NIGHT, log) is False
    assert cut_expected(NIGHT, log, lag_s=H) is True                              # six lags: a longer window
    log.cuts = [[NIGHT - 3 * DAY_S, NIGHT - 3 * DAY_S + window]]                   # three days ago
    assert cut_expected(NIGHT, log) is False


def test_the_pulses_of_every_calibration_wait_while_a_cut_is_expected(clock):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    algo._start.cuts.cuts = [[clock.wall - DAY_S + H, clock.wall - DAY_S + 3 * H]]
    algo._start.cuts.since = clock.wall - 3 * DAY_S              # the log covers the days looked at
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


# -- the forecast of a heating cut: what makes a window refused ---------------------------------------------------------
def _log_of(*cuts: tuple[float, float | None]) -> CutLog:
    log = CutLog()
    log.cuts = [list(c) for c in cuts]
    return log


def _in_day(d: int, *spans: tuple[float, float | None]) -> list[tuple[float, float | None]]:
    """Cuts given as seconds after the start of the hours looked at of the day ``d`` before ``NIGHT``."""
    return [(NIGHT - d * DAY_S + a, None if b is None else NIGHT - d * DAY_S + b) for a, b in spans]


def _pattern(d: int, offset: float, period: float, length: float, window: float) -> list[tuple[float, float | None]]:
    """Cuts of ``length`` every ``period``, the first ``offset`` after the start of the hours looked at of day ``d``."""
    spans, start = [], offset
    while start + length <= window:
        spans.append((start, start + length))
        start += period
    return _in_day(d, *spans)


def test_an_empty_log_and_a_log_without_cut_in_the_hours_looked_at_expect_no_cut():
    window = pulse_window_s(None)
    assert cut_expected(NIGHT, CutLog()) is False
    assert cut_expected(NIGHT, _log_of(*_in_day(1, (window + 600.0, window + 3 * H)))) is False   # after the window
    assert cut_expected(NIGHT, _log_of(*_in_day(1, (-3 * H, -600.0)))) is False                  # before the window


def test_a_cut_of_two_hours_in_the_hours_looked_at_is_expected_on_either_day():
    assert cut_expected(NIGHT, _log_of(*_in_day(1, (1800.0, 1800.0 + 2 * H)))) is True
    assert cut_expected(NIGHT, _log_of(*_in_day(2, (1800.0, 1800.0 + 2 * H)))) is True


def test_the_longest_cut_and_the_share_allowed_follow_the_shortest_heating_step():
    from custom_components.vtherm_smartpi.smartpi.calibration import CALIBRATION_HEAT_MIN_S

    assert pt.CUT_LONGEST_MAX_S == CALIBRATION_HEAT_MIN_S / 4.0 == 1800.0 and pt.CUT_SHARE_MAX == 0.25


def test_brief_recurring_cuts_do_not_expect_a_cut():
    window = pulse_window_s(None)
    for length, period in ((120.0, 1200.0), (600.0, 3000.0)):         # 2 min every 20 min, 10 min every 50 min
        spans = _pattern(1, 600.0, period, length, window) + _pattern(2, 600.0, period, length, window)
        total = sum(b - a for a, b in _pattern(1, 600.0, period, length, window))
        assert length < pt.CUT_LONGEST_MAX_S and total <= pt.CUT_SHARE_MAX * window
        assert cut_expected(NIGHT, _log_of(*spans)) is False, (length, period)


def test_cuts_that_make_up_most_of_the_hours_looked_at_expect_a_cut_whatever_their_length():
    window = pulse_window_s(None)
    spans = _pattern(1, 0.0, 1800.0, 1260.0, window)                    # 21 min every 30 min: 70 %
    assert 1260.0 < pt.CUT_LONGEST_MAX_S and sum(b - a for a, b in spans) > pt.CUT_SHARE_MAX * window
    assert cut_expected(NIGHT, _log_of(*spans)) is True
    assert cut_expected(NIGHT, _log_of(*_pattern(2, 0.0, 1800.0, 1260.0, window))) is True


def test_a_single_cut_is_expected_just_above_the_longest_cut_allowed_and_not_just_below():
    lag = H                                          # six hours looked at: the share stays low for either length
    assert pulse_window_s(lag) == 6 * H
    for d in (1, 2):
        below = _log_of(*_in_day(d, (900.0, 900.0 + pt.CUT_LONGEST_MAX_S - 60.0)))
        above = _log_of(*_in_day(d, (900.0, 900.0 + pt.CUT_LONGEST_MAX_S + 60.0)))
        assert cut_expected(NIGHT, below, lag) is False and cut_expected(NIGHT, above, lag) is True


def test_a_cut_is_counted_only_for_the_part_inside_the_hours_looked_at():
    lag = H
    window = pulse_window_s(lag)
    short = 20 * 60.0
    assert short < pt.CUT_LONGEST_MAX_S
    for d in (1, 2):
        before = _log_of(*_in_day(d, (-4 * H, short)))                       # begins long before, 20 min inside
        after = _log_of(*_in_day(d, (window - short, window + 5 * H)))       # 20 min inside, ends long after
        assert cut_expected(NIGHT, before, lag) is False and cut_expected(NIGHT, after, lag) is False
    inside_long = _log_of(*_in_day(1, (-600.0, pt.CUT_LONGEST_MAX_S + 1800.0)))
    assert cut_expected(NIGHT, inside_long, lag) is True                      # 1 h 30 min of it inside


def test_a_cut_still_open_lasts_up_to_now_and_is_clipped_to_the_hours_looked_at():
    window = pulse_window_s(None)
    assert cut_expected(NIGHT, _log_of(*_in_day(1, (600.0, None)))) is True            # open since the previous day
    assert cut_expected(NIGHT, _log_of(*_in_day(2, (-H, None)))) is True
    assert cut_expected(NIGHT, _log_of((NIGHT - 600.0, None))) is False               # open since ten minutes: not yet
    assert cut_expected(NIGHT, _log_of((NIGHT - 3 * H, None))) is False
    assert cut_expected(NIGHT, _log_of(*_in_day(1, (window - 1200.0, None)))) is False   # 20 min inside the window


def test_the_log_closes_a_cut_left_open_by_a_gap_in_the_observation_at_the_last_sight():
    log = CutLog()
    log.note(NIGHT, False)
    log.note(NIGHT + 60.0, True)
    log.note(NIGHT + 120.0, True)
    assert log.seen == NIGHT + 120.0 and log.cuts == [[NIGHT + 60.0, None]]
    log.note(NIGHT + 180.0, True)                    # no gap: the cut goes on
    after = NIGHT + 180.0 + pt.LOG_GAP_S + 1.0
    log.note(after, False)                           # Home Assistant was away: the cut ended when it was last seen
    assert log.cuts == [[NIGHT + 60.0, NIGHT + 180.0]] and log.seen == after
    other = CutLog()
    other.note(NIGHT, True)
    other.note(NIGHT + 60.0, True)
    other.note(NIGHT + 60.0 + pt.LOG_GAP_S + 1.0, True)    # and the heating is unavailable again: a new cut
    assert other.cuts == [[NIGHT, NIGHT + 60.0], [NIGHT + 60.0 + pt.LOG_GAP_S + 1.0, None]]
    last = CutLog()
    last.note(NIGHT, True)
    last.note(NIGHT + pt.LOG_GAP_S - 1.0, False)      # a short silence does not change the usual closing
    assert last.cuts == [[NIGHT, NIGHT + pt.LOG_GAP_S - 1.0]]


def test_the_log_saves_what_it_last_saw_and_how_far_it_covers_and_loads_an_older_state():
    assert CutLog().seen is None and CutLog().since is None
    log = CutLog()
    log.note(NIGHT, False)
    assert log.seen == NIGHT
    log.note(NIGHT + 600.0, True)
    log.note(NIGHT + 900.0, False)
    log.note(NIGHT + 2 * H, True)
    log.since = NIGHT - H                            # how far the log covers
    restored = CutLog()
    restored.load(log.save())
    assert restored.cuts == [[NIGHT + 600.0, NIGHT + 900.0], [NIGHT + 2 * H, None]]
    assert restored.seen == NIGHT + 2 * H and restored.since == NIGHT - H
    old = CutLog()
    old.load({"cuts": [[NIGHT, NIGHT + H], [NIGHT + 2 * H, None]]})          # a state saved without them
    assert old.cuts == [[NIGHT, NIGHT + H], [NIGHT + 2 * H, None]] and old.seen is None and old.since is None
    old.note(NIGHT + 10 * H, False)                                          # no gap check without ``seen``: as before
    assert old.cuts[-1] == [NIGHT + 2 * H, NIGHT + 10 * H]
    for damaged in ({"cuts": [], "seen": "x", "since": "y"}, {"seen": [1], "since": {}}):
        restored.load(damaged)
        assert restored.cuts == [] and restored.seen is None and restored.since is None


def test_the_log_keeps_the_cuts_of_72_hours_of_five_minute_cycles_and_knows_where_its_coverage_begins():
    log = CutLog()
    first = NIGHT
    last = first + 80 * H                              # the hours before the last 72 are dropped
    wall = first
    while wall <= last:
        log.note(wall, int((wall - first) // 60.0) % 5 == 0)       # one minute of lockout every five minutes
        wall += 60.0
    assert len(log.cuts) >= 72 * 12 - 1 and log.cuts[0][0] <= last - 2 * DAY_S
    assert log.since is not None and log.since > first
    assert cut_expected(last, log) is False            # 20 % of every hour looked at: nothing to wait for


def test_a_log_that_cannot_cover_a_day_counts_no_history_for_it():
    long_cut = [(600.0, 600.0 + 2 * H)]
    for covered_days in (2.5, 1.5, 0.5):
        two_days_ago = _log_of(*_in_day(2, *long_cut))
        two_days_ago.since = NIGHT - covered_days * DAY_S
        assert cut_expected(NIGHT, two_days_ago) is (covered_days >= 2.0), covered_days
        yesterday = _log_of(*_in_day(1, *long_cut))
        yesterday.since = NIGHT - covered_days * DAY_S
        assert cut_expected(NIGHT, yesterday) is (covered_days >= 1.0), covered_days


def test_a_long_cut_observed_in_the_covered_part_of_a_day_counts_even_when_the_day_begins_before_the_coverage():
    log = CutLog()
    log.note(NIGHT - DAY_S - 2 * H, False)                   # observed from two hours before yesterday's hours
    restored = CutLog()
    restored.load(log.save())                                 # a restart with no cut logged keeps the coverage
    assert restored.since == NIGHT - DAY_S - 2 * H and restored.seen == NIGHT - DAY_S - 2 * H
    late = CutLog()
    late.load({"cuts": [], "seen": NIGHT - DAY_S + 600.0, "since": NIGHT - DAY_S + 600.0})   # coverage from 00:10
    for wall in range(int(NIGHT - DAY_S + 1800.0), int(NIGHT - DAY_S + 1800.0 + 2 * H), 60):
        late.note(float(wall), True)
    late.note(NIGHT - DAY_S + 1800.0 + 2 * H, False)          # two hours of cut, wholly observed
    assert cut_expected(NIGHT, late) is True
    short = _log_of(*_in_day(1, (0.0, 2 * H)))                # the same cut, mostly before the coverage
    short.since = NIGHT - DAY_S + 2 * H - 600.0
    assert cut_expected(NIGHT, short) is False                 # ten observed minutes only


# -- the pulses of a calibration under brief recurring cuts, the notice and the reason of a wait -------------------------
def test_the_automatic_calibration_asks_for_its_pulse_at_night_with_brief_recurring_cuts(clock):
    algo, room, cut = _cut_room(clock)                  # 2 minutes of lockout every 20 minutes
    clock.wall = NIGHT - 5 * H
    room.run(240)
    _prime(algo, clock, NIGHT)
    _remember_cuts(algo, clock, cut)
    assert algo._start.calibration.in_progress is False
    assert room.run(60, until=lambda: algo._start.calibration.in_progress) is True
    assert algo._start.calibration.automatic is True and algo._start.auto.attempts == {"heat": 1}
    assert room.run(60, until=lambda: algo._start.pulse.for_calibration) is True


def test_a_request_takes_over_an_automatic_calibration_and_its_pulse_starts_by_day_with_brief_cuts(clock):
    algo, room, cut = _cut_room(clock)
    clock.wall = NOON - 5 * H
    room.run(240)
    _prime(algo, clock, NOON, since_days=3, seen_days=None)
    _remember_cuts(algo, clock, cut)
    algo._start.calibration.begin(automatic=True)
    assert room.run(30, until=lambda: algo._start.pulse.for_calibration) is False     # daytime: it waits for the night
    assert _calibration(algo)["waiting_reason"] == "quiet night"
    assert algo.force_calibration() is True and _calibration(algo)["automatic"] is False
    assert room.run(30, until=lambda: algo._start.pulse.for_calibration) is True


def test_the_published_reason_of_an_automatic_wait_names_the_first_condition_that_fails(clock):
    algo, room, _cut = _cut_room(clock, period_s=0.0)
    clock.wall = NOON - 5 * H
    room.run(240)

    def reason(wall: float, since_days: float = 3.0, changes: tuple[float, ...] = (), long_cut: bool = True):
        _prime(algo, clock, wall, since_days=since_days, seen_days=None)
        start = algo._start
        start.setpoints.changes = list(changes)
        start.cuts.cuts = [[wall - DAY_S + 600.0, wall - DAY_S + 600.0 + 2 * H]] if long_cut else []
        start.cuts.since = wall - 3 * DAY_S
        start.calibration.begin(automatic=True)
        room.tick()
        assert start.calibration.in_progress and not start.pulse.active
        return _calibration(algo)["waiting_reason"]

    assert reason(NOON) == "quiet night"                                                   # light, and a cut expected
    assert reason(NIGHT, changes=(NIGHT - 0.5 * H,)) == "steady setpoint"
    assert reason(NIGHT, since_days=1.5) == "setpoint history"
    assert reason(NIGHT, changes=(NIGHT - DAY_S + H,)) == "setpoint history"
    assert reason(NIGHT) == "heating cut expected"
    algo._start.calibration.finish(RESULT_CANCELLED)
    room.tick()
    assert _calibration(algo)["waiting_reason"] is None


def test_a_wait_refused_only_by_an_expected_cut_gives_the_cut_notice_not_the_night_one(clock):
    algo = _learned()
    start = algo._start

    def look(wall: float) -> None:
        _prime(algo, clock, wall)
        start.cuts.cuts = [[wall - DAY_S + 600.0, wall - DAY_S + 600.0 + 2 * H]]
        start.cuts.since = wall - 3 * DAY_S
        assert _auto(algo) is False

    assert auto_calibration.NOTICE_HEATING_CUT not in (NOTICE_NO_NIGHT, NOTICE_NO_POSITION)
    start.auto.waited = {"heat": AUTO_CALIBRATION_NOTICE_S - 600.0}
    look(NIGHT)
    assert start.take_notice() is None                 # the notice is due 10 minutes later
    look(NIGHT + 1200.0)
    notice = start.take_notice()
    assert notice["notice"] == auto_calibration.NOTICE_HEATING_CUT and notice["mode"] == "heat"
    assert start.take_notice() is None                 # taken once
    look(NIGHT + 1800.0)
    assert start.take_notice() is None                 # and given once per wait


def test_the_kind_of_notice_follows_the_last_dark_window_refused_not_the_hour_of_the_threshold(clock):
    algo = _learned()
    start = algo._start
    start.auto.waited = {"heat": AUTO_CALIBRATION_NOTICE_S - 1200.0}

    def look(wall: float) -> None:
        _prime(algo, clock, wall)
        start.cuts.cuts = [[wall - DAY_S + 600.0, wall - DAY_S + 600.0 + 2 * H]]
        start.cuts.since = wall - 3 * DAY_S
        assert _auto(algo) is False

    look(NIGHT)                                        # a dark window refused by the cut
    assert start.take_notice() is None
    look(NOON + DAY_S)                                 # then by day: the night fails first, the threshold is crossed
    look(NOON + DAY_S + 1800.0)
    notice = start.take_notice()
    assert notice["notice"] == auto_calibration.NOTICE_HEATING_CUT and notice["mode"] == "heat"


def test_the_last_refusal_of_a_dark_window_is_saved_and_dropped_with_the_wait():
    auto = auto_calibration.AutoCalibration()
    auto.note_wait(0.0, "heat", True, pt.REASON_NIGHT)
    assert auto.refused == {}                          # the night itself says nothing of a dark window
    auto.note_wait(60.0, "heat", True, pt.REASON_STEADY)
    auto.note_wait(120.0, "heat", True, pt.REASON_CUT)
    auto.note_wait(180.0, "heat", True, pt.REASON_NIGHT)
    assert auto.refused == {"heat": pt.REASON_CUT}
    saved = auto.save()
    loaded = auto_calibration.AutoCalibration()
    loaded.load(saved)
    assert loaded.refused == {"heat": pt.REASON_CUT}
    older = {key: value for key, value in saved.items() if key != "refused"}
    loaded.load(older)
    assert loaded.refused == {}
    auto.started(300.0, "heat")
    assert auto.refused == {}


def test_a_wait_for_the_night_keeps_its_notice_when_a_cut_is_expected_too(clock):
    algo = _learned()
    start = algo._start
    start.auto.waited = {"heat": AUTO_CALIBRATION_NOTICE_S - 600.0}
    for wall in (NOON, NOON + 1200.0):                  # light: the night is the first thing that fails
        _prime(algo, clock, wall)
        start.cuts.cuts = [[wall - DAY_S + 600.0, wall - DAY_S + 600.0 + 2 * H]]
        start.cuts.since = wall - 3 * DAY_S
        assert _auto(algo) is False
    assert start.take_notice()["notice"] == NOTICE_NO_NIGHT


def test_the_notice_of_a_cut_does_not_advise_a_manual_request():
    notice = {"mode": "heat", "notice": auto_calibration.NOTICE_HEATING_CUT, "waited_days": 3, "duration_s": 3 * H}
    text = calibration_report.compose_notice({}, "Room", notice)
    night = calibration_report.compose_notice({}, "Room", dict(notice, notice=NOTICE_NO_NIGHT))
    assert text != night and "force_smartpi_calibration" in night and "force_smartpi_calibration" not in text
    assert "Room" in text and ("cut" in text.lower() or "unavailable" in text.lower())


def test_the_end_report_of_a_calibration_that_never_pulsed_names_the_cut_and_does_not_advise_a_new_request():
    ended = dict(_report(RESULT_TIME_LIMIT, responses=0), pulses=0)
    plain = calibration_report.compose({}, "Room", ended)
    assert "request a calibration again" in plain
    cut = calibration_report.compose({}, "Room", dict(ended, waiting_reason="heating cut expected"))
    assert "request a calibration again" not in cut and "cut" in cut.lower()


def test_the_end_report_of_a_cancelled_calibration_does_not_blame_an_expected_cut():
    cancelled = dict(_report(RESULT_CANCELLED, ("learning paused",)), pulses=0, waiting_reason="heating cut expected")
    text = calibration_report.compose({}, "Room", cancelled)
    plain = calibration_report.compose({}, "Room", dict(cancelled, waiting_reason=None))
    assert text == plain and "heating cut was expected" not in text


def test_the_texts_about_a_cut_say_that_a_requested_calibration_also_waits_while_a_cut_is_expected_after_the_request():
    notice = {"mode": "heat", "notice": auto_calibration.NOTICE_HEATING_CUT, "waited_days": 3, "duration_s": 3 * H}
    ended = dict(_report(RESULT_TIME_LIMIT, responses=0), pulses=0, waiting_reason="heating cut expected")
    for text in (calibration_report.compose_notice({}, "Room", notice), calibration_report.compose({}, "Room", ended)):
        assert "same reason" not in text
        assert "also waits while a heating cut is expected in the hours after the request" in text
        assert "starts at other hours" in text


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
    assert "pulses done" in few and "Pulses that ran: 3. Pulses that gave a usable measurement: 1." in few
    assert "The heating rate readings do not agree." in few and "goes on with the values it has learned" in few
    assert few.index("not a fault") < few.index("Pulses that ran")
    assert "will not start another calibration by itself" in few and "en/best_practices.md#when-to-ask" in few
    assert "fr/bonnes_pratiques.md#quand" in calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE), "fr")
    retry = calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE, retry=True))
    assert "try again by itself" in retry
    moved = calibration_report.compose(words, "Room", _report(RESULT_PULSES_DONE, ("setpoint change",)))
    assert "A pulse lasts about 4 h: keep the setpoint unchanged" in moved
    cancelled = calibration_report.compose(words, "Room", _report(RESULT_CANCELLED, ("learning paused",)))
    assert "heating responses" not in cancelled and "learning paused" in cancelled


def test_the_message_names_why_pulses_gave_no_usable_measurement_and_counts_each_cause():
    report = dict(_report(RESULT_PULSES_DONE, responses=0),
                  outcomes=["temperature rise too small", "too few temperature changes", "eight fits"])
    text = calibration_report.compose({}, "Room", report)
    assert "too small to be read with the room sensor (2)" in text and "not clear enough to be read (1)" in text
    one = calibration_report.compose({}, "Room", dict(report, responses=1, outcomes=["accepted", "no heating seen"]))
    assert "no effect of the heating was seen (1)" in one and "not clear enough" not in one
    none = calibration_report.compose({}, "Room", dict(report, outcomes=[]))
    assert "Why pulses gave" not in none


def test_the_message_of_a_calibration_without_a_pulse_names_the_room_past_the_setpoint_on_the_side_of_the_mode():
    ended = dict(_report(RESULT_TIME_LIMIT, responses=0), pulses=0, outcomes=[])
    plain = calibration_report.compose({}, "Room", ended)
    assert "No pulse reached its heating step." in plain and "Pulses that ran" not in plain
    warm = calibration_report.compose({}, "Room", dict(ended, room_past_setpoint=True, retry=True))
    assert "more than 0.2 °C above the setpoint" in warm and "close to the current room temperature" in warm
    assert "nothing to do" not in warm
    cold = calibration_report.compose({}, "Room", dict(ended, room_past_setpoint=True, mode="cool"))
    assert "more than 0.2 °C below the setpoint" in cold
    ran = calibration_report.compose({}, "Room", dict(ended, room_past_setpoint=True, pulses=1))
    assert "above the setpoint" not in ran


@pytest.mark.parametrize("offset, past", [(1.0, True), (-1.0, False)])
def test_the_report_tells_a_calibration_held_back_by_the_room_past_the_setpoint(clock, offset, past):
    algo = _learned()
    room = _Room(algo, clock)
    room.run(240)
    assert algo.force_calibration() is True
    for _ in range(30):
        room.target = room.temp - offset
        room.tick()
    assert algo._start.calibration.in_progress and algo._start.calibration.pulses == 0
    algo._start.calibration.finish(RESULT_TIME_LIMIT)
    assert algo._start.take_report()["room_past_setpoint"] is past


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
