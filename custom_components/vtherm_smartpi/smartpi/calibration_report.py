"""End-of-calibration report: the bus event and the persistent notification.

The algorithm only holds the report of a calibration that ended (``LearningStart.take_report``, taken once); the
handler calls ``schedule_report`` after its calculation, which fires the event and the notification from a task of
its own, so that nothing here can delay or break the regulation.

A calibration measures the response model above all (smartpi/calibration.py). One whose response is confirmed
dismisses the notification of the thermostat, interrupted pulses or not. One whose response is not confirmed creates
the notification, or replaces the previous one, when the user can act on it: a requested calibration, or an automatic
one that SmartPI will not ask for again (``retry`` false: attempts used, or no home position). An automatic one that
will be asked for again gives the bus event only. The notification says what happened (result, pulses, responses
measured and why the response is not confirmed, heating-rate readings, interruptions), what it means for the
regulation and what to do; the advice on the setpoint is given only when a setpoint change interrupted a pulse. Texts
come from the ``issues`` section of the translations.

The notice that the automatic calibration cannot start (``LearningStart.take_notice``, smartpi/auto_calibration.py) uses
the same notification: no quiet night came for days, or the home position is unknown; it suggests requesting a
calibration at a moment when no sun reaches the room. It is given once per wait; a later calibration report replaces
it and a confirmed calibration dismisses it. It gives no bus event.
"""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Any

from homeassistant.components import persistent_notification
from homeassistant.helpers import translation

from ..const import DOMAIN, EventType
from .auto_calibration import NOTICE_HEATING_CUT, NOTICE_NO_POSITION
from .calibration import HEATING_RATE_AGREE, HEATING_RATE_DISAGREE, RESULT_CANCELLED
from .pulse_timing import REASON_CUT

_LOGGER = logging.getLogger(__name__)

EVENT_TYPE = "calibration_ended"
_PREFIX = f"component.{DOMAIN}.issues"
_KEYS = {   # plain word -> translation key (entries of the ``issues`` section whose title is the text)
    "response confirmed": "calibration_result_confirmed", "readings agree": "calibration_result_agreed",
    "pulses done": "calibration_result_pulses_done",
    "time limit": "calibration_result_time_limit", "cancelled": "calibration_result_cancelled",
    "setpoint change": "calibration_reason_setpoint_change", "thermostat stopped": "calibration_reason_thermostat_stopped",
    "mode change": "calibration_reason_mode_change", "learning paused": "calibration_reason_learning_paused",
    "heating unavailable": "calibration_reason_heating_unavailable", "disturbance": "calibration_reason_disturbance",
    "water temperature missing": "calibration_reason_water_temperature_missing",
    "waiting for water sample": "calibration_reason_waiting_for_water_sample",
}
_TEXTS = {   # translation key -> English text used when the translation is missing ({placeholders} filled in)
    "calibration_cause_too_few": "Too few heating responses could be measured: {responses} for {pulses} pulses.",
    "calibration_cause_disagree": "The {responses} heating responses measured do not agree with each other.",
    "calibration_heating_rate_agree": "The heating rate readings agree.",
    "calibration_heating_rate_disagree": "The heating rate readings do not agree.",
    "calibration_heating_rate_not_read": "The heating rate could not be read.",
    "calibration_no_interruption": "No pulse was interrupted.",
    "calibration_interruptions": "Pulse interruptions:",
    "calibration_meaning": "The regulation goes on with the values it has learned, and the learning goes on with the "
                           "setpoint changes.",
    "calibration_action_retry": "SmartPI will try again by itself on a quiet night: there is nothing to do.",
    "calibration_action_request": "You can request a calibration again later.",
    "calibration_cause_heating_cut": "No pulse could start: a heating cut was expected during the hours a pulse "
                                     "needs, as on the previous days.",
    "calibration_action_heating_cut": "A calibration you request also waits while a heating cut is expected in the "
                                      "hours after the request, and starts at other hours.",
    "calibration_advice_setpoint": "A pulse lasts about {duration}: keep the setpoint unchanged meanwhile, preferably "
                                   "at night.",
}
_NOTICE_KEYS = {NOTICE_NO_POSITION: "calibration_notice_no_position",
                NOTICE_HEATING_CUT: "calibration_notice_heating_cut"}
_NOTICE_KEY_NO_NIGHT = "calibration_notice_no_night"
_NOTICE_TEXTS = {   # translation key -> English message used when the translation is missing
    "calibration_notice_no_night": "SmartPI has found no quiet night for the automatic calibration of {name} in "
                                   "{days} days: a pulse needs a night of about {duration} with the setpoint "
                                   "unchanged. You can request a calibration yourself (service "
                                   "force_smartpi_calibration) at a moment when no sun reaches the room and the "
                                   "setpoint stays unchanged for about {duration}, by day too.",
    "calibration_notice_heating_cut": "SmartPI cannot start the automatic calibration of {name}: for {days} days a "
                                      "heating cut was expected during the hours a pulse needs (about {duration}), as "
                                      "on the previous days. It starts by itself on a night when no heating cut is "
                                      "expected at those hours. A calibration you request also waits while a heating "
                                      "cut is expected in the hours after the request, and starts at other hours.",
    "calibration_notice_no_position": "The home position is not set in Home Assistant: SmartPI cannot choose a night "
                                      "for the automatic calibration of {name}. Set the home location in Home "
                                      "Assistant, or request a calibration yourself (service "
                                      "force_smartpi_calibration) at a moment when no sun reaches the room and the "
                                      "setpoint stays unchanged for about {duration}.",
}
_TITLE = "SmartPI calibration of {name}"
_MESSAGE = "Calibration of {name}: {result}.\n\n{details}\n\n{meaning}\n\n{action}"
_EVENT_FIELDS = ("result", "automatic", "interruptions", "pulses", "response_confirmed", "responses", "heating_rate",
                 "outcomes", "retry")


def notification_id(thermostat: Any) -> str:
    """One notification per thermostat."""
    return f"{DOMAIN}_calibration_{getattr(thermostat, 'unique_id', None) or thermostat.entity_id}"


def needs_notification(report: dict[str, Any]) -> bool:
    """True when the user should read about the calibration: its response is not confirmed and it was requested, or
    SmartPI will not ask for it again."""
    if report.get("response_confirmed"):
        return False
    return not report["automatic"] or not report.get("retry")


def _text(words: dict[str, str], plain: str) -> str:
    return words.get(f"{_PREFIX}.{_KEYS.get(plain, '')}.title", plain)


def _sentence(words: dict[str, str], key: str, **values: Any) -> str:
    return words.get(f"{_PREFIX}.{key}.title", _TEXTS[key]).format(**values)


def compose(words: dict[str, str], name: str, report: dict[str, Any]) -> str:
    """The text of the notification of ``report`` with the translations ``words``."""
    pulses, responses = report.get("pulses", 0), report.get("responses", 0)
    duration = f"{round(report['duration_s'] / 3600.0)} h"
    details = []
    # the cut explains a calibration that ran out of time without a pulse, not one the user or SmartPI cancelled
    cut = report.get("waiting_reason") == REASON_CUT and not pulses and report["result"] != RESULT_CANCELLED
    if cut:
        details.append(_sentence(words, "calibration_cause_heating_cut"))
    elif report["result"] != RESULT_CANCELLED:
        cause = "calibration_cause_too_few" if responses < 2 else "calibration_cause_disagree"
        details.append(_sentence(words, cause, responses=responses, pulses=pulses))
        rate = report.get("heating_rate")
        details.append(_sentence(words, "calibration_heating_rate_agree" if rate == HEATING_RATE_AGREE else
                                 "calibration_heating_rate_disagree" if rate == HEATING_RATE_DISAGREE else
                                 "calibration_heating_rate_not_read"))
    interruptions = report["interruptions"]
    if interruptions:
        lines = [f"- {_text(words, i['reason'])}, {datetime.fromisoformat(i['at']):%Y-%m-%d %H:%M}" for i in interruptions]
        details.append("\n".join([_sentence(words, "calibration_interruptions"), *lines]))
    else:
        details.append(_sentence(words, "calibration_no_interruption"))
    action = [_sentence(words, "calibration_action_retry" if report.get("retry") else
                        "calibration_action_heating_cut" if cut else "calibration_action_request")]
    if any(i["reason"] == "setpoint change" for i in interruptions):
        action.append(_sentence(words, "calibration_advice_setpoint", duration=duration))
    return words.get(f"{_PREFIX}.calibration_report.description", _MESSAGE).format(
        name=name, result=_text(words, report["result"]), details="\n\n".join(details),
        meaning=_sentence(words, "calibration_meaning"), action=" ".join(action))


async def async_report_calibration(thermostat: Any, report: dict[str, Any]) -> None:
    """Fire the event and update the notification of the thermostat; a failure is logged, never raised."""
    hass = thermostat.hass
    try:
        hass.bus.async_fire(EventType.SMART_PI_EVENT.value, {
            "entity_id": thermostat.entity_id, "type": EVENT_TYPE,
            **{field: report.get(field) for field in _EVENT_FIELDS},
        })
        ident = notification_id(thermostat)
        if report.get("response_confirmed"):
            persistent_notification.async_dismiss(hass, ident)
            return
        if not needs_notification(report):
            return
        words = await translation.async_get_translations(hass, hass.config.language, "issues", {DOMAIN})
        name = getattr(thermostat, "name", None) or thermostat.entity_id
        title = words.get(f"{_PREFIX}.calibration_report.title", _TITLE).format(name=name)
        persistent_notification.async_create(hass, compose(words, name, report), title=title, notification_id=ident)
    except Exception:  # pylint: disable=broad-except
        _LOGGER.exception("%s - Calibration report failed", getattr(thermostat, "entity_id", ""))


def compose_notice(words: dict[str, str], name: str, notice: dict[str, Any]) -> str:
    """The text of the notice that the automatic calibration cannot start, with the translations ``words``."""
    key = _NOTICE_KEYS.get(notice["notice"], _NOTICE_KEY_NO_NIGHT)
    return words.get(f"{_PREFIX}.{key}.description", _NOTICE_TEXTS[key]).format(
        name=name, days=notice.get("waited_days", 0), duration=f"{round(notice['duration_s'] / 3600.0)} h")


async def async_notify_waiting(thermostat: Any, notice: dict[str, Any]) -> None:
    """Create the notification of the thermostat for ``notice``; a failure is logged, never raised."""
    hass = thermostat.hass
    try:
        words = await translation.async_get_translations(hass, hass.config.language, "issues", {DOMAIN})
        name = getattr(thermostat, "name", None) or thermostat.entity_id
        title = words.get(f"{_PREFIX}.calibration_report.title", _TITLE).format(name=name)
        persistent_notification.async_create(hass, compose_notice(words, name, notice), title=title,
                                             notification_id=notification_id(thermostat))
    except Exception:  # pylint: disable=broad-except
        _LOGGER.exception("%s - Calibration notice failed", getattr(thermostat, "entity_id", ""))


def schedule_report(thermostat: Any, algo: Any) -> None:
    """Called by the handler after each calculation: send the report of a calibration that has just ended and the
    notice that the automatic calibration cannot start, if any."""
    start = getattr(algo, "_start", None)  # pylint: disable=protected-access
    take = getattr(start, "take_report", None)
    report = take() if callable(take) else None
    if isinstance(report, dict):
        thermostat.hass.async_create_task(async_report_calibration(thermostat, report))
    take = getattr(start, "take_notice", None)
    notice = take() if callable(take) else None
    if isinstance(notice, dict):
        thermostat.hass.async_create_task(async_notify_waiting(thermostat, notice))
