"""The read-only SmartPI tools of Home Assistant's LLM API.

Each tool reads the diagnostic sensor of a thermostat driven by SmartPI that is exposed to
Assist: its current state for the status and the diagnosis, its Recorder history for the
history and the explanation of the command. Nothing is written.
"""

from __future__ import annotations

from homeassistant.util import dt as dt_util

import logging
from collections.abc import Mapping
from typing import Any

import probatio
from homeassistant.core import HomeAssistant
from homeassistant.helpers import llm

from ..const import DOMAIN
from .common import READ_ONLY_ANNOTATIONS, TOOL_PREFIX, error_result, get_path
from .explain import DEFAULT_MIN_CHANGE_PERCENT, MAX_WINDOW_HOURS, explain_command
from .findings import diagnose
from .history import (
    HISTORY_PATHS,
    MAX_PAGE_SIZE,
    MAX_PERIOD_DAYS,
    PRESETS,
    FieldError,
    build_rows,
    live_recorded,
    select_columns,
)
from .recorder import PeriodError, RecorderUnavailable, async_read, parse_period
from .status import build_status
from .targets import Target, exposed_targets, find_target, read_denied

_LOGGER = logging.getLogger(__name__)

_TIME_NOTE = (
    "Rows are recorded changes, not regular samples; a null is a value that was not recorded or not "
    "computed. Retention, exclusions and gaps can limit the history: completeness is unknown. "
    "Never invent missing samples."
)

_ENTITY_DESCRIPTION = "SmartPI thermostat climate entity ID / entity_id climate du thermostat SmartPI"


class _SmartPITool(llm.Tool):
    """Base of the tools: read-only, tagged with the integration."""

    integration = DOMAIN
    annotations = READ_ONLY_ANNOTATIONS

    def _arguments(self, tool_input: llm.ToolInput) -> dict[str, Any] | None:
        """Return the validated arguments, None when they are not valid."""
        try:
            return self.parameters(tool_input.tool_args)
        except (ValueError, TypeError, probatio.Invalid):
            return None

    @staticmethod
    def _current_live(hass: HomeAssistant, target: Target) -> Mapping[str, Any] | None:
        """Return the current ``live`` block of the diagnostic sensor, None when it has none."""
        state = hass.states.get(target.diagnostic_entity_id)
        live = None if state is None else state.attributes.get("live")
        return live if isinstance(live, Mapping) and live else None


class ListThermostatsTool(_SmartPITool):
    """List the SmartPI thermostats exposed to Assist."""

    name = f"{TOOL_PREFIX}list_thermostats"
    title = "List SmartPI thermostats / Lister les thermostats SmartPI"
    description = (
        "EN: List the Versatile Thermostats driven by SmartPI that are exposed to the assistant, with their "
        "diagnostics entity, HVAC mode, regulation phase and learning stage. Read-only. "
        "FR: Liste les Versatile Thermostat pilotés par SmartPI et exposés à l'assistant, avec leur entité de "
        "diagnostic, leur mode HVAC, leur phase de régulation et leur étape d'apprentissage. Lecture seule."
    )

    async def async_call(
        self, hass: HomeAssistant, tool_input: llm.ToolInput, llm_context: llm.LLMContext
    ) -> llm.ToolResult:
        """List the thermostats."""
        thermostats = []
        for target in exposed_targets(hass, llm_context):
            climate = hass.states.get(target.climate_entity_id)
            live = self._current_live(hass, target)
            thermostats.append(
                {
                    "entity_id": target.climate_entity_id,
                    "name": climate.attributes.get("friendly_name") if climate else None,
                    "diagnostics_entity_id": target.diagnostic_entity_id,
                    "hvac_mode": climate.state if climate else None,
                    "phase": get_path(live, "control", "phase"),
                    "learning_stage": get_path(live, "learning", "stage"),
                }
            )
        return llm.ToolResult(data={"count": len(thermostats), "thermostats": thermostats})


class _EntityTool(_SmartPITool):
    """Base of the tools that address one thermostat by its climate entity id."""

    def __init__(self, entity_ids: list[str]) -> None:
        """Initialize the tool with the thermostats exposed when the tools were listed."""
        self.parameters = probatio.Schema(self._schema(entity_ids))

    @staticmethod
    def _entity_field(entity_ids: list[str]) -> dict[Any, Any]:
        return {
            probatio.Required("entity_id", description=_ENTITY_DESCRIPTION): probatio.In(entity_ids),
        }

    def _schema(self, entity_ids: list[str]) -> dict[Any, Any]:
        raise NotImplementedError


class GetStatusTool(_EntityTool):
    """Compact summary of the current regulation of one thermostat."""

    name = f"{TOOL_PREFIX}get_status"
    title = "SmartPI status / État SmartPI"
    description = (
        "EN: Compact plain summary of the current SmartPI regulation of a thermostat: phase, gains, "
        "temperatures, command terms, response model (dead time, emitter lag), anticipation, learning, "
        "calibration, valve, hot water and room model. Read-only. "
        "FR: Résumé simple de la régulation SmartPI courante d'un thermostat : phase, gains, températures, "
        "termes de la commande, modèle de réponse (temps mort, retard de l'émetteur), anticipation, "
        "apprentissage, calibration, vanne, eau chaude et modèle de pièce. Lecture seule."
    )

    def _schema(self, entity_ids: list[str]) -> dict[Any, Any]:
        return self._entity_field(entity_ids)

    async def async_call(
        self, hass: HomeAssistant, tool_input: llm.ToolInput, llm_context: llm.LLMContext
    ) -> llm.ToolResult:
        """Return the status."""
        data = self._arguments(tool_input)
        if data is None:
            return error_result("invalid_parameters")
        target = find_target(hass, llm_context, data["entity_id"])
        if target is None:
            return error_result("entity_not_exposed")
        live = self._current_live(hass, target)
        if live is None:
            return error_result("diagnostics_unavailable")
        climate = hass.states.get(target.climate_entity_id)
        return llm.ToolResult(
            data={
                "entity_id": target.climate_entity_id,
                "name": climate.attributes.get("friendly_name") if climate else None,
                "diagnostics_entity_id": target.diagnostic_entity_id,
                "hvac_mode": climate.state if climate else None,
                **build_status(live),
            }
        )


class DiagnoseTool(_EntityTool):
    """Findings from the current diagnostics of one thermostat."""

    name = f"{TOOL_PREFIX}diagnose"
    title = "Diagnose SmartPI / Diagnostiquer SmartPI"
    description = (
        "EN: Check the current SmartPI diagnostics of a thermostat against the known problems (learning "
        "paused or stuck, calibration refused or interrupted, valve configuration, hot water, response model, "
        "options that move the command) and return findings with a code, a severity, English and French "
        "messages and the fields they were read from. Read-only. "
        "FR: Vérifie les diagnostics SmartPI courants d'un thermostat selon les problèmes connus (apprentissage "
        "en pause ou bloqué, calibration refusée ou interrompue, configuration de la vanne, eau chaude, modèle "
        "de réponse, options qui font bouger la commande) et retourne des constats avec un code, une gravité, "
        "des messages en français et en anglais et les champs lus. Lecture seule."
    )

    def _schema(self, entity_ids: list[str]) -> dict[Any, Any]:
        return self._entity_field(entity_ids)

    async def async_call(
        self, hass: HomeAssistant, tool_input: llm.ToolInput, llm_context: llm.LLMContext
    ) -> llm.ToolResult:
        """Return the findings."""
        data = self._arguments(tool_input)
        if data is None:
            return error_result("invalid_parameters")
        target = find_target(hass, llm_context, data["entity_id"])
        if target is None:
            return error_result("entity_not_exposed")
        live = self._current_live(hass, target)
        if live is None:
            return error_result("diagnostics_unavailable")
        findings = diagnose(live, target.debug_recording)
        return llm.ToolResult(
            data={
                "entity_id": target.climate_entity_id,
                "diagnostics_entity_id": target.diagnostic_entity_id,
                "count": len(findings),
                "findings": findings,
                "notes": [
                    "Findings come from the current live values only. No finding does not prove the "
                    "regulation is right: use get_history and explain_command for what happened.",
                ],
            }
        )


class _PeriodTool(_EntityTool):
    """Base of the tools that read the Recorder history of the diagnostic sensor."""

    @staticmethod
    def _period_fields() -> dict[Any, Any]:
        return {
            probatio.Required(
                "start", description="Start, ISO 8601 with timezone / Début, ISO 8601 avec fuseau horaire"
            ): str,
            probatio.Required(
                "end", description="End, ISO 8601 with timezone / Fin, ISO 8601 avec fuseau horaire"
            ): str,
        }

    async def _checked_target(
        self, hass: HomeAssistant, llm_context: llm.LLMContext, entity_id: str
    ) -> Target | llm.ToolResult:
        """Return the thermostat, or the error when it is not exposed or the user may not read it."""
        target = find_target(hass, llm_context, entity_id)
        if target is None:
            return error_result("entity_not_exposed")
        if await read_denied(hass, llm_context, target.climate_entity_id):
            return error_result("read_permission_denied")
        return target

    @staticmethod
    def _recorder_error(err: Exception) -> llm.ToolResult:
        if isinstance(err, RecorderUnavailable):
            return error_result("recorder_unavailable")
        _LOGGER.exception("Recorder read of the SmartPI diagnostics failed")
        return error_result("recorder_query_failed")


class GetHistoryTool(_PeriodTool):
    """Recorder history of the diagnostic sensor, projected to a few fields."""

    name = f"{TOOL_PREFIX}get_history"
    title = "SmartPI history / Historique SmartPI"
    description = (
        "EN: Recorded history of the SmartPI diagnostics of a thermostat, projected to a preset "
        "(regulation: indoor, anticipated, setpoint, command, applied, ff, p, i, integral_mode, regime, phase; "
        "learning: a, b, dead_time_s, response_time_constant_s, stage, block_reason, last_reason, "
        "calibration_state; water) or to explicit fields (history/... paths, e.g. history/temperature/indoor; "
        "live/... paths only hold values when the debug mode records them). Returns columns and rows "
        "[time, values...] at each change, optionally resampled (last value per resample_s), at most 14 days, "
        "paginated: fetch every page with the same bounds and next_offset. Read-only. "
        "FR: Historique enregistré des diagnostics SmartPI d'un thermostat, projeté sur un preset (regulation, "
        "learning, water) ou sur des champs explicites (chemins history/... ; les chemins live/... n'ont de "
        "valeurs que si le mode debug les enregistre). Retourne des colonnes et des lignes [heure, valeurs...] "
        "à chaque changement, rééchantillonnées si demandé, 14 jours au plus, paginées. Lecture seule."
    )

    def _schema(self, entity_ids: list[str]) -> dict[Any, Any]:
        return {
            **self._entity_field(entity_ids),
            **self._period_fields(),
            probatio.Optional(
                "preset", description=f"Field set, default regulation / Jeu de champs ({', '.join(PRESETS)})"
            ): probatio.In(list(PRESETS)),
            probatio.Optional(
                "fields", description="Explicit field paths instead of a preset / Chemins de champs explicites"
            ): [str],
            probatio.Optional(
                "resample_s", description="Keep the last record of each bucket of this many seconds"
            ): probatio.All(int, probatio.Range(min=1, max=86400)),
            probatio.Optional("offset", default=0, description="Row offset / Décalage de lignes"): probatio.All(
                int, probatio.Range(min=0)
            ),
            probatio.Optional("limit", default=MAX_PAGE_SIZE, description="Rows per page / Lignes par page"): (
                probatio.All(int, probatio.Range(min=1, max=MAX_PAGE_SIZE))
            ),
        }

    async def async_call(
        self, hass: HomeAssistant, tool_input: llm.ToolInput, llm_context: llm.LLMContext
    ) -> llm.ToolResult:
        """Return a page of the projected history."""
        data = self._arguments(tool_input)
        if data is None:
            return error_result("invalid_parameters")
        target = await self._checked_target(hass, llm_context, data["entity_id"])
        if isinstance(target, llm.ToolResult):
            return target
        try:
            start, end, clamped = parse_period(data["start"], data["end"], MAX_PERIOD_DAYS)
            columns = select_columns(data.get("preset"), data.get("fields"))
        except PeriodError as err:
            return error_result(str(err))
        except FieldError as err:
            return error_result(str(err), allowed_history_paths=list(HISTORY_PATHS))
        offset, limit, resample_s = data["offset"], data["limit"], data.get("resample_s")
        uses_live = any(path.startswith("live/") for _, path in columns)

        def project(records):
            rows = build_rows(records, columns, start, resample_s)
            page = rows[offset : offset + limit]
            return {
                "rows": page,
                "total_rows": len(rows),
                "next_offset": offset + len(page) if offset + len(page) < len(rows) else None,
                "records": len(records),
                "live_records": sum(1 for record in records if record.live),
                "live_recorded": live_recorded(records),
            }

        try:
            result = await async_read(hass, target.diagnostic_entity_id, start, end, project, keep_live=uses_live)
        except Exception as err:  # noqa: BLE001 - reported as a tool error
            return self._recorder_error(err)

        notes = [_TIME_NOTE, "Fetch every page with the same bounds and next_offset until it is null."]
        if clamped:
            notes.append("The end was in the future and was moved to the current time.")
        if result["records"] == 0:
            notes.append(
                "No record in this period: the diagnostic sensor was not recorded then (retention, "
                "Recorder exclusion or SmartPI not running)."
            )
        if uses_live and result["live_records"] < result["records"]:
            notes.append(
                "live/... values exist only for the records made while the debug mode was on "
                f"({result['live_records']} of {result['records']} records); the others are null."
            )
        return llm.ToolResult(
            data={
                "entity_id": target.climate_entity_id,
                "diagnostics_entity_id": target.diagnostic_entity_id,
                "start": dt_util.as_local(start).isoformat(),
                "end": dt_util.as_local(end).isoformat(),
                "timezone": str(dt_util.get_default_time_zone()),
                "columns": ["time", *(column for column, _ in columns)],
                "sources": {column: path for column, path in columns},
                "rows": result["rows"],
                "offset": offset,
                "total_rows": result["total_rows"],
                "next_offset": result["next_offset"],
                "pagination_complete": result["next_offset"] is None,
                "resample_s": resample_s,
                "live_recorded": result["live_recorded"] if uses_live else None,
                "notes": notes,
            }
        )


class ExplainCommandTool(_PeriodTool):
    """Attribution of the jumps of the command to the terms of the regulation."""

    name = f"{TOOL_PREFIX}explain_command"
    title = "Explain SmartPI command / Expliquer la commande SmartPI"
    description = (
        "EN: Explain why the command of a thermostat jumped or oscillated over a period of at most 48 hours. "
        "For each change of the command of at least min_change_percent points between two records it gives the "
        "contributions in points of command (feed-forward, integral, proportional split into anticipation, "
        "setpoint, indoor temperature and gain), the change of setpoint and indoor temperature, the integral "
        "mode, regime and phase before and after, and a main cause, with the count of each cause. Read-only. "
        "FR: Explique pourquoi la commande d'un thermostat a sauté ou oscillé sur une période de 48 heures au "
        "plus. Pour chaque changement de la commande d'au moins min_change_percent points entre deux "
        "enregistrements : contributions en points de commande (anticipation, consigne, température intérieure, "
        "gain, intégrale), variation de consigne et de température, mode de "
        "l'intégrale, régime et phase avant et après, cause principale, et le décompte par cause. Lecture seule."
    )

    def _schema(self, entity_ids: list[str]) -> dict[Any, Any]:
        return {
            **self._entity_field(entity_ids),
            **self._period_fields(),
            probatio.Optional(
                "min_change_percent",
                default=DEFAULT_MIN_CHANGE_PERCENT,
                description="Smallest change of the command to explain, in points / Plus petit changement à expliquer",
            ): probatio.All(probatio.Coerce(float), probatio.Range(min=0.5, max=100)),
        }

    async def async_call(
        self, hass: HomeAssistant, tool_input: llm.ToolInput, llm_context: llm.LLMContext
    ) -> llm.ToolResult:
        """Return the events and their causes."""
        data = self._arguments(tool_input)
        if data is None:
            return error_result("invalid_parameters")
        target = await self._checked_target(hass, llm_context, data["entity_id"])
        if isinstance(target, llm.ToolResult):
            return target
        try:
            start, end, clamped = parse_period(data["start"], data["end"], MAX_WINDOW_HOURS / 24)
        except PeriodError as err:
            return error_result(str(err))
        climate = hass.states.get(target.climate_entity_id)
        hvac_mode = climate.state if climate else None
        min_change = data["min_change_percent"]
        try:
            result = await async_read(
                hass,
                target.diagnostic_entity_id,
                start,
                end,
                lambda records: explain_command(records, min_change, hvac_mode),
            )
        except Exception as err:  # noqa: BLE001 - reported as a tool error
            return self._recorder_error(err)
        notes = [
            "Changes are read between consecutive records; a slow drift below min_change_percent gives no event.",
            "points are in points of command (percent of full power); output is what remains of the change once "
            "the feed-forward, proportional and integral terms are removed (clamp to 0..100, hot-water divisor, "
            "forced output); values are recorded to 0.1.",
            "main_cause is chosen by fixed rules from the largest term; read the points before concluding.",
        ]
        if clamped:
            notes.append("The end was in the future and was moved to the current time.")
        if result["records"] == 0:
            notes.append(
                "No record with a command in this period: the diagnostic sensor was not recorded then."
            )
        return llm.ToolResult(
            data={
                "entity_id": target.climate_entity_id,
                "start": dt_util.as_local(start).isoformat(),
                "end": dt_util.as_local(end).isoformat(),
                "timezone": str(dt_util.get_default_time_zone()),
                "min_change_percent": min_change,
                **result,
                "notes": notes,
            }
        )
