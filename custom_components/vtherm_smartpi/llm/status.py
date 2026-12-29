"""Compact plain summary of the current live diagnostics of a thermostat."""

from __future__ import annotations

from collections.abc import Mapping
from typing import Any

from .common import get_path, number

# Output group -> (live block it comes from, fields read there). The names of the output
# are the paths under ``live`` so that a value can be cited by its path.
_GROUPS: tuple[tuple[str, tuple[str, ...], tuple[str, ...]], ...] = (
    ("control", ("control",), ("phase", "mode", "kp", "ki", "saturation_state")),
    ("temperature", ("temperature",), ("indoor", "setpoint", "error", "anticipated", "outdoor", "integral_mode")),
    ("power", ("power",), ("command_percent", "applied_percent", "ff_percent", "p_percent", "i_percent")),
    (
        "model",
        ("model",),
        ("a", "b", "dead_time_s", "response_time_constant_s", "response_confidence", "response_source"),
    ),
    (
        "analysis.control",
        ("analysis", "control"),
        ("anticipation_c", "anticipation_horizon_s", "anticipation_horizon_source"),
    ),
    ("learning", ("learning",), ("enabled", "stage", "block_reason", "last_reason")),
    ("calibration", ("calibration",), ("state", "result", "heating_rate_decision")),
    ("water", ("water",), ("mode", "heat_output_factor", "heat_time_share", "water_too_cold")),
    ("room_model", ("room_model",), ("status",)),
)

_NOTES = (
    "Groups and fields are the paths under live; model.emitter_lag_s is dead_time_s plus "
    "response_time_constant_s (the rest of the emitter lag after the dead time).",
)


def _pick(tree: Mapping[str, Any], block: tuple[str, ...], fields: tuple[str, ...]) -> dict[str, Any]:
    return {field: get_path(tree, *block, field) for field in fields}


def build_status(live: Mapping[str, Any]) -> dict[str, Any]:
    """Return the groups of live values that describe the state of the regulation."""
    status: dict[str, Any] = {name: _pick(live, block, fields) for name, block, fields in _GROUPS}
    model = status["model"]
    dead_time, rest = number(model["dead_time_s"]), number(model["response_time_constant_s"])
    model["emitter_lag_s"] = None if dead_time is None or rest is None else round(dead_time + rest)
    start = get_path(live, "learning", "start")
    status["learning"]["start_mode"] = get_path(start, "mode")
    valve = live.get("valve")
    status["valve"] = (
        None
        if valve is None
        else _pick(live, ("valve",), ("issues", "opening_remap_active", "quantization_step_linear_percent"))
        | {"linearization_enabled": get_path(live, "power", "valve_linearization_enabled")}
    )
    # The room model is an experimental option: its block is absent while the option is off.
    if live.get("room_model") is None:
        status["room_model"] = None
    status["notes"] = list(_NOTES)
    return status
