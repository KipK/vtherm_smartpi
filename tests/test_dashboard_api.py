"""SmartPI settings through the WebSocket commands of the VTherm dashboard, and the shared field table."""
from __future__ import annotations

import math
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from awesomeversion import AwesomeVersion
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant.common import MockConfigEntry

from custom_components.vtherm_smartpi.config_flow import build_options_schema, build_valve_curve_schema
from custom_components.vtherm_smartpi.const import (
    CONF_SMART_PI_DEADBAND,
    CONF_SMART_PI_DEADBAND_INTEGRAL,
    CONF_SMART_PI_DISTURBANCE_ENTITY,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_KNEE_VALVE,
    CONF_SMART_PI_MIN_VALVE,
    CONF_SMART_PI_WATER_CURVE,
    CONF_SMART_PI_WATER_SENSOR,
    CONF_SMART_PI_WATER_USE_SENSOR,
    CONF_TARGET_VTHERM,
    DEFAULT_OPTIONS,
    DOMAIN,
)
from custom_components.vtherm_smartpi.smartpi import config_fields
from custom_components.vtherm_smartpi.smartpi.config_fields import (
    FIELDS_BY_KEY,
    SCOPE_DEDICATED,
    SCOPE_GLOBAL,
    fields_for,
    validate_patch,
)
from custom_components.vtherm_smartpi.smartpi.dashboard_api import async_register_commands

VT_DOMAIN = "versatile_thermostat"
TARGET = "vt-living-room"


@pytest.fixture(autouse=True)
def quiet_reloads(monkeypatch):
    """Keep the tests away from the VT reloads and the VT version check."""
    monkeypatch.setattr("custom_components.vtherm_smartpi._reload_affected_vtherms", AsyncMock())
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.smartpi.compatibility.async_get_integration",
        AsyncMock(return_value=SimpleNamespace(version=AwesomeVersion("10.6.2"))),
    )


@pytest.fixture
async def vt_entry(hass):
    """A Versatile Thermostat entry that runs SmartPI, with its climate entity in the registry."""
    entry = MockConfigEntry(domain=VT_DOMAIN, title="Living room", data={"proportional_function": "smartpi"})
    entry.add_to_hass(hass)
    er.async_get(hass).async_get_or_create(
        "climate", VT_DOMAIN, TARGET, config_entry=entry, suggested_object_id="living_room"
    )
    return entry


@pytest.fixture
async def ws(hass, hass_ws_client):
    assert await async_setup_component(hass, "websocket_api", {})
    async_register_commands(hass)
    return await hass_ws_client(hass)


def _global_entry(hass, **options) -> MockConfigEntry:
    entry = MockConfigEntry(domain=DOMAIN, title="SmartPI defaults", unique_id=DOMAIN, data=dict(DEFAULT_OPTIONS),
                            options=options)
    entry.add_to_hass(hass)
    return entry


async def _call(ws, **msg):
    await ws.send_json_auto_id(msg)
    return await ws.receive_json()


async def test_defaults_without_an_entry_are_the_built_in_values(hass, ws, vt_entry) -> None:
    answer = await _call(ws, type="vtherm_smartpi/config/get")
    assert answer["success"]
    result = answer["result"]
    assert result["scope"] == SCOPE_GLOBAL and result["entry_id"] is None
    assert result["values"][CONF_SMART_PI_DEADBAND] == DEFAULT_OPTIONS[CONF_SMART_PI_DEADBAND]
    assert result["thermostats_using_defaults"] == 1
    keys = {field["key"] for field in result["fields"]}
    assert CONF_SMART_PI_DISTURBANCE_ENTITY not in keys and CONF_SMART_PI_WATER_CURVE not in keys


async def test_a_thermostat_without_its_own_entry_reads_the_defaults_in_force(hass, ws, vt_entry) -> None:
    _global_entry(hass, **{CONF_SMART_PI_DEADBAND: 0.2})
    result = (await _call(ws, type="vtherm_smartpi/config/get", thermostat=vt_entry.entry_id))["result"]
    assert result["scope"] == SCOPE_GLOBAL
    assert result["values"][CONF_SMART_PI_DEADBAND] == 0.2
    assert result["climate_entity_id"] == "climate.living_room"
    assert result["is_valve"] is False


async def test_a_valid_patch_is_saved_in_the_options_with_every_other_value(hass, ws, vt_entry) -> None:
    entry = _global_entry(hass, **{CONF_SMART_PI_DEADBAND_INTEGRAL: 50})
    answer = await _call(ws, type="vtherm_smartpi/config/save", values={CONF_SMART_PI_DEADBAND: 0.1})
    result = answer["result"]
    assert result["saved"] is True and result["errors"] == {}
    assert entry.options[CONF_SMART_PI_DEADBAND] == 0.1
    assert entry.options[CONF_SMART_PI_DEADBAND_INTEGRAL] == 50
    assert result["values"][CONF_SMART_PI_DEADBAND] == 0.1


async def test_a_refused_patch_writes_nothing_and_names_each_field(hass, ws, vt_entry) -> None:
    entry = _global_entry(hass)
    answer = await _call(
        ws, type="vtherm_smartpi/config/save",
        values={CONF_SMART_PI_DEADBAND: 0.1, CONF_SMART_PI_DEADBAND_INTEGRAL: 30, "unknown": 1},
    )
    result = answer["result"]
    assert result["saved"] is False
    assert result["errors"] == {CONF_SMART_PI_DEADBAND_INTEGRAL: "out_of_range", "unknown": "unknown_field"}
    assert dict(entry.options) == {}


async def test_saving_the_defaults_creates_their_entry_when_missing(hass, ws, vt_entry) -> None:
    answer = await _call(ws, type="vtherm_smartpi/config/save", values={CONF_SMART_PI_DEADBAND: 0.3})
    assert answer["result"]["saved"] is True
    (entry,) = [e for e in hass.config_entries.async_entries(DOMAIN) if e.unique_id == DOMAIN]
    assert entry.options[CONF_SMART_PI_DEADBAND] == 0.3


async def test_own_settings_copy_the_values_in_force_and_return_to_the_defaults(hass, ws, vt_entry) -> None:
    _global_entry(hass, **{CONF_SMART_PI_DEADBAND: 0.2})
    result = (await _call(ws, type="vtherm_smartpi/config/scope", thermostat=vt_entry.entry_id,
                          scope=SCOPE_DEDICATED))["result"]
    await hass.async_block_till_done()
    assert result["scope"] == SCOPE_DEDICATED
    assert result["values"][CONF_SMART_PI_DEADBAND] == 0.2
    assert CONF_SMART_PI_DISTURBANCE_ENTITY in {field["key"] for field in result["fields"]}
    (dedicated,) = [e for e in hass.config_entries.async_entries(DOMAIN) if e.data.get(CONF_TARGET_VTHERM) == TARGET]

    saved = (await _call(ws, type="vtherm_smartpi/config/save", thermostat=vt_entry.entry_id,
                         values={CONF_SMART_PI_DEADBAND: 0.4}))["result"]
    assert saved["saved"] is True
    assert dedicated.options[CONF_SMART_PI_DEADBAND] == 0.4

    back = (await _call(ws, type="vtherm_smartpi/config/scope", thermostat=vt_entry.entry_id,
                        scope=SCOPE_GLOBAL))["result"]
    await hass.async_block_till_done()
    assert back["scope"] == SCOPE_GLOBAL
    assert back["values"][CONF_SMART_PI_DEADBAND] == 0.2
    assert hass.config_entries.async_get_entry(dedicated.entry_id) is None


async def test_a_thermostat_that_does_not_run_smartpi_is_refused(hass, ws) -> None:
    other = MockConfigEntry(domain=VT_DOMAIN, data={"proportional_function": "tpi"})
    other.add_to_hass(hass)
    answer = await _call(ws, type="vtherm_smartpi/config/get", thermostat=other.entry_id)
    assert answer["success"] is False and answer["error"]["code"] == "not_smartpi"
    answer = await _call(ws, type="vtherm_smartpi/config/get", thermostat="missing")
    assert answer["error"]["code"] == "not_found"


@pytest.mark.parametrize(
    "msg",
    [
        {"type": "vtherm_smartpi/config/get"},
        {"type": "vtherm_smartpi/config/save", "values": {}},
        {"type": "vtherm_smartpi/config/scope", "thermostat": "x", "scope": SCOPE_GLOBAL},
    ],
)
async def test_every_command_needs_an_administrator(hass, ws, hass_admin_user, msg) -> None:
    hass_admin_user.groups = []
    answer = await _call(ws, **msg)
    assert answer["success"] is False and answer["error"]["code"] == "unauthorized"


@pytest.mark.parametrize(
    ("value", "error"),
    [(True, "invalid_type"), ("0.1", "invalid_type"), (math.nan, "invalid_type"), (-0.01, "out_of_range"),
     (2.01, "out_of_range"), (0.0, None), (2.0, None)],
)
def test_number_values_are_checked_against_the_table(value, error) -> None:
    _, errors = validate_patch({CONF_SMART_PI_DEADBAND: value}, DEFAULT_OPTIONS, SCOPE_GLOBAL, False)
    assert errors.get(CONF_SMART_PI_DEADBAND) == error


def test_fields_of_a_thermostat_entry_are_refused_on_the_defaults() -> None:
    _, errors = validate_patch({CONF_SMART_PI_WATER_CURVE: True}, DEFAULT_OPTIONS, SCOPE_GLOBAL, False)
    assert errors == {CONF_SMART_PI_WATER_CURVE: "not_available"}
    _, errors = validate_patch({CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: True}, DEFAULT_OPTIONS, SCOPE_DEDICATED, False)
    assert errors == {CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: "not_available"}


def test_valve_curve_and_water_sensor_constraints() -> None:
    current = {**DEFAULT_OPTIONS, CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: True}
    _, errors = validate_patch({CONF_SMART_PI_MIN_VALVE: 20}, current, SCOPE_DEDICATED, True)
    assert errors == {CONF_SMART_PI_MIN_VALVE: "valve_min_not_below_knee"}
    _, errors = validate_patch({CONF_SMART_PI_KNEE_VALVE: 10}, current, SCOPE_DEDICATED, True)
    assert errors == {}
    _, errors = validate_patch(
        {CONF_SMART_PI_WATER_CURVE: True, CONF_SMART_PI_WATER_USE_SENSOR: True}, DEFAULT_OPTIONS, SCOPE_DEDICATED, False
    )
    assert errors == {CONF_SMART_PI_WATER_SENSOR: "required"}
    _, errors = validate_patch(
        {CONF_SMART_PI_WATER_CURVE: True, CONF_SMART_PI_WATER_USE_SENSOR: True,
         CONF_SMART_PI_WATER_SENSOR: "sensor.water"}, DEFAULT_OPTIONS, SCOPE_DEDICATED, False
    )
    assert errors == {}


def test_entity_fields_accept_their_domains_and_none() -> None:
    for value, error in ((None, None), ("binary_sensor.door", None), ("input_boolean.away", None),
                         ("switch.heater", "out_of_range"), ("nope", "invalid_type")):
        _, errors = validate_patch({CONF_SMART_PI_DISTURBANCE_ENTITY: value}, DEFAULT_OPTIONS, SCOPE_DEDICATED, False)
        assert errors.get(CONF_SMART_PI_DISTURBANCE_ENTITY) == error


def test_the_config_flow_uses_the_bounds_of_the_table() -> None:
    selectors = {getattr(key, "schema", key): value for key, value in build_options_schema(DEFAULT_OPTIONS).schema.items()}
    selectors.update(
        {getattr(key, "schema", key): value for key, value in build_valve_curve_schema(DEFAULT_OPTIONS).schema.items()}
    )
    numbers = [spec for spec in config_fields.FIELDS if spec.kind == config_fields.KIND_NUMBER]
    assert numbers
    for spec in numbers:
        config = selectors[spec.key].config
        assert (config["min"], config["max"], config["step"]) == (spec.min, spec.max, spec.step)


def test_every_default_option_except_internal_ones_has_a_field() -> None:
    assert set(DEFAULT_OPTIONS) <= set(FIELDS_BY_KEY)
    assert {f.key for f in fields_for(SCOPE_GLOBAL, False)} <= set(FIELDS_BY_KEY)
