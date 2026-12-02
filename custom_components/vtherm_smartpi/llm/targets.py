"""SmartPI thermostats the LLM tools can address, and the access rules that apply to them."""

from __future__ import annotations

from dataclasses import dataclass

from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.components.climate import DOMAIN as CLIMATE_DOMAIN
from homeassistant.components.homeassistant import async_should_expose
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers import llm

from ..const import DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX, DOMAIN
from ..sensor import VT_DOMAIN, is_debug_recording


@dataclass(frozen=True)
class Target:
    """A thermostat driven by SmartPI: its climate entity and its diagnostic sensor."""

    climate_entity_id: str
    diagnostic_entity_id: str
    debug_recording: bool


def smartpi_targets(hass: HomeAssistant) -> list[Target]:
    """Return the loaded SmartPI thermostats, found through their diagnostic sensors.

    A diagnostic sensor exists only while its thermostat uses SmartPI, and its unique id
    ends with the unique id of the thermostat.
    """
    registry = er.async_get(hass)
    prefix = f"{DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX}_"
    targets: list[Target] = []
    for entry in hass.config_entries.async_entries(DOMAIN):
        for sensor in er.async_entries_for_config_entry(registry, entry.entry_id):
            if sensor.domain != SENSOR_DOMAIN or sensor.disabled_by is not None:
                continue
            if not sensor.unique_id.startswith(prefix):
                continue
            climate_entity_id = registry.async_get_entity_id(
                CLIMATE_DOMAIN, VT_DOMAIN, sensor.unique_id.removeprefix(prefix)
            )
            if climate_entity_id is None:
                continue
            if hass.states.get(climate_entity_id) is None or hass.states.get(sensor.entity_id) is None:
                continue
            targets.append(Target(climate_entity_id, sensor.entity_id, is_debug_recording(entry)))
    return sorted(targets, key=lambda target: target.climate_entity_id)


def exposed_targets(hass: HomeAssistant, llm_context: llm.LLMContext) -> list[Target]:
    """Return the SmartPI thermostats exposed to the assistant that makes the request."""
    return [
        target
        for target in smartpi_targets(hass)
        if async_should_expose(hass, llm_context.assistant, target.climate_entity_id)
    ]


def find_target(hass: HomeAssistant, llm_context: llm.LLMContext, entity_id: str) -> Target | None:
    """Return the exposed SmartPI thermostat of a climate entity id, None when there is none."""
    return next(
        (target for target in exposed_targets(hass, llm_context) if target.climate_entity_id == entity_id),
        None,
    )


async def read_denied(hass: HomeAssistant, llm_context: llm.LLMContext, entity_id: str) -> bool:
    """Return True unless the user of the request may read the entity (administrators always may)."""
    context = llm_context.context
    user = await hass.auth.async_get_user(context.user_id) if context and context.user_id else None
    if user is None:
        return True
    return not user.is_admin and not user.permissions.check_entity(entity_id, POLICY_READ)
