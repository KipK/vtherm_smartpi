"""WebSocket commands of the SmartPI settings in the VTherm dashboard.

The settings live in the SmartPI config entries: one entry of defaults and, for a thermostat that has its own
settings, a dedicated entry that replaces the defaults whole. Three admin commands read them, save a patch, and switch
a thermostat between the defaults and its own settings:

- ``vtherm_smartpi/config/get``  ``{thermostat?}``                    -> state
- ``vtherm_smartpi/config/save`` ``{thermostat?, values}``            -> state + ``saved``, ``errors``
- ``vtherm_smartpi/config/scope`` ``{thermostat, scope}``             -> state

``thermostat`` is the config entry id of the Versatile Thermostat (absent or null: the defaults). A save is validated
whole before anything is written (``config_fields.validate_patch``) and writes the entry options, which reloads the
entry and the thermostats that use it, as the options flow does. The values returned are the effective ones.
"""
from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.components.climate import DOMAIN as CLIMATE_DOMAIN
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

from ..const import CONF_PROP_FUNCTION, CONF_TARGET_VTHERM, DEFAULT_OPTIONS, DOMAIN, PROP_FUNCTION_SMART_PI
from .config_fields import SCOPE_DEDICATED, SCOPE_GLOBAL, fields_for, validate_patch

VT_DOMAIN = "versatile_thermostat"
SOURCE_DASHBOARD = "dashboard"

ERROR_NOT_FOUND = "not_found"
ERROR_NOT_SMARTPI = "not_smartpi"
ERROR_CREATE_FAILED = "create_failed"


class _Refused(Exception):
    """A request the command refuses with a code."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code


def _plugin_entries(hass: HomeAssistant) -> list[ConfigEntry]:
    return hass.config_entries.async_entries(DOMAIN, include_disabled=False)


def _global_entry(hass: HomeAssistant) -> ConfigEntry | None:
    return next((entry for entry in _plugin_entries(hass) if entry.unique_id == DOMAIN), None)


def _dedicated_entry(hass: HomeAssistant, target_unique_id: str) -> ConfigEntry | None:
    return next(
        (entry for entry in _plugin_entries(hass) if entry.data.get(CONF_TARGET_VTHERM) == target_unique_id),
        None,
    )


def _entry_values(entry: ConfigEntry | None) -> dict[str, Any]:
    """Return the values an entry applies, over the defaults (the merge of ``handler._resolve_effective_config``)."""
    values = dict(DEFAULT_OPTIONS)
    if entry is not None:
        values.update(entry.data)
        values.update(entry.options)
    return values


def _target(hass: HomeAssistant, vt_entry_id: str) -> tuple[str, str, str]:
    """Return the unique id, climate entity id and name of a Versatile Thermostat entry that runs SmartPI."""
    vt_entry = hass.config_entries.async_get_entry(vt_entry_id)
    if vt_entry is None or vt_entry.domain != VT_DOMAIN:
        raise _Refused(ERROR_NOT_FOUND, "Unknown thermostat")
    if vt_entry.data.get(CONF_PROP_FUNCTION) != PROP_FUNCTION_SMART_PI:
        raise _Refused(ERROR_NOT_SMARTPI, "The thermostat does not use SmartPI")
    registry = er.async_get(hass)
    climate = next(
        (
            reg for reg in er.async_entries_for_config_entry(registry, vt_entry_id)
            if reg.domain == CLIMATE_DOMAIN and reg.platform == VT_DOMAIN and reg.unique_id
        ),
        None,
    )
    if climate is None:
        raise _Refused(ERROR_NOT_FOUND, "The thermostat has no climate entity")
    state = hass.states.get(climate.entity_id)
    return climate.unique_id, climate.entity_id, state.name if state is not None else vt_entry.title


def _is_valve(hass: HomeAssistant, entity_id: str, unique_id: str) -> bool:
    # Imported here: the config flow module imports the field table of this package.
    from ..config_flow import _is_valve_entity  # pylint: disable=import-outside-toplevel

    return _is_valve_entity(hass, entity_id, unique_id)


def _defaults_users(hass: HomeAssistant) -> int:
    """Return how many SmartPI thermostats use the defaults."""
    dedicated = {entry.data.get(CONF_TARGET_VTHERM) for entry in _plugin_entries(hass)}
    count = 0
    for vt_entry in hass.config_entries.async_entries(VT_DOMAIN):
        if vt_entry.data.get(CONF_PROP_FUNCTION) != PROP_FUNCTION_SMART_PI:
            continue
        registry = er.async_get(hass)
        unique_ids = {
            reg.unique_id for reg in er.async_entries_for_config_entry(registry, vt_entry.entry_id)
            if reg.domain == CLIMATE_DOMAIN and reg.platform == VT_DOMAIN
        }
        if not unique_ids & dedicated:
            count += 1
    return count


def _state(hass: HomeAssistant, thermostat: str | None) -> dict[str, Any]:
    """Return the settings that apply to the thermostat (or the defaults) and where they come from."""
    if thermostat is None:
        entry = _global_entry(hass)
        scope, is_valve = SCOPE_GLOBAL, False
        extra: dict[str, Any] = {"thermostats_using_defaults": _defaults_users(hass)}
    else:
        unique_id, entity_id, name = _target(hass, thermostat)
        dedicated = _dedicated_entry(hass, unique_id)
        entry = dedicated or _global_entry(hass)
        scope = SCOPE_DEDICATED if dedicated is not None else SCOPE_GLOBAL
        is_valve = _is_valve(hass, entity_id, unique_id)
        extra = {"climate_entity_id": entity_id, "name": name}
    fields = fields_for(scope, is_valve)
    values = _entry_values(entry)
    return {
        "thermostat": thermostat,
        "scope": scope,
        "entry_id": None if entry is None else entry.entry_id,
        "is_valve": is_valve,
        "values": {f.key: values.get(f.key) for f in fields},
        "fields": [f.public() for f in fields],
        **extra,
    }


async def _ensure_global_entry(hass: HomeAssistant) -> ConfigEntry:
    """Return the entry of defaults, created by the config flow when missing."""
    entry = _global_entry(hass)
    if entry is None:
        await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
        entry = _global_entry(hass)
    if entry is None:
        raise _Refused(ERROR_CREATE_FAILED, "The SmartPI defaults could not be created")
    return entry


async def _save(hass: HomeAssistant, thermostat: str | None, patch: dict[str, Any]) -> dict[str, Any]:
    state = _state(hass, thermostat)
    merged, errors = validate_patch(patch, state["values"], state["scope"], state["is_valve"])
    if errors:
        return {**state, "saved": False, "errors": errors}
    entry = hass.config_entries.async_get_entry(state["entry_id"]) if state["entry_id"] else None
    if entry is None:
        entry = await _ensure_global_entry(hass)
    options = {**_entry_values(entry), **merged}
    hass.config_entries.async_update_entry(entry, options=options)
    return {**_state(hass, thermostat), "saved": True, "errors": {}}


async def _switch_scope(hass: HomeAssistant, thermostat: str, scope: str) -> dict[str, Any]:
    unique_id, _, name = _target(hass, thermostat)
    dedicated = _dedicated_entry(hass, unique_id)
    if scope == SCOPE_DEDICATED and dedicated is None:
        # The dedicated entry starts from the values in force, so the regulation does not change.
        values = _entry_values(_global_entry(hass))
        result = await hass.config_entries.flow.async_init(
            DOMAIN,
            context={"source": SOURCE_DASHBOARD},
            data={"title": name, "values": {**values, CONF_TARGET_VTHERM: unique_id}},
        )
        if result.get("type") != "create_entry":
            raise _Refused(ERROR_CREATE_FAILED, "The thermostat settings could not be created")
    elif scope == SCOPE_GLOBAL and dedicated is not None:
        await hass.config_entries.async_remove(dedicated.entry_id)
    return _state(hass, thermostat)


def _run(handler):
    """Answer a command, turning a refusal into an error of the command."""

    async def _wrapped(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
        try:
            result = await handler(hass, msg)
        except _Refused as err:
            connection.send_error(msg["id"], err.code, str(err))
            return
        connection.send_result(msg["id"], result)

    return _wrapped


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/config/get", vol.Optional("thermostat"): vol.Any(None, str)}
)
@websocket_api.require_admin
@websocket_api.async_response
@_run
async def ws_get(hass: HomeAssistant, msg: dict[str, Any]) -> dict[str, Any]:
    """Return the SmartPI settings of a thermostat or the defaults."""
    return _state(hass, msg.get("thermostat"))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/config/save",
        vol.Optional("thermostat"): vol.Any(None, str),
        vol.Required("values"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_run
async def ws_save(hass: HomeAssistant, msg: dict[str, Any]) -> dict[str, Any]:
    """Validate and save a patch of the SmartPI settings."""
    return await _save(hass, msg.get("thermostat"), msg["values"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/config/scope",
        vol.Required("thermostat"): str,
        vol.Required("scope"): vol.In([SCOPE_GLOBAL, SCOPE_DEDICATED]),
    }
)
@websocket_api.require_admin
@websocket_api.async_response
@_run
async def ws_scope(hass: HomeAssistant, msg: dict[str, Any]) -> dict[str, Any]:
    """Give a thermostat its own settings (a copy of the values in force) or return it to the defaults."""
    return await _switch_scope(hass, msg["thermostat"], msg["scope"])


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """Register the WebSocket commands of the settings."""
    for command in (ws_get, ws_save, ws_scope):
        websocket_api.async_register_command(hass, command)
