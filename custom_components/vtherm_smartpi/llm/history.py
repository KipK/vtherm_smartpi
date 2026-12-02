"""Projection of the recorded diagnostic history: fields, presets, resampling and paging."""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from datetime import datetime, timedelta
from typing import Any

from homeassistant.util import dt as dt_util

from ..smartpi.diagnostic_history import build_history_diagnostics
from .common import get_path
from .recorder import Record

MAX_PERIOD_DAYS = 14
MAX_PAGE_SIZE = 500
MAX_FIELDS = 20

_LIVE_SEGMENT = re.compile(r"^[a-z0-9_]+$")
_MAX_LIVE_DEPTH = 6


def _flatten(tree: Mapping[str, Any], prefix: str = "") -> list[str]:
    paths: list[str] = []
    for key, value in tree.items():
        path = f"{prefix}{key}"
        paths.extend(_flatten(value, f"{path}/") if isinstance(value, Mapping) else [path])
    return paths


def _published_history_paths() -> tuple[str, ...]:
    """Return every path of the recorded ``history`` block, read from its builder."""
    required = {
        "control": {"kp": None, "ki": None},
        "temperature": {"indoor": None, "anticipated": None, "integral_error": None},
        "power": {"applied_percent": None, "command_percent": None, "pi_percent": None, "ff_percent": None},
        "model": {"a": None, "b": None},
    }
    return tuple(f"history/{path}" for path in _flatten(build_history_diagnostics(required)))


HISTORY_PATHS = _published_history_paths()

# Preset name -> (column, path) pairs.
PRESETS: dict[str, tuple[tuple[str, str], ...]] = {
    "regulation": (
        ("indoor", "history/temperature/indoor"),
        ("anticipated", "history/temperature/anticipated"),
        ("setpoint", "history/temperature/setpoint"),
        ("command", "history/power/command_percent"),
        ("applied", "history/power/applied_percent"),
        ("ff", "history/power/ff_percent"),
        ("p", "history/power/p_percent"),
        ("i", "history/power/i_percent"),
        ("integral_mode", "history/temperature/integral_mode"),
        ("regime", "history/governance/regime"),
        ("phase", "history/control/phase"),
    ),
    "learning": (
        ("a", "history/model/a"),
        ("b", "history/model/b"),
        ("dead_time_s", "history/model/dead_time_s"),
        ("response_time_constant_s", "history/model/response_time_constant_s"),
        ("stage", "history/learning/stage"),
        ("block_reason", "history/learning/block_reason"),
        ("last_reason", "history/learning/last_reason"),
        ("calibration_state", "history/calibration/state"),
    ),
    "water": (
        ("water_temperature", "history/water/water_temperature"),
        ("heat_output_factor", "history/water/heat_output_factor"),
        ("command", "history/power/command_percent"),
    ),
}
DEFAULT_PRESET = "regulation"


class FieldError(ValueError):
    """A requested field is not valid; the message is the error code."""


def normalize_field(field: str) -> str:
    """Return the canonical ``history/...`` or ``live/...`` form of a field path.

    Both ``/`` and ``.`` separate the levels. A ``history`` path must be a published one; a
    ``live`` path is checked for its form only (the live tree is large and not recorded
    unless the debug mode is on).
    """
    path = field.strip().replace(".", "/").strip("/")
    block, _, rest = path.partition("/")
    if block == "history" and path in HISTORY_PATHS:
        return path
    if block == "live":
        segments = rest.split("/") if rest else []
        if 0 < len(segments) <= _MAX_LIVE_DEPTH and all(_LIVE_SEGMENT.match(s) for s in segments):
            return path
    raise FieldError("unknown_field")


def select_columns(preset: str | None, fields: Sequence[str] | None) -> list[tuple[str, str]]:
    """Return the (column, path) pairs to read: a preset, or explicit fields named by their path."""
    if preset is not None and fields:
        raise FieldError("preset_and_fields")
    if fields:
        paths = list(dict.fromkeys(normalize_field(field) for field in fields))
        if len(paths) > MAX_FIELDS:
            raise FieldError("too_many_fields")
        return [(path, path) for path in paths]
    return list(PRESETS[preset or DEFAULT_PRESET])


def _value(record: Record, path: str) -> Any:
    block, _, rest = path.partition("/")
    tree = record.history if block == "history" else record.live
    return get_path(tree, *rest.split("/"))


def build_rows(
    records: Sequence[Record],
    columns: Sequence[tuple[str, str]],
    start: datetime,
    resample_s: int | None,
) -> list[list[Any]]:
    """Return ``[iso_time, value, ...]`` rows, one per change of the selected values.

    With ``resample_s`` only the last record of each bucket of that length (counted from
    ``start``) is kept, and its row is dated at the start of the bucket. Consecutive rows
    with the same values are dropped, so a row is a change, not a regular sample.
    """
    if resample_s:
        last_of_bucket: dict[int, Record] = {}
        for record in records:
            last_of_bucket[int((record.time - start).total_seconds() // resample_s)] = record
        dated = [
            (start + timedelta(seconds=bucket * resample_s), record)
            for bucket, record in sorted(last_of_bucket.items())
        ]
    else:
        dated = [(record.time, record) for record in records]
    rows: list[list[Any]] = []
    previous: list[Any] | None = None
    for time, record in dated:
        values = [_value(record, path) for _, path in columns]
        if values != previous:
            rows.append([dt_util.as_local(time).isoformat(), *values])
            previous = values
    return rows


def live_recorded(records: Sequence[Record]) -> bool:
    """Return whether at least one record carries the ``live`` block (debug mode)."""
    return any(record.live for record in records)
