"""When a measurement pulse may start: the quiet window.

A pulse holds the room away from its setpoint for hours, so it starts only when nothing else is expected to move the
setpoint: at night (darkness at the home position, smartpi/quiet_periods/solar.py, from the start to the end of the
hours looked at after it, so that the event of the pulse is read in darkness), after the setpoint and the HVAC mode
have been left alone for ``QUIET_STABLE_S``, and, once the setpoint log covers the two previous days, when the
setpoint did not change in the same hours of those two days (a scheduled change repeats from one day to the next). The
hours looked at after the start last ``pulse_window_s``: six emitter lags, within ``WINDOW_MIN_S`` and ``WINDOW_MAX_S``
(three hours when the lag is unknown). All times are wall-clock epoch seconds.

``SetpointLog`` keeps the wall times of the setpoint and mode changes of the last ``LOG_KEEP_S``, bounded in size, and
the time it started to observe. It is saved with the state of the algorithm; a state saved without it starts a new log.

The pulses of every calibration (requested or automatic) also wait while a heating cut is expected during their window
(``cut_expected``): the heating was unavailable (the heating-unavailable entity on, smartpi/learning_block.py) at some
time in the same hours of one of the ``QUIET_DAYS`` previous days, as a boiler with fixed hours repeats its cuts from one
day to the next. The pulses of the learning stage do not wait for an expected cut, and a cut does not end a pulse in
progress (smartpi/learning_block.py). ``CutLog`` keeps those periods over the last ``LOG_KEEP_S``, bounded
in size, saved with the state like the setpoint log. Without the entity the log stays empty and nothing waits.
"""
from __future__ import annotations

from typing import Any, Iterable

from .quiet_periods.solar import dark_intervals
from .timestamp_utils import normalize_wall_timestamp

QUIET_STABLE_S = 3600.0              # the setpoint and the mode must have been unchanged this long
QUIET_DAYS = 2                       # previous days whose same hours must hold no setpoint change
WINDOW_MIN_S = 3.0 * 3600.0          # hours looked at after the start: six emitter lags within these bounds
WINDOW_MAX_S = 6.0 * 3600.0
WINDOW_LAG_FACTOR = 6.0
DAY_S = 86400.0
LOG_KEEP_S = 72.0 * 3600.0           # changes kept in the setpoint log
LOG_MAX = 256                        # and at most this many
LOG_GAP_S = 3600.0                   # no observation for this long: a change may have been missed, noted as one
_SAME = 1e-6                         # setpoints closer than this are the same


def pulse_window_s(lag_s: float | None) -> float:
    """Duration kept free of setpoint changes after the start: six emitter lags, within three to six hours."""
    lag = lag_s if isinstance(lag_s, (int, float)) and not isinstance(lag_s, bool) and lag_s > 0.0 else 0.0
    return min(max(WINDOW_LAG_FACTOR * lag, WINDOW_MIN_S), WINDOW_MAX_S)


class SetpointLog:
    """Wall times of the changes of the setpoint or of the HVAC mode over the last 72 hours."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.since: float | None = None          # when the observation began
        self.changes: list[float] = []
        self._target: float | None = None
        self._mode: str | None = None
        self._seen: float | None = None          # wall time of the last observation

    def note(self, wall: float, target: float | None, mode: object) -> None:
        """Once per calculation: record a change of ``target`` or of ``mode`` at ``wall``. A long gap since the last
        observation counts as a change (the setpoint may have moved meanwhile)."""
        if target is None:
            return
        mode = None if mode is None else str(mode)
        if self.since is None:
            self.since = wall
        else:
            gap = self._seen is not None and wall - self._seen > LOG_GAP_S
            moved = self._target is None or abs(float(target) - self._target) > _SAME or mode != self._mode
            if (gap or moved) and (not self.changes or self.changes[-1] < wall):
                self.changes.append(wall)
        self._target, self._mode, self._seen = float(target), mode, wall
        self.changes = [c for c in self.changes if c >= wall - LOG_KEEP_S][-LOG_MAX:]

    @property
    def last_change(self) -> float | None:
        """Wall time of the last change, the start of the observation when there is none."""
        if self.since is None:
            return None
        return max([self.since, *self.changes])

    def save(self) -> dict[str, Any] | None:
        if self.since is None:
            return None
        return {"since": self.since, "changes": list(self.changes), "target": self._target, "mode": self._mode,
                "seen": self._seen}

    def load(self, saved: object) -> None:
        """Restore what ``save`` wrote; anything else starts a new log."""
        self.reset()
        if not isinstance(saved, dict):
            return
        since = normalize_wall_timestamp(saved.get("since"))
        if since is None:
            return
        self.since = since
        changes = saved.get("changes")
        self.changes = sorted(c for c in (normalize_wall_timestamp(v) for v in (changes if isinstance(changes, list) else []))
                              if c is not None)[-LOG_MAX:]
        target = saved.get("target")
        self._target = float(target) if isinstance(target, (int, float)) and not isinstance(target, bool) else None
        self._mode = saved["mode"] if isinstance(saved.get("mode"), str) else None
        self._seen = normalize_wall_timestamp(saved.get("seen"))


class CutLog:
    """Wall times of the periods when the heating was unavailable over the last 72 hours: ``[start, end]``, ``end``
    None while the period lasts."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.cuts: list[list[float | None]] = []

    def note(self, wall: float, unavailable: bool) -> None:
        """Once per calculation: whether the heating is unavailable at ``wall``."""
        lasting = bool(self.cuts) and self.cuts[-1][1] is None
        if unavailable and not lasting:
            self.cuts.append([wall, None])
        elif not unavailable and lasting:
            self.cuts[-1][1] = wall
        self.cuts = [c for c in self.cuts if c[1] is None or c[1] >= wall - LOG_KEEP_S][-LOG_MAX:]

    def save(self) -> dict[str, Any] | None:
        return {"cuts": [list(c) for c in self.cuts]} if self.cuts else None

    def load(self, saved: object) -> None:
        """Restore what ``save`` wrote; anything else starts an empty log."""
        self.reset()
        cuts = saved.get("cuts") if isinstance(saved, dict) else None
        for item in cuts if isinstance(cuts, list) else []:
            if not isinstance(item, list) or len(item) != 2:
                continue
            start, end = normalize_wall_timestamp(item[0]), normalize_wall_timestamp(item[1])
            if start is not None and (item[1] is None or (end is not None and end >= start)):
                self.cuts.append([start, end])
        self.cuts.sort(key=lambda c: c[0])
        self.cuts = self.cuts[-LOG_MAX:]


def cut_expected(wall: float, log: CutLog, lag_s: float | None = None) -> bool:
    """True when the heating was unavailable at some time in the hours ``[wall - d days, wall - d days +
    pulse_window_s(lag_s)]`` of one of the ``QUIET_DAYS`` previous days."""
    window = pulse_window_s(lag_s)
    for d in range(1, QUIET_DAYS + 1):
        start = wall - d * DAY_S
        if any(s <= start + window and (wall if e is None else e) >= start for s, e in log.cuts):
            return True
    return False


def is_dark(position: Any, wall: float, until: float | None = None) -> bool:
    """True when it is certainly dark at ``position`` at ``wall`` and, with ``until``, without a break up to ``until``
    (the blocks of a long darkness follow each other)."""
    end = wall if until is None else max(until, wall)
    reached = None
    for a, b in sorted(dark_intervals(position, wall, end + 1.0)):
        if a <= (wall if reached is None else reached) < b:
            reached = b
    return reached is not None and reached > end


def quiet_window(
    wall: float, position: Any, log: SetpointLog, lag_s: float | None = None, require_history: bool = False,
) -> bool:
    """True when a pulse may start at ``wall``: it is dark at ``position`` from ``wall`` to the end of the hours
    looked at, ``wall + pulse_window_s(lag_s)`` (the event of the pulse is then read in darkness, not cut at the
    sunrise), the setpoint and the mode have not changed for ``QUIET_STABLE_S``, and, when the log covers the
    ``QUIET_DAYS`` previous days, none changed in the hours ``[wall - d days, wall - d days + pulse_window_s(lag_s)]``
    of those days. Without that coverage the prediction is skipped, or the window is refused when
    ``require_history``."""
    window = pulse_window_s(lag_s)
    if position is None or log.since is None or not is_dark(position, wall, wall + window):
        return False
    if wall - log.last_change < QUIET_STABLE_S:
        return False
    if wall - log.since < QUIET_DAYS * DAY_S:
        return not require_history
    return not any(
        _changed_between(log.changes, wall - d * DAY_S, wall - d * DAY_S + window) for d in range(1, QUIET_DAYS + 1))


def _changed_between(changes: Iterable[float], start: float, end: float) -> bool:
    return any(start <= c <= end for c in changes)
