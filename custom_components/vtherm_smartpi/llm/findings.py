"""Findings of the diagnose tool: the checks of the troubleshooting table on the current live values."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

from ..smartpi.guards import GUARD_CUT_STATE
from ..smartpi.learning_start import LEARNING_PULSES_STAGE
from .common import get_path

_Live = Mapping[str, Any]

_BLOCK_REASONS = {
    "disturbance": "the disturbance entity is on",
    "paused": "the learning was paused with the set_smartpi_learning service",
}

_VALVE_ISSUES = {
    "dpercent_filter": (
        "Versatile Thermostat holds small opening changes (regulation threshold), so the valve does not follow every SmartPI step"
    ),
    "period_filter": "Versatile Thermostat delays the opening changes (minimum regulation period)",
    "opening_remap": (
        "SmartPI cannot compensate the opening settings of Versatile Thermostat under its valve linearization "
        "(max closing below 100, or valves with different settings)"
    ),
}


def _finding(code: str, severity: str, message: str, live: _Live, *paths: str) -> dict[str, Any]:
    """Return a finding with the live fields it was read from, with their values."""
    return {
        "code": code,
        "severity": severity,
        "message": message,
        "fields": {f"live.{path}": get_path(live, *path.split(".")) for path in paths},
    }


def _learning(live: _Live) -> list[dict[str, Any]]:
    findings = []
    reason = get_path(live, "learning", "block_reason")
    stage = get_path(live, "learning", "stage")
    status = get_path(live, "learning", "bootstrap_status")
    last_reason = get_path(live, "learning", "last_reason")
    if reason == "water temperature missing":
        findings.append(_finding(
            "water_sensor_missing", "warning",
            "The learning is paused: the hot-water sensor gives no value.",
            live, "learning.block_reason", "water.mode", "water.water_temperature"))
    elif reason == "waiting for water sample":
        findings.append(_finding(
            "water_sample_waiting", "info",
            "The learning of a waits for the first hot-water factor: three water samples taken at least an hour apart, "
            "each once the emitter has been commanded on for 5 minutes in a row (half of a shorter switch on time); "
            "b and the rest of the learning go on.",
            live, "learning.block_reason", "water.mode", "water.water_temperature"))
    elif reason == "heating unavailable":
        findings.append(_finding(
            "heating_unavailable", "info",
            "The heating unavailable entity is on: the learning goes on and counts no power delivered meanwhile; the "
            "integral is held (with a hot-water sensor, from 30 minutes on: the command accounts for short pauses).",
            live, "learning.block_reason", "temperature.integral_hold_source"))
    elif reason is not None:
        cause = _BLOCK_REASONS.get(reason, str(reason))
        findings.append(_finding(
            "learning_paused", "warning",
            f"Every learning is paused: {cause}.",
            live, "learning.block_reason", "learning.enabled"))
    if stage == "bootstrap" and str(status).startswith("step1"):
        findings.append(_finding(
            "bootstrap_waiting_response_model", "info",
            "The bootstrap waits for the first response model of the mode: no learning window opens before it. "
            "See the reasons of the last response-model events.",
            live, "learning.stage", "learning.bootstrap_status", "analysis.learning.response_model.events",
            "analysis.learning.response_model.last_reason"))
    elif stage == "bootstrap":
        findings.append(_finding(
            "bootstrap_collecting", "info",
            f"The bootstrap is collecting its first measurements ({status}).",
            live, "learning.stage", "learning.bootstrap_status", "learning.bootstrap_progress_percent"))
    elif stage == LEARNING_PULSES_STAGE:
        findings.append(_finding(
            "measurement_pulses_running", "info",
            "The direct start is running its measurement pulses.",
            live, "learning.stage", "learning.start.pulses_done", "learning.start.pulse"))
    elif stage == "degraded":
        findings.append(_finding(
            "learning_degraded", "warning",
            "The learning history is full but the time constant of the room is not reliable.",
            live, "learning.stage", "model.tau_reliable", "model.tau_min"))
    if reason is None and isinstance(last_reason, str) and last_reason.startswith("skip"):
        findings.append(_finding(
            "learning_skipping_windows", "info",
            f"The last learning window was skipped: {last_reason}.",
            live, "learning.last_reason", "analysis.learning.window_outcomes_24h.a",
            "analysis.learning.window_outcomes_24h.b"))
    return findings


def _calibration(live: _Live) -> list[dict[str, Any]]:
    findings = []
    last_request = get_path(live, "calibration", "last_request")
    result = get_path(live, "calibration", "result")
    interruptions = get_path(live, "calibration", "interruptions")
    if isinstance(last_request, str) and last_request.startswith("refused"):
        findings.append(_finding(
            "calibration_refused", "info",
            f"The last calibration request was {last_request}.",
            live, "calibration.last_request", "learning.stage", "learning.enabled"))
    if result == "cancelled" or (interruptions and result != "response confirmed"):
        findings.append(_finding(
            "calibration_interrupted", "warning",
            "The calibration was cancelled or one of its pulses was interrupted.",
            live, "calibration.result", "calibration.interruptions"))
    if result == "time limit":
        findings.append(_finding(
            "calibration_time_limit", "warning",
            "The calibration ended at its 48 hour limit without confirming the heating response.",
            live, "calibration.result", "calibration.pulses_done", "calibration.responses_read"))
    if result == "pulses done":
        findings.append(_finding(
            "calibration_not_confirmed", "info",
            "The calibration pulses did not confirm the heating response (dead time and emitter lag): the regulation "
            "goes on with its learned values.",
            live, "calibration.result", "calibration.pulses_done", "calibration.responses_read"))
    return findings


def _valve(live: _Live) -> list[dict[str, Any]]:
    issues = get_path(live, "valve", "issues")
    return [
        _finding(
            f"valve_{issue}", "warning",
            f"Valve configuration: {_VALVE_ISSUES[issue]}.",
            live, "valve.issues", "valve.vt_dpercent", "valve.vt_period_min", "valve.opening_remap_active")
        for issue in (issues if isinstance(issues, list) else [])
        if issue in _VALVE_ISSUES
    ]


def _water(live: _Live) -> list[dict[str, Any]]:
    if get_path(live, "water", "water_too_cold") is True:
        return [_finding(
            "water_too_cold", "warning",
            "The water of the emitter is too cold to heat the room: the learning of the heating rate skips its windows.",
            live, "water.water_too_cold", "water.water_temperature", "water.heat_output_factor")]
    return []


def _response_model(live: _Live) -> list[dict[str, Any]]:
    confidence = get_path(live, "model", "response_confidence")
    if confidence == "provisional":
        return [_finding(
            "response_model_provisional", "info",
            "The response model rests on one event, or on values carried over from a previous version: it is provisional.",
            live, "model.response_confidence", "model.response_source", "analysis.learning.response_model.events")]
    if confidence == "dead time assumed":
        return [_finding(
            "dead_time_assumed", "info",
            "No event told the dead time apart: half of the emitter lag is assumed as dead time.",
            live, "model.response_confidence", "model.dead_time_s", "model.response_time_constant_s")]
    if get_path(live, "model", "dead_time_s") is None and get_path(live, "control", "phase") == "Stable":
        return [_finding(
            "response_model_missing", "info",
            "The thermostat regulates without a response model: the anticipation uses the dead time after a start.",
            live, "model.dead_time_s", "analysis.control.anticipation_horizon_source")]
    return []


def _regulation(live: _Live) -> list[dict[str, Any]]:
    findings = []
    if str(get_path(live, "temperature", "integral_mode")).startswith("I:FREEZE(missing_sensor)"):
        findings.append(_finding(
            "indoor_temperature_missing", "warning",
            "The indoor temperature is unknown: the regulation is frozen and the output is kept at 0 once the kept command expires.",
            live, "temperature.integral_mode", "temperature.indoor"))
    if get_path(live, "control", "mode") == GUARD_CUT_STATE:
        findings.append(_finding(
            "heating_cut_above_setpoint", "info",
            "The room went past the setpoint by the near band above it: the heating is forced off until it comes back.",
            live, "control.mode", "temperature.indoor", "temperature.setpoint"))
    if get_path(live, "control", "saturation_state") in ("SAT_HI", "SAT_LO"):
        findings.append(_finding(
            "output_saturated", "info",
            "The output is at its limit: the integral stops accumulating against it.",
            live, "control.saturation_state", "power.command_percent"))
    if get_path(live, "analysis", "governance", "kp_source") == "safe":
        findings.append(_finding(
            "safe_gains", "info",
            "The gains are the safe fallback because the model is incomplete.",
            live, "analysis.governance.kp_source", "control.kp", "control.ki"))
    if get_path(live, "analysis", "control", "deadband_integral_percent") == 0:
        findings.append(_finding(
            "deadband_integral_frozen", "info",
            "The setting \"Integral speed in the deadband\" is 0 %: the integral is frozen inside the deadband, so the room "
            "can settle with a steady offset up to the deadband width. Whether to keep it is the user's choice.",
            live, "analysis.control.deadband_integral_percent", "control.in_deadband", "temperature.error"))
    restart = get_path(live, "control", "last_restart")
    if isinstance(restart, Mapping) and restart.get("bridged") is False:
        findings.append(_finding(
            "restart_not_bridged", "info",
            f"The last restart was not bridged ({restart.get('reason')}): SmartPI started again carefully.",
            live, "control.last_restart"))
    resolution = get_path(live, "room_model", "sensor_resolution_c")
    if isinstance(resolution, (int, float)) and resolution >= 0.1:
        findings.append(_finding(
            "coarse_sensor", "info",
            "The indoor sensor moves by steps of 0.1 degC or more: the learning is best effort and the room model keeps no walls.",
            live, "room_model.sensor_resolution_c", "room_model.walls"))
    return findings


_CHECKS: tuple[Callable[[_Live], list[dict[str, Any]]], ...] = (
    _learning, _calibration, _valve, _water, _response_model, _regulation,
)


def diagnose(live: _Live, debug_recording: bool) -> list[dict[str, Any]]:
    """Return the findings for the current live values, warnings first."""
    findings = [finding for check in _CHECKS for finding in check(live)]
    if debug_recording:
        findings.append(_finding(
            "debug_mode_recording", "info",
            "The option \"Record full diagnostics (debug)\" is on: the Recorder keeps the complete live block, which is large. "
            "Turn it off once the analysis is done.",
            live))
    return sorted(findings, key=lambda finding: finding["severity"] != "warning")
