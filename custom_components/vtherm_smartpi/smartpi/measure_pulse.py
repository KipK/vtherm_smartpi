"""Measurement pulses of the learning stage.

While the first model is not published and the PI drives the command (``learning_start`` "direct"), a pulse replaces
the PI command for a short sequence that gives the learning what the hysteresis gave it: a dead time after a
start and a measurement event (a step and the peak that follows the stop). A pulse has three steps:

1. rest: no heating for ``PULSE_REST_MAX_S``, or until the room is ``PULSE_REST_UNDER_C`` on the demand side of the
   setpoint (under it in HEAT, over it in COOL) if that comes first;
2. heating at full power until the dead-time estimator has detected the response to that start (its own detection,
   unchanged) and the rise stands out of the sensor and, while the step has lasted less than
   ``PULSE_HEAT_EXTEND_MAX_S``, the room is back within ``PULSE_HEAT_BACK_C`` of the demand side of the setpoint (so
   that the stop starts high and lasts long enough to show its peak; past that time the step ends on the rise alone),
   or for ``PULSE_HEAT_MAX_S`` at most, or as soon as the room is ``PULSE_HEAT_OVER_C`` on the other side of the setpoint
   (over it in HEAT, under it in COOL, also while the heat is unavailable); in the last two cases the pulse gives no
   measure of the dead time after a start, and the stop step still runs;
3. stop until the measurement event of the pulse (smartpi/measure_event.py) is closed: its cut has been seen and its
   peak search has ended, or for ``PULSE_STOP_MAX_S`` at most; the PI takes over earlier when the room is
   ``PULSE_TAKEOVER_C`` on the demand side of the setpoint and one step of the sensor lower than at the start of
   the stop, and in any case at the cap (``PULSE_TAKEOVER_CAP_C``, or the calibration's own cap).

A pulse starts at the first calculation where the room is at or on the demand side of the setpoint and no more than
``PULSE_START_UNDER_C`` on it and where the command of the previous calculation was under ``PULSE_START_MAX_COMMAND``
(a heating already at that power is a full-power start the estimator measures; while the room is further away the PI
regulates), at most
``PULSE_MAX_COUNT`` times per mode and blank start and ``PULSE_MIN_GAP_S`` after the end of the previous one, while the
learning stage lasts and the readings have kept no values in the mode or the response model of the mode
(smartpi/response_model.py) is not published. Once ``PULSE_MAX_COUNT`` pulses of a mode are done, further pulses may
start under the same condition, ``PULSE_EXTRA_GAP_S`` after the end of the previous one (the caller adds its own timing
rule through ``start_allowed``). A request of the user during the learning
stage (``force``) starts one pulse as soon as the room is within the start window of a calibration pulse
(``CALIBRATION_START_OVER_C`` past the setpoint to ``PULSE_START_UNDER_C`` on the demand side), with no gap; it counts
like the others. A calibration
(smartpi/calibration.py) starts pulses in either start mode, with its own count and its own limits (``limits``, given
by the calibration: start window, gap, rest, heating step and stop); those pulses do not count for the learning stage.
A pulse that ends before its heating step does not count, for the learning stage or for its calibration: neither in the
count of its mode (``PULSE_MAX_COUNT``, the published ``pulses_done``) nor for the gap, so the next one may start at once.
It is a pulse interrupted in its rest by a restart, a stop of the thermostat, a change of the setpoint or of mode, the end
of the learning stage or the cancellation of its calibration (not resumed), and a pulse of the learning stage whose rest
ends with the room ``PULSE_HEAT_OVER_C`` or more on the other side of the setpoint: it ends at once, with no heating
(the room is already past the setpoint, a start would only be stopped at the next calculation); the rest of a
calibration pulse goes on instead while the room is that far past the setpoint. A pulse interrupted in
its heating or stop step counts (when its calibration ends, a pulse in its rest ends at once and a pulse in its heating
step goes to its stop step). A calibration pulse cut short by a stop or a block of the learning is given back to its
calibration (smartpi/calibration.py). A pulse whose heating step cannot
be followed by the dead-time estimator (it did not arm its detection on that start) ends at once and counts; while the
emitter delivers nothing (``delivering`` False: the heating-unavailable entity, smartpi/learning_block.py) the start the
estimator must arm on is the return of the heat. A detection armed on the start of the step and stopped by such a cut
(the heat back too soon for a new start of the estimator) does not end the pulse: its heating step goes on as one whose
detection was stopped (outcome "aborted"), until the rise is seen or one of its limits.
The sequence is the same in COOL, mirrored.

The command, the learning, the measurement events and the dead-time estimator see a pulse as an on/off command:
the algorithm applies it immediately and feeds the estimator after the commit. The readings of the events they cause
(smartpi/event_reading.py) give the gains of the learning stage (smartpi/gains.py) their heating rate.
"""
from __future__ import annotations

import time
from typing import Any

from .auto_calibration import AUTO_CALIBRATION_RETRY_S
from .calibration import CALIBRATION_START_OVER_C
from .sensor_step import sensor_step
from .timestamp_utils import monotonic_to_wall_ts, wall_to_monotonic_ts

PULSE_REST_MAX_S = 45.0 * 60.0
PULSE_REST_UNDER_C = 0.5
PULSE_HEAT_MAX_S = 120.0 * 60.0
PULSE_STOP_MAX_S = 4.0 * 3600.0
PULSE_TAKEOVER_C = 0.5
PULSE_TAKEOVER_CAP_C = 0.8  # the PI takes over at this distance on the demand side, whatever the room did since the stop
PULSE_HEAT_BACK_C = 0.1     # the heating step goes on until the room is at most this far on the demand side ...
PULSE_HEAT_EXTEND_MAX_S = 30.0 * 60.0   # ... while the step has lasted less than this; then it ends on the rise alone
PULSE_START_UNDER_C = 0.3   # no pulse starts while the room is further than this on the demand side of the setpoint
PULSE_START_MAX_COMMAND = 0.8   # nor while the command of the previous calculation is at or over this share of full power
PULSE_HEAT_OVER_C = 0.3     # the heating step ends when the room is this far on the other side of the setpoint
PULSE_MIN_GAP_S = 6.0 * 3600.0
PULSE_MAX_COUNT = 3
PULSE_RESTART_WAIT_S = 600.0   # no pulse of the learning stage starts this long after the first calculation of a restart
PULSE_EXTRA_GAP_S = AUTO_CALIBRATION_RETRY_S   # gap after the end of the previous pulse, beyond the first PULSE_MAX_COUNT

# Endings of a calibration pulse that the calibration report names (plain words); a pulse ended by the calibration
# itself or by its own limits is not an interruption.
INTERRUPTIONS = {"setpoint change": "setpoint change", "mode change": "mode change",
                 "thermostat stopped": "thermostat stopped", "power shedding": "thermostat stopped"}

STATE_IDLE = "idle"
STATE_REST = "rest"
STATE_HEAT = "heat"
STATE_STOP = "stop"


PULSE_RISE_STEPS = 3.0


def _sensor_step(history: Any) -> float:
    """Smallest change between two successive samples of the last hour of the room temperature: the step of the sensor."""
    return sensor_step(history)


class MeasurePulse:
    """State machine of the pulses. Times are monotonic seconds, as ``SmartPI.calculate`` reads them."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        """Blank start: three pulses are available again in each mode."""
        self._state = STATE_IDLE
        self._cur: dict[str, Any] | None = None
        self._history: list[dict[str, Any]] = []
        self._temps: Any = ()                # raw room temperature samples of the calculation in progress
        self._count = 0                      # pulses counted, all modes (a pulse that never heated does not count)
        self._serial = 0                     # pulses started since the load (index of the pulse in the history)
        self._mode_counts: dict[str, int] = {}   # pulses of the learning stage counted by mode
        self._forced: str | None = None      # mode of a request of the user waiting for its pulse (runtime)
        self._last_end_s: float | None = None
        self._calls = 0
        self.interrupted: list[tuple[str, float]] = []   # (plain reason, wall time) of calibration pulses interrupted
        self.calibration_heated = 0          # calibration pulses that reached their heating step (never reset)

    # -- read-only view ------------------------------------------------------------------------------------------
    @property
    def active(self) -> bool:
        """True while a pulse commands the output."""
        return self._state != STATE_IDLE

    @property
    def state(self) -> str:
        return self._state

    @property
    def for_calibration(self) -> bool:
        """True while the pulse in progress is one of a calibration."""
        return self._cur is not None and self._cur["calibration"]

    @property
    def forced_in_progress(self) -> bool:
        """True while the pulse in progress is the one a request of the user started in the learning stage."""
        return self._cur is not None and self._cur.get("forced") is True

    @property
    def output(self) -> float | None:
        """Command of the pulse: 100 % during the heating step, 0 % during the other steps, None outside a pulse."""
        if self._state == STATE_HEAT:
            return 1.0
        if self._state in (STATE_REST, STATE_STOP):
            return 0.0
        return None

    @property
    def count(self) -> int:
        """Pulses counted since the blank start, all modes (a pulse ended before its heating step does not count)."""
        return self._count

    def count_for(self, hvac_mode: object) -> int:
        """Pulses of the learning stage counted since the blank start in ``hvac_mode``."""
        return self._mode_counts.get(str(hvac_mode), 0)

    @property
    def forced(self) -> bool:
        """True while a request of the user waits for its pulse to start."""
        return self._forced is not None

    def force(self, hvac_mode: object) -> None:
        """The user asks for a pulse of the learning stage in ``hvac_mode``: it starts as soon as the room allows."""
        self._forced = str(hvac_mode)

    @property
    def history(self) -> list[dict[str, Any]]:
        """Pulses ended, oldest first (monotonic seconds, None when a step was not reached)."""
        return [dict(p) for p in self._history]

    @property
    def current(self) -> dict[str, Any] | None:
        return None if self._cur is None else dict(self._cur)

    def snapshot(self) -> dict[str, Any]:
        return {"state": self._state, "count": self._count, "current": self.current, "history": self.history}

    # -- state machine ---------------------------------------------------------------------------------------
    def update(
        self,
        now: float,
        target: float,
        temp: float,
        hvac_mode: object,
        cooling: bool,
        heat_or_cool: bool,
        learning_stage: bool,
        model_known: bool,
        dt_est: Any,
        previous_command: float = 0.0,
        delivering: bool = True,
        readings_pending: bool = False,
        calibration: bool = False,
        calibration_pulses_left: bool = False,
        event_stage: str | None = None,
        limits: Any = None,
        history: Any = None,
        start_allowed: bool = True,
    ) -> None:
        """Advance the pulse for this calculation (called once per calculation, before the command is chosen).

        ``model_known``: the response model of the mode is published. ``dt_est``: the dead-time estimator, whose
        detection of the response to the start ends the heating step. ``readings_pending``: the readings of the events
        (smartpi/event_reading.py) have not kept values yet, so the pulses go on even when the model is known; they also go on
        while the model is not known, even when values are kept.
        ``calibration``: a calibration is in progress; its pulses
        start while ``calibration_pulses_left``. ``event_stage``: stage of the measurement event in progress
        (``MeasureEventDetector.phase_stage``), which ends the stop step. ``limits``: the limits of the calibration pulses
        (``smartpi.calibration.PulseLimits``), read while a calibration is in progress. ``history``: the raw room
        temperature samples (smartpi/temperature_history.py). ``start_allowed``: a pulse may start now (the quiet
        window of smartpi/pulse_timing.py, and for the pulses of the learning stage the wait after a restart,
        smartpi/learning_start.py). ``delivering``: the emitter delivers the commanded power (False while the heating is
        unavailable)."""
        self._temps = () if history is None else history
        self._calls += 1
        sign = -1.0 if cooling else 1.0
        demand = sign * (target - temp)           # > 0: the room is on the demand side of the setpoint
        cur = self._cur
        if cur is None:
            if self._forced is not None and (not learning_stage or self._forced != str(hvac_mode)):
                self._forced = None             # the learning stage ended or the mode changed: the request lapses
            forced = self._forced is not None and not calibration
            count = self.count_for(hvac_mode)
            if calibration:
                wanted = calibration_pulses_left
            else:
                wanted = forced or (learning_stage and (readings_pending or not model_known))
            own = limits if calibration else None
            if own is not None:
                low, gap = -own.start_over_c - 1e-9, own.gap_s
            elif forced:
                low, gap = -CALIBRATION_START_OVER_C - 1e-9, 0.0
            else:
                low, gap = 0.0, PULSE_MIN_GAP_S if count < PULSE_MAX_COUNT else PULSE_EXTRA_GAP_S
            if (
                heat_or_cool
                and wanted
                and start_allowed
                and low <= demand <= PULSE_START_UNDER_C + 1e-9
                and previous_command < PULSE_START_MAX_COMMAND
                and (self._last_end_s is None or now - self._last_end_s >= gap)
            ):
                self._begin(now, str(hvac_mode), cooling, temp, target, calibration, own, forced=forced)
                cur = self._cur
            else:
                return
        if str(hvac_mode) != cur["mode"] or not heat_or_cool:
            self._finish(now, "mode change")
            return
        if abs(float(target) - cur["target_last"]) > 1e-9:
            self._finish(now, "setpoint change")
            return
        if not (calibration if cur["calibration"] else learning_stage):
            self._finish(now, "calibration ended" if cur["calibration"] else "model published")
            return
        cur["room_min"] = min(cur["room_min"], temp)
        cur["room_max"] = max(cur["room_max"], temp)
        own = cur.get("_limits")
        if self._state == STATE_REST:
            reason = None
            if own is not None:
                # the lowest point the room is heading to: its fall goes on during the active dead time
                fall = (limits if limits is not None else own).fall_c_per_s
                if demand + fall * own.trough_lead_s >= PULSE_REST_UNDER_C - 1e-9:
                    reason = "room under the setpoint"
                elif now - cur["rest_start_s"] >= own.rest_s:
                    reason = "time limit"
            elif demand >= PULSE_REST_UNDER_C - 1e-9:
                reason = "room under the setpoint"
            elif now - cur["rest_start_s"] >= PULSE_REST_MAX_S:
                reason = "time limit"
            if reason is not None and demand <= -PULSE_HEAT_OVER_C + 1e-9:
                if own is None:
                    # the room is already past the setpoint: no start, and the pulse does not count
                    self._finish(now, "room over the setpoint")
                    return
                # a calibration pulse rests on until the room is back under that limit: a start now would only be
                # stopped at the next calculation
                reason = None
            if reason is not None:
                self._enter_heat(now, reason, temp, delivering)
            return
        if self._state == STATE_HEAT:
            self._advance_heat(now, temp, cooling, dt_est, demand, delivering)
            if self._state == STATE_STOP:
                # the PI takes over at once when the room is far under
                self._advance_stop(now, temp, sign, demand, event_stage)
            return
        if self._state == STATE_STOP:
            self._advance_stop(now, temp, sign, demand, event_stage)

    def _begin(
        self, now: float, mode: str, cooling: bool, temp: float, target: float, calibration: bool, limits: Any = None,
        forced: bool = False,
    ) -> None:
        self._count += 1
        self._serial = max(self._serial, self._count - 1) + 1
        if not calibration:
            self._mode_counts[mode] = self._mode_counts.get(mode, 0) + 1
            self._forced = None
        self._state = STATE_REST
        self._cur = {
            "index": self._serial, "mode": mode, "cooling": bool(cooling), "calibration": bool(calibration),
            "forced": bool(forced),
            "start_s": now, "rest_start_s": now,
            "rest_end_s": None, "rest_end_reason": None,
            "heat_start_s": None, "heat_end_s": None, "heat_end_reason": None, "heat_s": None,
            "armed": None, "outcome": None, "armed_s": None,
            "stop_start_s": None, "end_s": None, "end_reason": None,
            "temp_start": float(temp), "temp_heat_start": None, "temp_stop": None, "temp_peak": None,
            "target_start": float(target), "target_last": float(target), "room_min": float(temp), "room_max": float(temp),
            "_heat_call": None, "_limits": limits,
        }

    def _enter_heat(self, now: float, reason: str, temp: float, delivering: bool = True) -> None:
        cur = self._cur
        cur["rest_end_s"], cur["rest_end_reason"] = now, reason
        cur["heat_start_s"], cur["temp_heat_start"] = now, float(temp)
        # the calculation and the time of the start the estimator arms on: the start of the step, or the return of
        # the heat when the emitter delivers nothing
        cur["_heat_call"], cur["_arm_s"] = (self._calls, now) if delivering else (None, None)
        if cur["calibration"]:
            self.calibration_heated += 1
        self._state = STATE_HEAT

    def _advance_heat(
        self, now: float, temp: float, cooling: bool, dt_est: Any, demand: float, delivering: bool = True,
    ) -> None:
        """Wait for the response to the start that the dead-time estimator armed, or for a limit."""
        cur = self._cur
        if cur["armed"] is None:
            if not delivering:
                if cur["_heat_call"] is not None and self._armed_on_start(cur, dt_est, cooling):
                    # the estimator armed on the start of this step and a heating cut stops its wait
                    cur["_cut_wait"] = True
                cur["_heat_call"] = None
            elif cur["_heat_call"] is None:
                cur["_heat_call"], cur["_arm_s"] = self._calls, now
        if cur["_heat_call"] is not None and self._calls > cur["_heat_call"]:
            # The estimator saw the start at the calculation that began the step (or that saw the heat back): it is
            # armed when its detection of the active response was started at that very instant.
            if cur["armed"] is None:
                cur["armed"] = self._armed_on_start(cur, dt_est, cooling)
                cur["armed_s"] = now
                cur["outcome"] = getattr(dt_est, "last_outcome", {}).get("cool" if cooling else "heat")
                if not cur["armed"] and cur.get("_cut_wait") and self._stopped_by_cut(cur, dt_est):
                    # the detection armed on this step was stopped by a heating cut and the heat came back too soon
                    # for a new start of the estimator: the step goes on as one whose detection was stopped
                    cur["armed"] = True
                if not cur["armed"]:
                    # no detection can follow this start: no blind heating, the PI takes over
                    self._finish(now, "not armed")
                    return
            if cur["armed"]:
                waiting = "WAITING_COOL_RESPONSE" if cooling else "WAITING_HEAT_RESPONSE"
                sign = -1.0 if cooling else 1.0
                low = cur.get("_extreme")
                cur["_extreme"] = temp if low is None else (min(low, temp) if sign > 0 else max(low, temp))
                if getattr(dt_est, "state", None) != waiting:
                    outcome = getattr(dt_est, "last_outcome", {}).get("cool" if cooling else "heat")
                    cur["outcome"] = outcome
                    # The response must stand out of the sensor: three of its steps. The step goes on until the
                    # room is back near the setpoint, for ``PULSE_HEAT_EXTEND_MAX_S`` at most.
                    if sign * (temp - cur["_extreme"]) >= PULSE_RISE_STEPS * _sensor_step(self._temps) - 1e-9 and (
                        demand <= PULSE_HEAT_BACK_C + 1e-9
                        or now - cur["heat_start_s"] >= PULSE_HEAT_EXTEND_MAX_S - 1e-9
                    ):
                        self._enter_stop(now, "rise seen", temp)
                        return
        # the room past the setpoint ends the step whether the estimator follows it or not (also while the heat is
        # unavailable)
        if demand <= -PULSE_HEAT_OVER_C + 1e-9:
            self._enter_stop(now, "room over the setpoint", temp)
            return
        own = cur["_limits"]
        if now - cur["heat_start_s"] >= (PULSE_HEAT_MAX_S if own is None else own.heat_max_s):
            self._enter_stop(now, "time limit", temp)

    @staticmethod
    def _armed_on_start(cur: dict[str, Any], dt_est: Any, cooling: bool) -> bool:
        """The estimator started its detection of the active response at the start the step arms on."""
        start = getattr(dt_est, "cool_start_time" if cooling else "heat_start_time", None)
        return start is not None and abs(float(start) - cur["_arm_s"]) < 1e-6

    @staticmethod
    def _stopped_by_cut(cur: dict[str, Any], dt_est: Any) -> bool:
        """The estimator reports its detection aborted by a stop of the power since the step began."""
        stop = getattr(dt_est, "last_stop_time", None)
        return cur["outcome"] == "aborted" and stop is not None and float(stop) >= cur["heat_start_s"] - 1e-6

    def stop_heating(self, now: float, reason: str, temp: float | None) -> None:
        """End the heating step of the pulse in progress now: its stop step runs and ends by its own rules."""
        if self._state == STATE_HEAT:
            self._enter_stop(now, reason, self._cur["temp_heat_start"] if temp is None else temp)

    def _enter_stop(self, now: float, reason: str, temp: float) -> None:
        cur = self._cur
        cur["heat_end_s"], cur["heat_end_reason"] = now, reason
        cur["heat_s"] = now - cur["heat_start_s"]
        cur["stop_start_s"], cur["temp_stop"] = now, float(temp)
        cur["temp_peak"] = float(temp)
        self._state = STATE_STOP

    def _advance_stop(self, now: float, temp: float, sign: float, demand: float, event_stage: str | None) -> None:
        cur = self._cur
        cur["temp_peak"] = max(cur["temp_peak"], temp) if sign > 0 else min(cur["temp_peak"], temp)
        # The event of the pulse is closed once its cut has been seen and it is no longer at that stage.
        cur["_cut_seen"] = cur.get("_cut_seen", False) or event_stage == "cut"
        peak = cur["_cut_seen"] and event_stage != "cut"
        own = cur["_limits"]
        # the regulation takes over once the room is far enough under the setpoint and lower than at the start of
        # the stop (the peak has then had time to show), at the cap in any case
        cap = PULSE_TAKEOVER_CAP_C if own is None else own.depth_cap_c
        deeper = sign * (cur["temp_stop"] - temp) >= _sensor_step(self._temps) - 1e-9
        under = demand >= cap - 1e-9 or (demand >= PULSE_TAKEOVER_C - 1e-9 and deeper)
        if peak:
            self._finish(now, "peak")
        elif under:
            self._finish(now, "room under the setpoint")
        elif now - cur["stop_start_s"] >= PULSE_STOP_MAX_S:
            self._finish(now, "time limit")

    def _finish(self, now: float, reason: str, plain: str | None = None) -> None:
        cur = self._cur
        self._cur = None
        self._state = STATE_IDLE
        if cur is None:
            return
        plain = plain or INTERRUPTIONS.get(reason)
        if cur["calibration"] and plain:
            self.interrupted.append((plain, time.time()))
        cur["end_s"], cur["end_reason"] = now, reason
        if cur["heat_start_s"] is not None and cur["heat_end_s"] is None:
            cur["heat_end_s"], cur["heat_end_reason"] = now, reason
            cur["heat_s"] = now - cur["heat_start_s"]
        if cur["heat_start_s"] is None:
            self._uncount(cur)          # ended before heating: measured nothing, does not count and leaves no gap
        else:
            self._last_end_s = now
        self._history.append({k: v for k, v in cur.items() if not k.startswith("_")})

    def _uncount(self, cur: dict[str, Any]) -> None:
        """A pulse that never heated does not count: neither in the count of its mode nor for the gap. A calibration
        pulse is counted by its calibration (smartpi/learning_start.py), at its heating step."""
        self._count = max(self._count - 1, 0)
        if not cur["calibration"]:
            mode = cur["mode"]
            self._mode_counts[mode] = max(self._mode_counts.get(mode, 0) - 1, 0)

    def interrupt(self, now: float, reason: str, plain: str | None = None) -> bool:
        """The thermostat stops (off, window, shedding), the learning is blocked or the mode changes: the pulse in
        progress ends and is not resumed. ``plain``: the interruption of a calibration pulse in words, when ``reason``
        is not one of ``INTERRUPTIONS``. True when the pulse ended is a calibration pulse that had reached its heating
        step: its event is never read."""
        cur = self._cur
        if cur is None:
            return False
        lost = bool(cur["calibration"]) and cur["heat_start_s"] is not None
        self._finish(now, reason, plain)
        return lost

    def take_interruptions(self) -> list[tuple[str, float]]:
        """The interruptions of calibration pulses since the last call, taken once."""
        taken, self.interrupted = self.interrupted, []
        return taken

    # -- persistence -------------------------------------------------------------------------------------------
    def save(self, now: float | None = None) -> dict | None:
        """A pulse in progress is saved as ended by the restart and never resumed: it counts once it has heated, else not
        (as when it ends at once)."""
        count, by_mode, last = self._count, dict(self._mode_counts), self._last_end_s
        cur = self._cur
        if cur is not None:
            if cur["heat_start_s"] is None:
                count = max(count - 1, 0)
                if not cur["calibration"]:
                    by_mode[cur["mode"]] = max(by_mode.get(cur["mode"], 0) - 1, 0)
            else:
                last = now if now is not None else cur.get("rest_start_s")
        if count == 0:
            return None
        return {
            "count": count,
            "mode_counts": by_mode,
            "last_end_wall": None if last is None else monotonic_to_wall_ts(last),
        }

    def load(self, saved: object) -> None:
        self.reset()
        if not isinstance(saved, dict):
            return
        count = saved.get("count")
        if isinstance(count, int) and not isinstance(count, bool) and count >= 0:
            self._count = count
        by_mode = saved.get("mode_counts")
        for mode, n in (by_mode.items() if isinstance(by_mode, dict) else ()):
            if isinstance(mode, str) and isinstance(n, int) and not isinstance(n, bool) and n >= 0:
                self._mode_counts[mode] = n
        self._last_end_s = wall_to_monotonic_ts(saved.get("last_end_wall"))
