"""Findings of the diagnose tool: the checks of the troubleshooting table on the current live values."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from typing import Any

from ..smartpi.guards import GUARD_CUT_STATE
from ..smartpi.learning_start import LEARNING_PULSES_STAGE
from .common import get_path

_Live = Mapping[str, Any]

# Deadband P modes that only exist while the damped P option is on (the mode
# "deadzone_edge" also occurs outside the deadband with the option off).
_DEADBAND_P_OPTION_MODES = ("deadband_quiet", "deadband_edge", "deadband_edge_pending")

_BLOCK_REASONS = {
    "heating unavailable": (
        "the heating unavailable entity is on",
        "l'entité chauffage indisponible est active",
    ),
    "disturbance": (
        "the disturbance entity is on",
        "l'entité de perturbation est active",
    ),
    "paused": (
        "the learning was paused with the set_smartpi_learning service",
        "l'apprentissage a été mis en pause avec le service set_smartpi_learning",
    ),
}

_VALVE_ISSUES = {
    "dpercent_filter": (
        "Versatile Thermostat holds small opening changes (regulation threshold), so the valve does not follow every SmartPI step",
        "Versatile Thermostat retient les petits changements d'ouverture (seuil de régulation), la vanne ne suit donc pas chaque pas de SmartPI",
    ),
    "period_filter": (
        "Versatile Thermostat delays the opening changes (minimum regulation period)",
        "Versatile Thermostat retarde les changements d'ouverture (période minimale de régulation)",
    ),
    "opening_remap": (
        "the minimum or maximum opening of Versatile Thermostat conflicts with the SmartPI valve linearization",
        "l'ouverture minimale ou maximale de Versatile Thermostat entre en conflit avec la linéarisation de vanne de SmartPI",
    ),
}


def _finding(code: str, severity: str, en: str, fr: str, live: _Live, *paths: str) -> dict[str, Any]:
    """Return a finding with the live fields it was read from, with their values."""
    return {
        "code": code,
        "severity": severity,
        "message_en": en,
        "message_fr": fr,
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
            "L'apprentissage est en pause : le capteur d'eau chaude ne donne aucune valeur.",
            live, "learning.block_reason", "water.mode", "water.water_temperature"))
    elif reason is not None:
        en, fr = _BLOCK_REASONS.get(reason, (str(reason), str(reason)))
        findings.append(_finding(
            "learning_paused", "warning",
            f"Every learning is paused: {en}.",
            f"Tout l'apprentissage est en pause : {fr}.",
            live, "learning.block_reason", "learning.enabled"))
    if stage == "bootstrap" and str(status).startswith("step1"):
        findings.append(_finding(
            "bootstrap_waiting_response_model", "info",
            "The bootstrap waits for the first response model of the mode: no learning window opens before it. "
            "See the reasons of the last response-model events.",
            "Le démarrage attend le premier modèle de réponse du mode : aucune fenêtre d'apprentissage ne s'ouvre avant lui. "
            "Voir les raisons des derniers événements du modèle de réponse.",
            live, "learning.stage", "learning.bootstrap_status", "analysis.learning.response_model.events",
            "analysis.learning.response_model.last_reason"))
    elif stage == "bootstrap":
        findings.append(_finding(
            "bootstrap_collecting", "info",
            f"The bootstrap is collecting its first measurements ({status}).",
            f"Le démarrage collecte ses premières mesures ({status}).",
            live, "learning.stage", "learning.bootstrap_status", "learning.bootstrap_progress_percent"))
    elif stage == LEARNING_PULSES_STAGE:
        findings.append(_finding(
            "measurement_pulses_running", "info",
            "The direct start is running its measurement pulses.",
            "Le démarrage direct réalise ses impulsions de mesure.",
            live, "learning.stage", "learning.start.pulses_done", "learning.start.pulse"))
    elif stage == "degraded":
        findings.append(_finding(
            "learning_degraded", "warning",
            "The learning history is full but the time constant of the room is not reliable.",
            "L'historique d'apprentissage est complet mais la constante de temps de la pièce n'est pas fiable.",
            live, "learning.stage", "model.tau_reliable", "model.tau_min"))
    if reason is None and isinstance(last_reason, str) and last_reason.startswith("skip"):
        findings.append(_finding(
            "learning_skipping_windows", "info",
            f"The last learning window was skipped: {last_reason}.",
            f"La dernière fenêtre d'apprentissage a été ignorée : {last_reason}.",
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
            f"La dernière demande de calibration a été refusée ({last_request}).",
            live, "calibration.last_request", "learning.stage", "learning.enabled"))
    if result == "cancelled" or interruptions:
        findings.append(_finding(
            "calibration_interrupted", "warning",
            "The calibration was cancelled or one of its pulses was interrupted.",
            "La calibration a été annulée ou l'une de ses impulsions a été interrompue.",
            live, "calibration.result", "calibration.interruptions"))
    if result == "time limit":
        findings.append(_finding(
            "calibration_time_limit", "warning",
            "The calibration ended at its 48 hour limit.",
            "La calibration s'est terminée à sa limite de 48 heures.",
            live, "calibration.result", "calibration.pulses_done"))
    if result == "pulses done":
        findings.append(_finding(
            "calibration_no_agreement", "info",
            "The calibration pulses were read without two of them agreeing: nothing was corrected.",
            "Les impulsions de calibration ont été lues sans que deux d'entre elles concordent : rien n'a été corrigé.",
            live, "calibration.result", "calibration.pulses_done"))
    return findings


def _valve(live: _Live) -> list[dict[str, Any]]:
    issues = get_path(live, "valve", "issues")
    return [
        _finding(
            f"valve_{issue}", "warning",
            f"Valve configuration: {_VALVE_ISSUES[issue][0]}.",
            f"Configuration de la vanne : {_VALVE_ISSUES[issue][1]}.",
            live, "valve.issues", "valve.vt_dpercent", "valve.vt_period_min", "valve.opening_remap_active")
        for issue in (issues if isinstance(issues, list) else [])
        if issue in _VALVE_ISSUES
    ]


def _water(live: _Live) -> list[dict[str, Any]]:
    if get_path(live, "water", "water_too_cold") is True:
        return [_finding(
            "water_too_cold", "warning",
            "The water of the emitter is too cold to heat the room: the learning of the heating rate skips its windows.",
            "L'eau de l'émetteur est trop froide pour chauffer la pièce : l'apprentissage du taux de chauffe ignore ses fenêtres.",
            live, "water.water_too_cold", "water.water_temperature", "water.heat_output_factor")]
    return []


def _response_model(live: _Live) -> list[dict[str, Any]]:
    confidence = get_path(live, "model", "response_confidence")
    if confidence == "provisional":
        return [_finding(
            "response_model_provisional", "info",
            "The response model rests on one event, or on values carried over from a previous version: it is provisional.",
            "Le modèle de réponse repose sur un seul événement, ou sur des valeurs reprises d'une version précédente : il est provisoire.",
            live, "model.response_confidence", "model.response_source", "analysis.learning.response_model.events")]
    if confidence == "dead time assumed":
        return [_finding(
            "dead_time_assumed", "info",
            "No event told the dead time apart: half of the emitter lag is assumed as dead time.",
            "Aucun événement n'a distingué le temps mort : la moitié du retard de l'émetteur est supposée être du temps mort.",
            live, "model.response_confidence", "model.dead_time_s", "model.response_time_constant_s")]
    if get_path(live, "model", "dead_time_s") is None and get_path(live, "control", "phase") == "Stable":
        return [_finding(
            "response_model_missing", "info",
            "The thermostat regulates without a response model: the anticipation uses the dead time after a start.",
            "Le thermostat régule sans modèle de réponse : l'anticipation utilise le temps mort après un démarrage.",
            live, "model.dead_time_s", "analysis.control.anticipation_horizon_source")]
    return []


def _regulation(live: _Live) -> list[dict[str, Any]]:
    findings = []
    if str(get_path(live, "temperature", "integral_mode")).startswith("I:FREEZE(missing_sensor)"):
        findings.append(_finding(
            "indoor_temperature_missing", "warning",
            "The indoor temperature is unknown: the regulation is frozen and the output is kept at 0 once the kept command expires.",
            "La température intérieure est inconnue : la régulation est gelée et la sortie reste à 0 une fois la commande conservée expirée.",
            live, "temperature.integral_mode", "temperature.indoor"))
    if get_path(live, "control", "mode") == GUARD_CUT_STATE:
        findings.append(_finding(
            "heating_cut_above_setpoint", "info",
            "The room went past the setpoint by the near band above it: the heating is forced off until it comes back.",
            "La pièce a dépassé la consigne de la bande proche au-dessus : le chauffage est coupé jusqu'au retour.",
            live, "control.mode", "temperature.indoor", "temperature.setpoint"))
    if get_path(live, "control", "saturation_state") in ("SAT_HI", "SAT_LO"):
        findings.append(_finding(
            "output_saturated", "info",
            "The output is at its limit: the integral stops accumulating against it.",
            "La sortie est à sa limite : l'intégrale cesse de s'accumuler contre elle.",
            live, "control.saturation_state", "power.command_percent"))
    if get_path(live, "analysis", "governance", "kp_source") == "safe":
        findings.append(_finding(
            "safe_gains", "info",
            "The gains are the safe fallback because the model is incomplete.",
            "Les gains sont ceux de repli sûr car le modèle est incomplet.",
            live, "analysis.governance.kp_source", "control.kp", "control.ki"))
    if get_path(live, "feedforward", "deadband_p_mode") in _DEADBAND_P_OPTION_MODES:
        findings.append(_finding(
            "deadband_p_option", "info",
            "The option \"Allow damped P near deadband edge\" is on: the proportional term reacts to sensor steps near the "
            "edge of the deadband, which can move the command by a few points at each step. Whether to keep it is the user's choice.",
            "L'option « Autoriser P amorti près du bord de bande morte » est activée : le terme proportionnel réagit aux pas "
            "du capteur près du bord de la bande morte, ce qui peut déplacer la commande de quelques points à chaque pas. "
            "Son maintien relève du choix de l'utilisateur.",
            live, "feedforward.deadband_p_mode", "power.p_percent", "control.in_deadband"))
    restart = get_path(live, "control", "last_restart")
    if isinstance(restart, Mapping) and restart.get("bridged") is False:
        findings.append(_finding(
            "restart_not_bridged", "info",
            f"The last restart was not bridged ({restart.get('reason')}): SmartPI started again carefully.",
            f"Le dernier redémarrage n'a pas été relayé ({restart.get('reason')}) : SmartPI est reparti prudemment.",
            live, "control.last_restart"))
    resolution = get_path(live, "room_model", "sensor_resolution_c")
    if isinstance(resolution, (int, float)) and resolution >= 0.1:
        findings.append(_finding(
            "coarse_sensor", "info",
            "The indoor sensor moves by steps of 0.1 degC or more: the learning is best effort and the room model keeps no walls.",
            "Le capteur intérieur varie par pas de 0,1 °C ou plus : l'apprentissage est au mieux et le modèle de pièce n'identifie pas les murs.",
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
            "L'option « Enregistrer les diagnostics complets (debug) » est activée : le Recorder conserve le bloc live complet, "
            "ce qui est volumineux. La désactiver une fois l'analyse terminée.",
            live))
    return sorted(findings, key=lambda finding: finding["severity"] != "warning")
