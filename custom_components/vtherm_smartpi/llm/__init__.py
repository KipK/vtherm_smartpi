"""Read-only SmartPI tools for Home Assistant's LLM API.

The tools let an assistant (Assist, or any client of Home Assistant's MCP server) read what
SmartPI does for the thermostats exposed to it: list them, summarize their regulation, read
their recorded history, explain the jumps of the command and check their diagnostics.
Home Assistant loads this platform by its name, ``llm``. Nothing is written.
"""

from __future__ import annotations

from homeassistant.components.llm import LLMTools
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import llm

from .targets import exposed_targets
from .tools import (
    DiagnoseTool,
    ExplainCommandTool,
    GetHistoryTool,
    GetStatusTool,
    ListThermostatsTool,
)

_PROMPT_EN = (
    "The vtherm_smartpi__ tools are read-only and cover the Versatile Thermostats driven by SmartPI that are "
    "exposed to the assistant. Start with list_thermostats to find the thermostat, then get_status for the "
    "current regulation and diagnose for the known problems. Report plain values and cite their field path "
    "(for example model.dead_time_s). Name the timing only with the words \"dead time\" and \"emitter lag\": "
    "response_time_constant_s is the rest of the emitter lag after the dead time. To tell why the command "
    "jumps or oscillates, call explain_command over the period instead of guessing, and use get_history for "
    "the series (fetch every page with the same bounds). live/... fields of get_history hold values only "
    "when the debug mode recorded them. These tools change nothing: never present a change of settings as "
    "done, and only suggest one for the user to make."
)

_PROMPT_FR = (
    "Les outils vtherm_smartpi__ sont en lecture seule et couvrent les Versatile Thermostat pilotés par SmartPI "
    "et exposés à l'assistant. Commencer par list_thermostats pour trouver le thermostat, puis get_status pour "
    "la régulation courante et diagnose pour les problèmes connus. Donner les valeurs simples en citant le "
    "chemin du champ (par exemple model.dead_time_s). Ne nommer les durées que par « temps mort » et « retard de "
    "l'émetteur » : response_time_constant_s est le reste du retard de l'émetteur après le temps mort. Pour "
    "dire pourquoi la commande saute ou oscille, appeler explain_command sur la période plutôt que deviner, et "
    "utiliser get_history pour les séries (récupérer toutes les pages avec les mêmes bornes). Les champs "
    "live/... de get_history n'ont de valeurs que si le mode debug les a enregistrés. Ces outils ne modifient "
    "rien : ne jamais présenter un changement de réglage comme fait, seulement le suggérer à l'utilisateur."
)


def assistant_prompt(language: str | None) -> str:
    """Return the prompt fragment in the language of the request (French or English)."""
    return _PROMPT_FR if (language or "").lower().startswith("fr") else _PROMPT_EN


@callback
def async_get_tools(
    hass: HomeAssistant,
    llm_context: llm.LLMContext,
    api_id: str,
) -> LLMTools | None:
    """Return the SmartPI tools for Home Assistant's Assist API."""
    if api_id != llm.LLM_API_ASSIST:
        return None
    entity_ids = [target.climate_entity_id for target in exposed_targets(hass, llm_context)]
    if not entity_ids:
        return None
    return LLMTools(
        tools=[
            ListThermostatsTool(),
            GetStatusTool(entity_ids),
            GetHistoryTool(entity_ids),
            ExplainCommandTool(entity_ids),
            DiagnoseTool(entity_ids),
        ],
        prompt=assistant_prompt(llm_context.language),
    )
