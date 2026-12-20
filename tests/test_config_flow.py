"""Tests for the SmartPI config flow."""

from __future__ import annotations

from homeassistant.config_entries import SOURCE_USER
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry
import voluptuous as vol

from custom_components.vtherm_smartpi.const import (
    CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_FINE_VALVE_MODULATION,
    CONF_SMART_PI_KNEE_VALVE,
    CONF_SMART_PI_LEARNING_START,
    CONF_SMART_PI_ROOM_MODEL,
    CONF_SMART_PI_MAX_VALVE,
    CONF_SMART_PI_MIN_VALVE,
    CONF_SMART_PI_WATER_CURVE,
    CONF_SMART_PI_WATER_EMITTER,
    CONF_SMART_PI_WATER_SENSOR,
    CONF_SMART_PI_WATER_USE_SENSOR,
    CONF_TARGET_VTHERM,
    DEFAULT_OPTIONS,
    DOMAIN,
    LEARNING_STARTS,
)
from custom_components.vtherm_smartpi.config_flow import (
    _validate_valve_curve_config,
    build_options_schema,
    build_user_settings_schema,
    build_valve_curve_schema,
)

VT_DOMAIN = "versatile_thermostat"


def _schema_keys(schema) -> set[str]:
    """Return normalized voluptuous schema keys."""
    return {getattr(key, "schema", key) for key in schema.schema}


def _mock_config_entry_lookup(hass, monkeypatch, config_entry: MockConfigEntry) -> None:
    """Expose a config entry to the registry lookup without setting up its domain."""
    original_async_get_entry = hass.config_entries.async_get_entry

    def async_get_entry(entry_id: str):
        if entry_id == config_entry.entry_id:
            return config_entry
        return original_async_get_entry(entry_id)

    monkeypatch.setattr(hass.config_entries, "async_get_entry", async_get_entry)


@pytest.mark.asyncio
async def test_first_user_step_creates_default_entry(hass) -> None:
    """The first flow run must create the default global entry immediately."""
    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["title"] == "SmartPI defaults"
    assert result["data"] == DEFAULT_OPTIONS


@pytest.mark.asyncio
async def test_user_step_shows_thermostat_form_when_entry_already_exists(hass) -> None:
    """Later flow runs must open the thermostat form directly."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="SmartPI defaults",
        unique_id=DOMAIN,
        data=dict(DEFAULT_OPTIONS),
    )
    entry.add_to_hass(hass)

    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "thermostat"


@pytest.mark.asyncio
async def test_user_step_recreates_global_entry_when_only_dedicated_entries_exist(hass) -> None:
    """The global entry must be recreated when it was deleted but dedicated entries remain."""
    dedicated = MockConfigEntry(
        domain=DOMAIN,
        title="Dedicated",
        unique_id=f"{DOMAIN}-switch-target",
        data={CONF_TARGET_VTHERM: "switch-target"},
    )
    dedicated.add_to_hass(hass)

    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["title"] == "SmartPI defaults"
    assert result["data"] == DEFAULT_OPTIONS
    assert result["result"].unique_id == DOMAIN


def test_global_options_schema_hides_valve_linearization() -> None:
    """Global defaults must not expose valve-only linearization settings."""
    schema_keys = _schema_keys(build_options_schema(DEFAULT_OPTIONS))

    assert CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION not in schema_keys
    assert CONF_SMART_PI_FINE_VALVE_MODULATION not in schema_keys


def test_global_options_schema_exposes_pwm_cycle_force_option() -> None:
    """Global defaults must expose the PWM cycle force setting."""
    schema_keys = _schema_keys(build_options_schema(DEFAULT_OPTIONS))

    assert CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE in schema_keys
    assert DEFAULT_OPTIONS[CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE] is False


def test_options_schema_exposes_the_deadband_proportional_option_off_by_default() -> None:
    """The proportional term in the deadband is a setting, off by default (the regulation of before it)."""
    schema_keys = _schema_keys(build_options_schema(DEFAULT_OPTIONS))

    assert CONF_SMART_PI_DEADBAND_PROPORTIONAL in schema_keys
    assert DEFAULT_OPTIONS[CONF_SMART_PI_DEADBAND_PROPORTIONAL] is False


@pytest.mark.asyncio
async def test_thermostat_flow_hides_valve_linearization_for_non_valve(hass) -> None:
    """The per-thermostat settings form must hide valve fields for switch-like targets."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="SmartPI defaults",
        unique_id=DOMAIN,
        data=dict(DEFAULT_OPTIONS),
    )
    entry.add_to_hass(hass)

    registry = er.async_get(hass)
    climate_entry = registry.async_get_or_create(
        "climate",
        VT_DOMAIN,
        "switch-target",
        suggested_object_id="switch_target",
    )
    hass.states.async_set(
        climate_entry.entity_id,
        "heat",
        {"configuration": {"type": "thermostat_over_switch"}},
    )

    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"target_vtherm_unique_id": climate_entry.entity_id},
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "thermostat_settings"
    schema_keys = _schema_keys(result["data_schema"])
    assert CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION not in schema_keys
    assert CONF_SMART_PI_FINE_VALVE_MODULATION not in schema_keys


@pytest.mark.asyncio
async def test_thermostat_flow_shows_valve_linearization_from_vtherm_config_entry(
    hass,
    monkeypatch,
) -> None:
    """Valve targets must be detected from the VT config entry when state is not ready."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="SmartPI defaults",
        unique_id=DOMAIN,
        data=dict(DEFAULT_OPTIONS),
    )
    entry.add_to_hass(hass)

    vt_entry = MockConfigEntry(
        domain=VT_DOMAIN,
        unique_id="valve-config-target",
        data={"thermostat_type": "thermostat_over_valve"},
    )
    _mock_config_entry_lookup(hass, monkeypatch, vt_entry)

    registry = er.async_get(hass)
    climate_entry = registry.async_get_or_create(
        "climate",
        VT_DOMAIN,
        "valve-config-target",
        suggested_object_id="valve_config_target",
        config_entry=vt_entry,
    )

    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {CONF_TARGET_VTHERM: climate_entry.entity_id},
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "thermostat_settings"
    schema_keys = _schema_keys(result["data_schema"])
    assert CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION in schema_keys
    assert CONF_SMART_PI_FINE_VALVE_MODULATION in schema_keys


@pytest.mark.asyncio
async def test_thermostat_flow_shows_valve_curve_step_for_valve(hass) -> None:
    """Valve targets must get the valve curve step when linearization is enabled."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="SmartPI defaults",
        unique_id=DOMAIN,
        data=dict(DEFAULT_OPTIONS),
    )
    entry.add_to_hass(hass)

    registry = er.async_get(hass)
    climate_entry = registry.async_get_or_create(
        "climate",
        VT_DOMAIN,
        "valve-target",
        suggested_object_id="valve_target",
    )
    hass.states.async_set(
        climate_entry.entity_id,
        "heat",
        {"configuration": {"type": "thermostat_over_valve"}},
    )

    result = await hass.config_entries.flow.async_init(
        DOMAIN,
        context={"source": SOURCE_USER},
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {"target_vtherm_unique_id": climate_entry.entity_id},
    )
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: True},
    )

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "thermostat_valve_curve"
    assert _schema_keys(result["data_schema"]) == {
        CONF_SMART_PI_MIN_VALVE,
        CONF_SMART_PI_KNEE_VALVE,
        CONF_SMART_PI_MAX_VALVE,
    }

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {
            CONF_SMART_PI_MIN_VALVE: 15.0,
            CONF_SMART_PI_KNEE_VALVE: 15.0,
            CONF_SMART_PI_MAX_VALVE: 100.0,
        },
    )

    assert result["type"] == FlowResultType.FORM
    assert result["errors"] == {CONF_SMART_PI_MIN_VALVE: "valve_min_not_below_knee"}

    result = await hass.config_entries.flow.async_configure(
        result["flow_id"],
        {
            CONF_SMART_PI_MIN_VALVE: 7.0,
            CONF_SMART_PI_KNEE_VALVE: 15.0,
            CONF_SMART_PI_MAX_VALVE: 100.0,
        },
    )

    assert result["type"] == FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION] is True


def _valve_curve(min_valve, knee_valve, max_valve) -> dict[str, float]:
    """Return a valve curve form payload."""
    return {
        CONF_SMART_PI_MIN_VALVE: min_valve,
        CONF_SMART_PI_KNEE_VALVE: knee_valve,
        CONF_SMART_PI_MAX_VALVE: max_valve,
    }


def test_valve_curve_schema_accepts_high_minimum_opening() -> None:
    """A valve that only heats above a high opening must be configurable."""
    schema = build_valve_curve_schema(DEFAULT_OPTIONS)
    payload = _valve_curve(28.0, 35.0, 100.0)

    assert schema(payload) == payload
    assert _validate_valve_curve_config(payload) == {}


def test_valve_curve_form_has_no_demand_breakpoint() -> None:
    """The valve curve form offers the three openings and no demand breakpoint."""
    keys = _schema_keys(build_valve_curve_schema(DEFAULT_OPTIONS))

    assert keys == {CONF_SMART_PI_MIN_VALVE, CONF_SMART_PI_KNEE_VALVE, CONF_SMART_PI_MAX_VALVE}
    assert "smart_pi_knee_demand" not in DEFAULT_OPTIONS


def test_valve_curve_validation_ignores_a_saved_demand_breakpoint() -> None:
    """A value saved by an earlier version neither fails nor changes the validation."""
    payload = {**_valve_curve(7.0, 15.0, 100.0), "smart_pi_knee_demand": 0.0}

    assert _validate_valve_curve_config(payload) == {}


@pytest.mark.parametrize(
    "field",
    [
        CONF_SMART_PI_MIN_VALVE,
        CONF_SMART_PI_KNEE_VALVE,
        CONF_SMART_PI_MAX_VALVE,
    ],
)
@pytest.mark.parametrize("value", [-1.0, 101.0])
def test_valve_curve_schema_rejects_values_outside_percent_range(field, value) -> None:
    """Each valve curve value must stay a percentage."""
    schema = build_valve_curve_schema(DEFAULT_OPTIONS)
    payload = _valve_curve(7.0, 15.0, 100.0)
    payload[field] = value

    with pytest.raises(vol.Invalid):
        schema(payload)


@pytest.mark.parametrize(
    ("payload", "expected"),
    [
        (
            _valve_curve(35.0, 35.0, 100.0),
            {CONF_SMART_PI_MIN_VALVE: "valve_min_not_below_knee"},
        ),
        (
            _valve_curve(7.0, 60.0, 60.0),
            {CONF_SMART_PI_KNEE_VALVE: "valve_knee_not_below_max"},
        ),
        (
            _valve_curve(50.0, 40.0, 30.0),
            {
                CONF_SMART_PI_MIN_VALVE: "valve_min_not_below_knee",
                CONF_SMART_PI_KNEE_VALVE: "valve_knee_not_below_max",
            },
        ),
    ],
)
def test_valve_curve_validation_reports_the_field_to_correct(payload, expected) -> None:
    """Invalid valve curves must point at the field the user has to change."""
    assert _validate_valve_curve_config(payload) == expected


@pytest.mark.asyncio
async def test_options_flow_shows_valve_linearization_from_dedicated_target_config(
    hass,
    monkeypatch,
) -> None:
    """Dedicated valve options must expose the linearization switch."""
    plugin_entry = MockConfigEntry(
        domain=DOMAIN,
        title="Dedicated SmartPI",
        unique_id=f"{DOMAIN}-valve-options-target",
        data={CONF_TARGET_VTHERM: "valve-options-target", **DEFAULT_OPTIONS},
    )
    plugin_entry.add_to_hass(hass)

    vt_entry = MockConfigEntry(
        domain=VT_DOMAIN,
        unique_id="valve-options-target",
        data={
            "thermostat_type": "thermostat_over_climate",
            "auto_regulation_mode": "auto_regulation_valve",
        },
    )
    _mock_config_entry_lookup(hass, monkeypatch, vt_entry)

    registry = er.async_get(hass)
    registry.async_get_or_create(
        "climate",
        VT_DOMAIN,
        "valve-options-target",
        suggested_object_id="valve_options_target",
        config_entry=vt_entry,
    )

    result = await hass.config_entries.options.async_init(plugin_entry.entry_id)

    assert result["type"] == FlowResultType.FORM
    assert result["step_id"] == "init"
    schema_keys = _schema_keys(result["data_schema"])
    assert CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION in schema_keys
    assert CONF_SMART_PI_FINE_VALVE_MODULATION in schema_keys


@pytest.mark.asyncio
async def test_thermostat_and_options_flows_do_not_offer_an_emitter_lag_learning_option(hass) -> None:
    """No form offers a switch for the emitter lag learning of earlier versions; an entry that still holds its
    value opens without error."""
    entry = MockConfigEntry(domain=DOMAIN, title="SmartPI defaults", unique_id=DOMAIN,
                            data=dict(DEFAULT_OPTIONS, smart_pi_tar_learning=True))
    entry.add_to_hass(hass)
    registry = er.async_get(hass)
    climate_entry = registry.async_get_or_create("climate", VT_DOMAIN, "tar-target", suggested_object_id="tar_target")
    hass.states.async_set(climate_entry.entity_id, "heat", {"configuration": {"type": "thermostat_over_switch"}})

    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    result = await hass.config_entries.flow.async_configure(
        result["flow_id"], {"target_vtherm_unique_id": climate_entry.entity_id}
    )
    assert result["step_id"] == "thermostat_settings"
    assert "smart_pi_tar_learning" not in _schema_keys(result["data_schema"])

    options = await hass.config_entries.options.async_init(entry.entry_id)
    assert "smart_pi_tar_learning" not in _schema_keys(options["data_schema"])


def test_the_start_of_the_learning_is_an_option_that_defaults_to_the_bootstrap() -> None:
    """The global and the per-thermostat forms offer the start of the learning; the bootstrap is the default."""
    assert DEFAULT_OPTIONS[CONF_SMART_PI_LEARNING_START] == "bootstrap"
    assert LEARNING_STARTS == ("bootstrap", "direct")
    schema = build_options_schema(DEFAULT_OPTIONS)
    assert CONF_SMART_PI_LEARNING_START in _schema_keys(schema)
    key = next(k for k in schema.schema if getattr(k, "schema", k) == CONF_SMART_PI_LEARNING_START)
    assert key.default() == "bootstrap"
    assert schema({})[CONF_SMART_PI_LEARNING_START] == "bootstrap"
    assert schema({CONF_SMART_PI_LEARNING_START: "direct"})[CONF_SMART_PI_LEARNING_START] == "direct"
    with pytest.raises(vol.Invalid):
        schema({CONF_SMART_PI_LEARNING_START: "pulses"})


@pytest.mark.asyncio
async def test_an_entry_saved_before_the_option_shows_the_bootstrap_and_keeps_the_other_values(hass) -> None:
    """An entry without the key opens with the bootstrap selected; the flow saves it with the key and nothing else changed."""
    old = {k: v for k, v in DEFAULT_OPTIONS.items() if k != CONF_SMART_PI_LEARNING_START}
    old[CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE] = True
    entry = MockConfigEntry(domain=DOMAIN, title="SmartPI defaults", unique_id=DOMAIN, data=old)
    entry.add_to_hass(hass)

    form = await hass.config_entries.options.async_init(entry.entry_id)
    assert form["step_id"] == "init"
    key = next(k for k in form["data_schema"].schema if getattr(k, "schema", k) == CONF_SMART_PI_LEARNING_START)
    assert key.default() == "bootstrap"

    done = await hass.config_entries.options.async_configure(form["flow_id"], {CONF_SMART_PI_LEARNING_START: "direct"})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_LEARNING_START] == "direct"
    assert done["data"][CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE] is True


def test_the_room_model_is_an_experimental_option_that_defaults_to_off() -> None:
    """The global and the per-thermostat forms offer the room model; it is off unless the user turns it on."""
    assert DEFAULT_OPTIONS[CONF_SMART_PI_ROOM_MODEL] is False
    for schema in (build_options_schema(DEFAULT_OPTIONS), build_user_settings_schema(DEFAULT_OPTIONS, False)):
        assert CONF_SMART_PI_ROOM_MODEL in _schema_keys(schema)
        key = next(k for k in schema.schema if getattr(k, "schema", k) == CONF_SMART_PI_ROOM_MODEL)
        assert key.default() is False
        assert schema({})[CONF_SMART_PI_ROOM_MODEL] is False
        assert schema({CONF_SMART_PI_ROOM_MODEL: True})[CONF_SMART_PI_ROOM_MODEL] is True


@pytest.mark.asyncio
async def test_an_entry_saved_before_the_room_model_option_shows_it_off(hass) -> None:
    """An entry without the key opens with the option off; the flow saves it on when asked, the rest unchanged."""
    old = {k: v for k, v in DEFAULT_OPTIONS.items() if k != CONF_SMART_PI_ROOM_MODEL}
    old[CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE] = True
    entry = MockConfigEntry(domain=DOMAIN, title="SmartPI defaults", unique_id=DOMAIN, data=old)
    entry.add_to_hass(hass)

    form = await hass.config_entries.options.async_init(entry.entry_id)
    key = next(k for k in form["data_schema"].schema if getattr(k, "schema", k) == CONF_SMART_PI_ROOM_MODEL)
    assert key.default() is False

    done = await hass.config_entries.options.async_configure(form["flow_id"], {CONF_SMART_PI_ROOM_MODEL: True})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_ROOM_MODEL] is True
    assert done["data"][CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE] is True


# -- hot-water heating curve -----------------------------------------------------------------------------------
WATER_SENSOR = "sensor.water_supply"


async def _thermostat_settings_form(hass, kind: str = "thermostat_over_switch"):
    """Open the per-thermostat settings form of a new thermostat entry."""
    MockConfigEntry(domain=DOMAIN, title="SmartPI defaults", unique_id=DOMAIN, data=dict(DEFAULT_OPTIONS)).add_to_hass(hass)
    registry = er.async_get(hass)
    climate_entry = registry.async_get_or_create("climate", VT_DOMAIN, f"{kind}-target", suggested_object_id="water_target")
    hass.states.async_set(climate_entry.entity_id, "heat", {"configuration": {"type": kind}})
    hass.states.async_set(WATER_SENSOR, "55.0", {"device_class": "temperature", "unit_of_measurement": "°C"})
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
    return await hass.config_entries.flow.async_configure(
        result["flow_id"], {"target_vtherm_unique_id": climate_entry.entity_id}
    )


def _schema_key(schema, name: str):
    return next(key for key in schema.schema if getattr(key, "schema", key) == name)


@pytest.mark.asyncio
async def test_the_water_curve_is_a_thermostat_option_with_its_own_step(hass) -> None:
    """The option is on the thermostat settings, not on the defaults; checked, it opens the water step, where the
    sensor field shows only while the sensor is used."""
    assert CONF_SMART_PI_WATER_CURVE not in _schema_keys(build_options_schema(dict(DEFAULT_OPTIONS)))
    settings = await _thermostat_settings_form(hass)
    assert settings["step_id"] == "thermostat_settings"
    assert _schema_key(settings["data_schema"], CONF_SMART_PI_WATER_CURVE).default() is False

    water = await hass.config_entries.flow.async_configure(settings["flow_id"], {CONF_SMART_PI_WATER_CURVE: True})
    assert water["type"] == FlowResultType.FORM
    assert water["step_id"] == "thermostat_water_curve"
    schema = water["data_schema"]
    assert _schema_keys(schema) == {CONF_SMART_PI_WATER_EMITTER, CONF_SMART_PI_WATER_USE_SENSOR, CONF_SMART_PI_WATER_SENSOR}
    assert _schema_key(schema, CONF_SMART_PI_WATER_EMITTER).default() == "radiator"
    assert _schema_key(schema, CONF_SMART_PI_WATER_USE_SENSOR).default() is False
    assert _schema_key(schema, CONF_SMART_PI_WATER_SENSOR).visible == {"field": CONF_SMART_PI_WATER_USE_SENSOR, "value": True}

    done = await hass.config_entries.flow.async_configure(
        water["flow_id"], {CONF_SMART_PI_WATER_EMITTER: "floor", CONF_SMART_PI_WATER_USE_SENSOR: True,
                           CONF_SMART_PI_WATER_SENSOR: WATER_SENSOR}
    )
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_WATER_CURVE] is True
    assert done["data"][CONF_SMART_PI_WATER_EMITTER] == "floor"
    assert done["data"][CONF_SMART_PI_WATER_USE_SENSOR] is True
    assert done["data"][CONF_SMART_PI_WATER_SENSOR] == WATER_SENSOR


@pytest.mark.asyncio
async def test_the_water_sensor_is_required_only_when_used_and_dropped_when_hidden(hass) -> None:
    settings = await _thermostat_settings_form(hass)
    water = await hass.config_entries.flow.async_configure(settings["flow_id"], {CONF_SMART_PI_WATER_CURVE: True})
    with pytest.raises(InvalidData):
        await hass.config_entries.flow.async_configure(water["flow_id"], {CONF_SMART_PI_WATER_USE_SENSOR: True})

    done = await hass.config_entries.flow.async_configure(
        water["flow_id"], {CONF_SMART_PI_WATER_USE_SENSOR: False, CONF_SMART_PI_WATER_SENSOR: WATER_SENSOR}
    )
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_WATER_USE_SENSOR] is False
    assert done["data"][CONF_SMART_PI_WATER_SENSOR] is None


@pytest.mark.asyncio
async def test_unchecked_the_water_curve_adds_no_step(hass) -> None:
    settings = await _thermostat_settings_form(hass)
    done = await hass.config_entries.flow.async_configure(settings["flow_id"], {})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_WATER_CURVE] is False
    assert CONF_SMART_PI_WATER_SENSOR not in done["data"]


@pytest.mark.asyncio
async def test_the_water_step_follows_the_valve_curve_step(hass) -> None:
    settings = await _thermostat_settings_form(hass, "thermostat_over_valve")
    valve = await hass.config_entries.flow.async_configure(
        settings["flow_id"], {CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: True, CONF_SMART_PI_WATER_CURVE: True}
    )
    assert valve["step_id"] == "thermostat_valve_curve"
    water = await hass.config_entries.flow.async_configure(valve["flow_id"], _valve_curve(7.0, 15.0, 100.0))
    assert water["step_id"] == "thermostat_water_curve"
    done = await hass.config_entries.flow.async_configure(water["flow_id"], {})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_MIN_VALVE] == 7.0
    assert done["data"][CONF_SMART_PI_WATER_EMITTER] == "radiator"


@pytest.mark.asyncio
async def test_the_options_open_the_water_step_with_the_saved_values(hass) -> None:
    hass.states.async_set(WATER_SENSOR, "55.0", {"device_class": "temperature", "unit_of_measurement": "°C"})
    entry = MockConfigEntry(
        domain=DOMAIN, title="Dedicated SmartPI", unique_id=f"{DOMAIN}-water-options-target",
        data={CONF_TARGET_VTHERM: "water-options-target", **DEFAULT_OPTIONS, CONF_SMART_PI_WATER_CURVE: True,
              CONF_SMART_PI_WATER_EMITTER: "floor", CONF_SMART_PI_WATER_USE_SENSOR: True,
              CONF_SMART_PI_WATER_SENSOR: WATER_SENSOR},
    )
    entry.add_to_hass(hass)

    init = await hass.config_entries.options.async_init(entry.entry_id)
    assert _schema_key(init["data_schema"], CONF_SMART_PI_WATER_CURVE).default() is True
    water = await hass.config_entries.options.async_configure(init["flow_id"], {CONF_SMART_PI_WATER_CURVE: True})
    assert water["step_id"] == "water_curve"
    schema = water["data_schema"]
    assert _schema_key(schema, CONF_SMART_PI_WATER_EMITTER).default() == "floor"
    assert _schema_key(schema, CONF_SMART_PI_WATER_USE_SENSOR).default() is True
    assert _schema_key(schema, CONF_SMART_PI_WATER_SENSOR).description == {"suggested_value": WATER_SENSOR}

    done = await hass.config_entries.options.async_configure(water["flow_id"], {CONF_SMART_PI_WATER_USE_SENSOR: False})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_WATER_EMITTER] == "floor"
    assert done["data"][CONF_SMART_PI_WATER_USE_SENSOR] is False
    assert done["data"][CONF_SMART_PI_WATER_SENSOR] is None

    init = await hass.config_entries.options.async_init(entry.entry_id)
    done = await hass.config_entries.options.async_configure(init["flow_id"], {CONF_SMART_PI_WATER_CURVE: False})
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_WATER_CURVE] is False


def test_the_fine_valve_modulation_is_off_by_default() -> None:
    assert DEFAULT_OPTIONS[CONF_SMART_PI_FINE_VALVE_MODULATION] is False


@pytest.mark.asyncio
async def test_the_fine_valve_modulation_is_hidden_for_a_switch_thermostat(hass) -> None:
    switch = await _thermostat_settings_form(hass)
    assert CONF_SMART_PI_FINE_VALVE_MODULATION not in _schema_keys(switch["data_schema"])


@pytest.mark.asyncio
async def test_the_fine_valve_modulation_is_a_valve_thermostat_option_unchecked_by_default(hass) -> None:
    """The checkbox sits beside the valve linearization of a valve thermostat."""
    valve = await _thermostat_settings_form(hass, "thermostat_over_valve")
    assert CONF_SMART_PI_FINE_VALVE_MODULATION in _schema_keys(valve["data_schema"])
    assert _schema_key(valve["data_schema"], CONF_SMART_PI_FINE_VALVE_MODULATION).default() is False


@pytest.mark.asyncio
async def test_the_fine_valve_modulation_checked_is_stored_at_creation(hass) -> None:
    valve = await _thermostat_settings_form(hass, "thermostat_over_valve")
    done = await hass.config_entries.flow.async_configure(
        valve["flow_id"],
        {CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: False, CONF_SMART_PI_FINE_VALVE_MODULATION: True},
    )
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_FINE_VALVE_MODULATION] is True


@pytest.mark.asyncio
async def test_the_fine_valve_modulation_left_unchecked_is_stored_at_creation(hass) -> None:
    valve = await _thermostat_settings_form(hass, "thermostat_over_valve")
    done = await hass.config_entries.flow.async_configure(
        valve["flow_id"], {CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: False}
    )
    assert done["type"] == FlowResultType.CREATE_ENTRY
    assert done["data"][CONF_SMART_PI_FINE_VALVE_MODULATION] is False


def test_the_global_options_schema_hides_the_fine_valve_modulation() -> None:
    assert CONF_SMART_PI_FINE_VALVE_MODULATION not in _schema_keys(build_options_schema(dict(DEFAULT_OPTIONS)))


async def _valve_options_entry(hass, monkeypatch, *, saved: dict) -> MockConfigEntry:
    """A dedicated entry of a valve thermostat; ``saved`` is the option data it holds."""
    plugin_entry = MockConfigEntry(
        domain=DOMAIN,
        title="Dedicated SmartPI",
        unique_id=f"{DOMAIN}-valve-modulation-target",
        data={CONF_TARGET_VTHERM: "valve-modulation-target", **saved},
    )
    plugin_entry.add_to_hass(hass)
    vt_entry = MockConfigEntry(
        domain=VT_DOMAIN,
        unique_id="valve-modulation-target",
        data={"thermostat_type": "thermostat_over_valve"},
    )
    _mock_config_entry_lookup(hass, monkeypatch, vt_entry)
    er.async_get(hass).async_get_or_create(
        "climate",
        VT_DOMAIN,
        "valve-modulation-target",
        suggested_object_id="valve_modulation_target",
        config_entry=vt_entry,
    )
    return plugin_entry


@pytest.mark.asyncio
async def test_options_of_a_valve_entry_saved_without_the_key_show_the_modulation_unchecked(hass, monkeypatch) -> None:
    saved = {key: value for key, value in DEFAULT_OPTIONS.items() if key != CONF_SMART_PI_FINE_VALVE_MODULATION}
    entry = await _valve_options_entry(hass, monkeypatch, saved=saved)

    init = await hass.config_entries.options.async_init(entry.entry_id)

    assert _schema_key(init["data_schema"], CONF_SMART_PI_FINE_VALVE_MODULATION).default() is False


@pytest.mark.asyncio
async def test_options_show_the_saved_modulation_and_store_it_unchecked(hass, monkeypatch) -> None:
    saved = {**DEFAULT_OPTIONS, CONF_SMART_PI_FINE_VALVE_MODULATION: False, CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION: False}
    entry = await _valve_options_entry(hass, monkeypatch, saved=saved)

    init = await hass.config_entries.options.async_init(entry.entry_id)
    assert _schema_key(init["data_schema"], CONF_SMART_PI_FINE_VALVE_MODULATION).default() is False

    checked = await hass.config_entries.options.async_configure(
        init["flow_id"], {CONF_SMART_PI_FINE_VALVE_MODULATION: True}
    )
    assert checked["type"] == FlowResultType.CREATE_ENTRY
    assert checked["data"][CONF_SMART_PI_FINE_VALVE_MODULATION] is True

    init = await hass.config_entries.options.async_init(entry.entry_id)
    unchecked = await hass.config_entries.options.async_configure(
        init["flow_id"], {CONF_SMART_PI_FINE_VALVE_MODULATION: False}
    )
    assert unchecked["type"] == FlowResultType.CREATE_ENTRY
    assert unchecked["data"][CONF_SMART_PI_FINE_VALVE_MODULATION] is False
