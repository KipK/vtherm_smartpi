"""Build the Home Assistant diagnostic attribute envelope."""

from __future__ import annotations

from typing import Any, Mapping

DIAGNOSTIC_SCHEMA_VERSION = 2


def _horizon(errors: Any, label: str) -> Any:
    return errors.get(label) if isinstance(errors, Mapping) else None


def _effective_dead_time(model: Mapping[str, Any]) -> int | None:
    """Dead time plus half the response time constant of the response model (whole seconds), None without it."""
    dead, tau = model.get("dead_time_s"), model.get("response_time_constant_s")
    return None if dead is None or tau is None else round(dead + tau / 2)


def build_history_diagnostics(live: Mapping[str, Any]) -> dict[str, Any]:
    """Return the stable Recorder payload.

    It is the part of ``live`` kept when the debug mode is off: the series of the
    regulation (gains, temperatures with the setpoint, outdoor temperature and
    integral mode, power chain with the proportional and integral terms, phase and
    anticipation horizon), of the models (A/B, dead time, response time constant,
    effective dead time, room model), and the states that explain a first diagnosis
    (governance regime, learning stage, block reason and last reason, calibration
    state, water temperature and heat output factor).

    The setpoint, outdoor temperature, integral mode, proportional and integral
    terms, anticipation horizon, the states and the water values are null when
    their block is missing. The feed-forward, room model and effective dead time
    series are always present, null when their block is missing or not computed yet.
    """
    control = live["control"]
    temperature = live["temperature"]
    power = live["power"]
    model = live["model"]
    feedforward = live.get("feedforward") or {}
    room = live.get("room_model") or {}
    errors = room.get("forecast_error_c")
    analysis_control = (live.get("analysis") or {}).get("control") or {}
    learning = live.get("learning") or {}
    governance = live.get("governance") or {}
    calibration = live.get("calibration") or {}
    water = live.get("water") or {}
    return {
        "control": {
            "kp": control["kp"],
            "ki": control["ki"],
            "phase": control.get("phase"),
            "anticipation_horizon_s": analysis_control.get("anticipation_horizon_s"),
        },
        "temperature": {
            "indoor": temperature["indoor"],
            "anticipated": temperature["anticipated"],
            "integral_error": temperature["integral_error"],
            "setpoint": temperature.get("setpoint"),
            "outdoor": temperature.get("outdoor"),
            "integral_mode": temperature.get("integral_mode"),
        },
        "power": {
            "applied_percent": power["applied_percent"],
            "command_percent": power["command_percent"],
            "pi_percent": power["pi_percent"],
            "ff_percent": power["ff_percent"],
            "p_percent": power.get("p_percent"),
            "i_percent": power.get("i_percent"),
        },
        "model": {
            "a": model["a"],
            "b": model["b"],
            "effective_dead_time_s": _effective_dead_time(model),
            "dead_time_s": model.get("dead_time_s"),
            "response_time_constant_s": model.get("response_time_constant_s"),
        },
        "governance": {
            "regime": governance.get("regime"),
        },
        "learning": {
            "stage": learning.get("stage"),
            "block_reason": learning.get("block_reason"),
            "last_reason": learning.get("last_reason"),
        },
        "calibration": {
            "state": calibration.get("state"),
        },
        "water": {
            "water_temperature": water.get("water_temperature"),
            "heat_output_factor": water.get("heat_output_factor"),
            "heat_time_share": water.get("heat_time_share"),
        },
        "feedforward": {
            "source": feedforward.get("source"),
        },
        "room_model": {
            "a": room.get("a"),
            "b_eq": room.get("b_eq"),
            "forecast_error_1h_c": _horizon(errors, "1h"),
            "forecast_error_12h_c": _horizon(errors, "12h"),
        },
    }


def build_diagnostic_attributes(live: dict[str, Any]) -> dict[str, Any]:
    """Return the complete diagnostic sensor attributes."""
    return {
        "schema_version": DIAGNOSTIC_SCHEMA_VERSION,
        "live": live,
        "history": build_history_diagnostics(live),
    }
