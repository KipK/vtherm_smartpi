"""Read-only SmartPI tools for Home Assistant's LLM API.

The tools let an assistant (Assist, or any client of Home Assistant's MCP server) read what
SmartPI does for the thermostats exposed to it: list them, summarize their regulation, read
their recorded history, explain the jumps of the command, check their diagnostics and read a guide
to the published values.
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
    GetGuideTool,
    GetHistoryTool,
    GetStatusTool,
    ListThermostatsTool,
)

_PROMPT = (
    "The vtherm_smartpi__ tools are read-only and cover the Versatile Thermostats driven by SmartPI that are "
    "exposed to the assistant. Start with list_thermostats, then get_status and diagnose. Cite the field path "
    "of the values you report (for example model.dead_time_s). For the meaning of values and for "
    "troubleshooting, call get_guide before answering; to tell why the command jumps or oscillates, call "
    "explain_command instead of guessing. Documentation: "
    "https://github.com/KipK/vtherm_smartpi/tree/master/documentation . "
    "These tools change nothing: never present a change of settings as done, only suggest it. "
    "Answer in the user's language."
)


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
            GetGuideTool(),
        ],
        prompt=_PROMPT,
    )
