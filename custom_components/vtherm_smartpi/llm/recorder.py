"""Recorder reads of the diagnostic sensor, projected in the Recorder executor."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, TypeVar

from homeassistant.components.recorder import get_instance, history
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

_T = TypeVar("_T")

# Length of one Recorder read.
_CHUNK = timedelta(hours=6)


class RecorderUnavailable(Exception):
    """The Recorder integration is not loaded."""


class PeriodError(ValueError):
    """The requested period is not valid; the message is the error code."""


@dataclass(frozen=True)
class Record:
    """One recorded state of the diagnostic sensor, reduced to what the tools read.

    ``history`` is always recorded; ``live`` is recorded only in debug mode and is kept here
    only when the caller asked for it. Both are empty when the sensor has no attributes
    (inactive, unavailable).
    """

    time: datetime
    history: Mapping[str, Any]
    live: Mapping[str, Any]


def parse_period(start: str, end: str, max_days: float) -> tuple[datetime, datetime, bool]:
    """Return the UTC bounds of a period, and whether the end was moved back to now.

    Both bounds are ISO 8601 with a timezone. A period longer than ``max_days`` or
    starting in the future raises ``PeriodError``; an end in the future becomes now.
    """
    start_dt, end_dt = dt_util.parse_datetime(start), dt_util.parse_datetime(end)
    if start_dt is None or end_dt is None or start_dt.tzinfo is None or end_dt.tzinfo is None:
        raise PeriodError("timezone_required")
    start_dt, end_dt = dt_util.as_utc(start_dt), dt_util.as_utc(end_dt)
    now = dt_util.utcnow()
    if start_dt >= now:
        raise PeriodError("future_period")
    clamped = end_dt > now
    if clamped:
        end_dt = now
    if not start_dt < end_dt:
        raise PeriodError("invalid_period")
    if end_dt - start_dt > timedelta(days=max_days):
        raise PeriodError(f"period_too_long_max_{max_days:g}_days")
    return start_dt, end_dt, clamped


def _mapping(value: Any) -> Mapping[str, Any]:
    return value if isinstance(value, Mapping) else {}


def _read_records(
    hass: HomeAssistant, entity_id: str, start: datetime, end: datetime, keep_live: bool
) -> list[Record]:
    """Read the recorded states of one entity, oldest first (runs in the Recorder executor).

    The period is read in chunks so that the states of one chunk (about 8 KB each with
    the debug mode) are freed before the next is read. The Recorder window is exclusive
    at both ends, so a chunk [a, b) asks for (a - 1 microsecond, b): consecutive chunks
    neither overlap nor leave a gap. Only the first chunk asks for the state carried from
    before the period. ``live`` is kept only when ``keep_live`` is set.
    """
    records: list[Record] = []
    chunk_start = start
    while chunk_start < end:
        chunk_end = min(chunk_start + _CHUNK, end)
        states = history.get_significant_states(
            hass,
            chunk_start - timedelta(microseconds=1),
            end_time=chunk_end,
            entity_ids=[entity_id],
            include_start_time_state=chunk_start == start,
            significant_changes_only=False,
            minimal_response=False,
            no_attributes=False,
        ).get(entity_id, [])
        records.extend(
            Record(
                # A state carried from before the period is dated at its start.
                max(start, state.last_updated),
                _mapping(state.attributes.get("history")),
                _mapping(state.attributes.get("live")) if keep_live else {},
            )
            for state in sorted(states, key=lambda state: state.last_updated)
        )
        del states
        chunk_start = chunk_end
    return records


async def async_read(
    hass: HomeAssistant,
    entity_id: str,
    start: datetime,
    end: datetime,
    process: Callable[[list[Record]], _T],
    keep_live: bool = False,
) -> _T:
    """Read the records of a period and run ``process`` on them, both in the Recorder executor.

    Raises ``RecorderUnavailable`` when the Recorder is not loaded.
    """
    if "recorder" not in hass.config.components:
        raise RecorderUnavailable
    return await get_instance(hass).async_add_executor_job(
        lambda: process(_read_records(hass, entity_id, start, end, keep_live))
    )
