"""Attribution of the jumps of the command to the terms of the regulation.

The command is read from the recorded ``history`` of the diagnostic sensor, which keeps the
feed-forward, proportional and integral terms and the temperatures they were computed from.
Between two consecutive records the change of the command is split into points of command:

- feed-forward, integral and proportional terms: the change of each recorded term;
- inside the proportional term (kp x error, with the error read on the anticipated
  temperature), the anticipation, the setpoint, the indoor temperature and the gain, each
  with the other inputs of the second record; the rest is ``p_other`` (for example the
  proportional term frozen in the deadband);
- ``output`` is what is left of the change of the command once the three terms are
  removed: the clamp of the command to 0..100 %, the hot-water divisor or an output forced
  by a pulse.

Causes, by the first rule that applies:

1. ``regulation_stopped`` / ``regulation_restarted``: the PI regulates before and not
   after, or the reverse (regulating means a ``Stable`` or ``Learning`` phase, with an
   integral that is not held by an off thermostat, a missing sensor, a power reset or the
   heating cut above the setpoint, and not at its ``init`` state before the first calculation
   after a restart). ``bootstrap_switching`` and ``calibration_pulse``: the
   command changes while the bootstrap or a calibration pulse sets it.
2. Otherwise the term with the largest change in points: ``setpoint_change`` (proportional
   share of the setpoint, or feed-forward when the setpoint moved), ``sensor_step`` (share
   of the indoor temperature when it moved by one sensor step, 0.1 degC or less) or
   ``temperature_move`` (more), ``anticipation``, ``gain_change``, ``integral``,
   ``feedforward``, ``deadband`` (the proportional term frozen or released by the deadband),
   ``output_limit`` (the command is clamped to 0..100 % at one end), ``water_output_factor``
   (the hot-water divisor moved), ``other``.

``not_recorded`` is returned when a record lacks the proportional or integral term.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Any

from homeassistant.util import dt as dt_util

from .common import get_path, number
from .recorder import Record

MAX_WINDOW_HOURS = 48
MAX_EVENTS = 100
DEFAULT_MIN_CHANGE_PERCENT = 3.0

# A change of the indoor temperature of at most this much is one step of the sensor.
SENSOR_STEP_MAX_C = 0.1
SETPOINT_CHANGE_MIN_C = 0.01
# Changes below this many points are rounding noise of the recorded values.
NOISE_POINTS = 0.5
# The unclamped command must be outside 0..100 by more than this to count as limited.
LIMIT_MARGIN_POINTS = 0.5
WATER_FACTOR_CHANGE_MIN = 0.01
# A P term at least this large (points) can tell the sign of the error.
SIGN_MIN_POINTS = 2.0

_REGULATING_PHASES = ("Stable", "Learning")
_NOT_REGULATING_INTEGRAL_MODES = (
    "I:FREEZE(hvac_off)",
    "I:FREEZE(missing_sensor)",
    "I:RESET",
    "I:OVERRIDE",
    "init",
)

# Integral modes of a calculation inside the deadband (frozen, or running slowly).
_DEADBAND_INTEGRAL_MODES = {"I:FREEZE(deadband)", "I:RUN(deadband)"}

CAUSES = (
    "setpoint_change",
    "sensor_step",
    "temperature_move",
    "anticipation",
    "gain_change",
    "integral",
    "feedforward",
    "deadband",
    "output_limit",
    "water_output_factor",
    "regulation_stopped",
    "regulation_restarted",
    "bootstrap_switching",
    "calibration_pulse",
    "not_recorded",
    "other",
)


@dataclass(frozen=True)
class _Frame:
    """The values of one record that the attribution reads."""

    record: Record
    command: float
    kp: float | None
    setpoint: float | None
    indoor: float | None
    anticipated: float | None
    ff: float | None
    p: float | None
    i: float | None
    water_factor: float | None
    phase: str | None
    integral_mode: str | None
    regime: str | None

    @classmethod
    def of(cls, record: Record) -> _Frame | None:
        """Return the frame of a record, None when it has no command."""
        h = record.history
        command = number(get_path(h, "power", "command_percent"))
        if command is None:
            return None
        return cls(
            record=record,
            command=command,
            kp=number(get_path(h, "control", "kp")),
            setpoint=number(get_path(h, "temperature", "setpoint")),
            indoor=number(get_path(h, "temperature", "indoor")),
            anticipated=number(get_path(h, "temperature", "anticipated")),
            ff=number(get_path(h, "power", "ff_percent")),
            p=number(get_path(h, "power", "p_percent")),
            i=number(get_path(h, "power", "i_percent")),
            water_factor=_water_divisor(h),
            phase=get_path(h, "control", "phase"),
            integral_mode=get_path(h, "temperature", "integral_mode"),
            regime=get_path(h, "governance", "regime"),
        )

    @property
    def anticipation_c(self) -> float | None:
        """The correction added to the indoor temperature (anticipated minus indoor)."""
        if self.anticipated is None or self.indoor is None:
            return None
        return self.anticipated - self.indoor

    @property
    def regulating(self) -> bool:
        """Whether the PI sets the command (a record without phase is taken as regulating)."""
        if self.phase is not None and self.phase not in _REGULATING_PHASES:
            return False
        return not str(self.integral_mode or "").startswith(_NOT_REGULATING_INTEGRAL_MODES)

    @property
    def unclamped(self) -> float | None:
        """Feed-forward plus proportional plus integral terms, before the clamp to 0..100."""
        if self.ff is None or self.p is None or self.i is None:
            return None
        return self.ff + self.p + self.i


def _water_divisor(history: Any) -> float | None:
    """What a hot-water command is divided by: the heat output factor times the share of the time with heat."""
    factor, share = (number(get_path(history, "water", key)) for key in ("heat_output_factor", "heat_time_share"))
    return factor if factor is None or share is None else factor * share


def _error_sign(frames: Sequence[_Frame], hvac_mode: str | None) -> tuple[int, str]:
    """Return the sign of the regulation error (+1: setpoint minus temperature) and where it comes from.

    The error is the setpoint minus the anticipated temperature when heating and the
    reverse when cooling. The records tell it: the proportional term follows
    kp x (setpoint - anticipated) with the sign of the mode. The current mode of the
    thermostat is used when no record is informative.
    """
    score = 0.0
    for frame in frames:
        if frame.phase not in _REGULATING_PHASES or None in (frame.kp, frame.setpoint, frame.anticipated, frame.p):
            continue
        expected = frame.kp * (frame.setpoint - frame.anticipated) * 100.0
        if abs(expected) >= SIGN_MIN_POINTS:
            score += frame.p * expected
    if score:
        return (1 if score > 0 else -1), "records"
    if hvac_mode == "cool":
        return -1, "hvac mode"
    return 1, "default (heat)"


def _change(before: float | None, after: float | None) -> float | None:
    return None if before is None or after is None else after - before


def _points(value: float | None) -> float:
    return round(value or 0.0, 1)


def _event(before: _Frame, after: _Frame, sign: int) -> dict[str, Any]:
    """Return the attribution of the change of the command between two records."""
    d_cmd = after.command - before.command
    d_ff, d_p, d_i = _change(before.ff, after.ff), _change(before.p, after.p), _change(before.i, after.i)
    d_sp, d_ind = _change(before.setpoint, after.setpoint), _change(before.indoor, after.indoor)
    d_c = _change(before.anticipation_c, after.anticipation_c)
    d_kp = _change(before.kp, after.kp)
    d_water = _change(before.water_factor, after.water_factor)

    kp = after.kp or 0.0
    p_anticipation = -sign * kp * (d_c or 0.0) * 100.0
    p_setpoint = sign * kp * (d_sp or 0.0) * 100.0
    p_indoor = -sign * kp * (d_ind or 0.0) * 100.0
    error_before = (
        None
        if None in (before.setpoint, before.indoor, before.anticipation_c)
        else sign * (before.setpoint - before.indoor - before.anticipation_c)
    )
    p_gain = (d_kp or 0.0) * (error_before or 0.0) * 100.0
    complete = None not in (d_ff, d_p, d_i)
    p_other = (d_p or 0.0) - (p_anticipation + p_setpoint + p_indoor + p_gain)
    output = d_cmd - ((d_ff or 0.0) + (d_p or 0.0) + (d_i or 0.0))

    unclamped = (before.unclamped, after.unclamped)
    limited = any(u is not None and (u > 100.0 + LIMIT_MARGIN_POINTS or u < -LIMIT_MARGIN_POINTS) for u in unclamped)

    if before.regulating and not after.regulating:
        cause = "regulation_stopped"
    elif not before.regulating and after.regulating:
        cause = "regulation_restarted"
    elif not before.regulating and not after.regulating and before.phase == after.phase == "Hysteresis":
        cause = "bootstrap_switching"
    elif not before.regulating and not after.regulating and before.phase == after.phase == "Calibration":
        cause = "calibration_pulse"
    elif not complete:
        cause = "not_recorded"
    else:
        sizes = {
            "feedforward": abs(d_ff),
            "integral": abs(d_i),
            "anticipation": abs(p_anticipation),
            "setpoint": abs(p_setpoint),
            "indoor": abs(p_indoor),
            "gain_change": abs(p_gain),
            "p_other": abs(p_other),
            "output": abs(output),
        }
        largest = max(sizes, key=sizes.__getitem__)
        if sizes[largest] < NOISE_POINTS:
            cause = "other"
        elif largest == "setpoint" or (largest == "feedforward" and abs(d_sp or 0.0) >= SETPOINT_CHANGE_MIN_C):
            cause = "setpoint_change"
        elif largest == "indoor":
            cause = "sensor_step" if abs(d_ind or 0.0) <= SENSOR_STEP_MAX_C else "temperature_move"
        elif largest == "p_other":
            in_band = bool(
                {before.integral_mode, after.integral_mode} & _DEADBAND_INTEGRAL_MODES
                or "dead_band" in (before.regime, after.regime)
            )
            cause = "deadband" if in_band else "other"
        elif largest == "output":
            if limited:
                cause = "output_limit"
            elif abs(d_water or 0.0) >= WATER_FACTOR_CHANGE_MIN:
                cause = "water_output_factor"
            else:
                cause = "other"
        else:
            cause = largest

    return {
        "time_before": dt_util.as_local(before.record.time).isoformat(),
        "time_after": dt_util.as_local(after.record.time).isoformat(),
        "gap_s": round((after.record.time - before.record.time).total_seconds()),
        "command_before": before.command,
        "command_after": after.command,
        "change": round(d_cmd, 1),
        "points": {
            "feedforward": _points(d_ff),
            "integral": _points(d_i),
            "proportional": _points(d_p),
            "p_anticipation": _points(p_anticipation),
            "p_setpoint": _points(p_setpoint),
            "p_indoor": _points(p_indoor),
            "p_gain": _points(p_gain),
            "p_other": _points(p_other),
            "output": _points(output),
        },
        "delta_setpoint_c": None if d_sp is None else round(d_sp, 3),
        "delta_indoor_c": None if d_ind is None else round(d_ind, 3),
        "delta_anticipation_c": None if d_c is None else round(d_c, 3),
        "kp": [before.kp, after.kp],
        "integral_mode": [before.integral_mode, after.integral_mode],
        "regime": [before.regime, after.regime],
        "phase": [before.phase, after.phase],
        "main_cause": cause,
    }


def explain_command(
    records: Sequence[Record], min_change_percent: float, hvac_mode: str | None
) -> dict[str, Any]:
    """Return the attribution of every jump of the command of at least ``min_change_percent`` points."""
    frames = [frame for record in records if (frame := _Frame.of(record)) is not None]
    sign, sign_source = _error_sign(frames, hvac_mode)
    events = [
        _event(before, after, sign)
        for before, after in zip(frames, frames[1:])
        if abs(after.command - before.command) >= min_change_percent
    ]
    return {
        "records": len(frames),
        "error_sign": {
            "error": "setpoint - temperature" if sign > 0 else "temperature - setpoint",
            "source": sign_source,
        },
        "events_total": len(events),
        "events_returned": min(len(events), MAX_EVENTS),
        "truncated": len(events) > MAX_EVENTS,
        "summary": dict(Counter(event["main_cause"] for event in events)),
        "events": events[:MAX_EVENTS],
    }
