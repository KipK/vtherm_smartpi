"""Config flow for vtherm_smartpi."""

from __future__ import annotations

from typing import Any

import probatio
import voluptuous as vol
from homeassistant import data_entry_flow
from homeassistant.config_entries import ConfigFlow, OptionsFlow
from homeassistant.helpers import selector
from homeassistant.helpers import entity_registry as er
from homeassistant.components.climate import DOMAIN as CLIMATE_DOMAIN

from .const import (
    CONF_MINIMAL_ACTIVATION_DELAY,
    CONF_MINIMAL_DEACTIVATION_DELAY,
    CONF_SMART_PI_DEADBAND,
    CONF_SMART_PI_DEADBAND_INTEGRAL,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
    CONF_SMART_PI_DEBUG,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_FINE_VALVE_MODULATION,
    CONF_SMART_PI_HYSTERESIS_OFF,
    CONF_SMART_PI_HYSTERESIS_ON,
    CONF_SMART_PI_KNEE_VALVE,
    CONF_SMART_PI_LEARNING_START,
    CONF_SMART_PI_MAX_VALVE,
    CONF_SMART_PI_MIN_VALVE,
    CONF_SMART_PI_ROOM_MODEL,
    CONF_SMART_PI_WATER_CURVE,
    CONF_SMART_PI_WATER_EMITTER,
    CONF_SMART_PI_WATER_SENSOR,
    CONF_SMART_PI_WATER_USE_SENSOR,
    CONF_TARGET_VTHERM,
    DEFAULT_FINE_VALVE_MODULATION,
    DEFAULT_OPTIONS,
    DEFAULT_WATER_CURVE,
    DEFAULT_WATER_EMITTER,
    DEFAULT_WATER_USE_SENSOR,
    DOMAIN,
    LEARNING_BLOCK_ENTITY_KEYS,
    LEARNING_STARTS,
    WATER_EMITTERS,
)

ERROR_INVALID_VALVE_CURVE = "invalid_valve_curve"
ERROR_VALVE_MIN_NOT_BELOW_KNEE = "valve_min_not_below_knee"
ERROR_VALVE_KNEE_NOT_BELOW_MAX = "valve_knee_not_below_max"
THERMOSTAT_TYPE_VALVE = "thermostat_over_valve"
THERMOSTAT_TYPE_CLIMATE = "thermostat_over_climate"
AUTO_REGULATION_VALVE = "auto_regulation_valve"
CONF_THERMOSTAT_TYPE_KEY = "thermostat_type"
CONF_AUTO_REGULATION_MODE_KEY = "auto_regulation_mode"
# Domains of the entities that block the learning (disturbance, heating unavailable)
LEARNING_BLOCK_ENTITY_DOMAINS = ["binary_sensor", "input_boolean"]


def build_main_options_schema(
    defaults: dict[str, Any],
    *,
    include_valve_linearization: bool,
    include_learning_block_entities: bool = False,
) -> vol.Schema:
    """Build the SmartPI main options schema; the entities that block the learning and the hot-water heating curve
    belong to a thermostat entry."""
    schema = {
        vol.Optional(
            CONF_MINIMAL_ACTIVATION_DELAY,
            default=defaults[CONF_MINIMAL_ACTIVATION_DELAY],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0,
                max=3600,
                step=1,
                mode=selector.NumberSelectorMode.BOX,
                unit_of_measurement="s",
            )
        ),
        vol.Optional(
            CONF_MINIMAL_DEACTIVATION_DELAY,
            default=defaults[CONF_MINIMAL_DEACTIVATION_DELAY],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0,
                max=3600,
                step=1,
                mode=selector.NumberSelectorMode.BOX,
                unit_of_measurement="s",
            )
        ),
        vol.Optional(
            CONF_SMART_PI_DEADBAND,
            default=defaults[CONF_SMART_PI_DEADBAND],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0.0,
                max=2.0,
                step=0.01,
                mode=selector.NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(
            CONF_SMART_PI_HYSTERESIS_ON,
            default=defaults[CONF_SMART_PI_HYSTERESIS_ON],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0.0,
                max=2.0,
                step=0.01,
                mode=selector.NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(
            CONF_SMART_PI_HYSTERESIS_OFF,
            default=defaults[CONF_SMART_PI_HYSTERESIS_OFF],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0.0,
                max=2.0,
                step=0.01,
                mode=selector.NumberSelectorMode.BOX,
            )
        ),
        vol.Optional(
            CONF_SMART_PI_DEADBAND_INTEGRAL,
            default=defaults[CONF_SMART_PI_DEADBAND_INTEGRAL],
        ): selector.NumberSelector(
            selector.NumberSelectorConfig(
                min=0,
                max=100,
                step=25,
                mode=selector.NumberSelectorMode.SLIDER,
                unit_of_measurement="%",
            )
        ),
        vol.Optional(
            CONF_SMART_PI_DEADBAND_PROPORTIONAL,
            default=defaults[CONF_SMART_PI_DEADBAND_PROPORTIONAL],
        ): bool,
        vol.Optional(
            CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
            default=defaults[CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE],
        ): bool,
        vol.Optional(
            CONF_SMART_PI_LEARNING_START,
            default=defaults[CONF_SMART_PI_LEARNING_START],
        ): selector.SelectSelector(
            selector.SelectSelectorConfig(
                options=list(LEARNING_STARTS),
                mode=selector.SelectSelectorMode.DROPDOWN,
                translation_key=CONF_SMART_PI_LEARNING_START,
            )
        ),
        vol.Optional(
            CONF_SMART_PI_ROOM_MODEL,
            default=defaults[CONF_SMART_PI_ROOM_MODEL],
        ): bool,
        vol.Optional(
            CONF_SMART_PI_DEBUG,
            default=defaults[CONF_SMART_PI_DEBUG],
        ): bool,
    }
    if include_valve_linearization:
        schema[
            vol.Optional(
                CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
                default=defaults[CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION],
            )
        ] = bool
        schema[
            vol.Optional(
                CONF_SMART_PI_FINE_VALVE_MODULATION,
                default=defaults.get(CONF_SMART_PI_FINE_VALVE_MODULATION, DEFAULT_FINE_VALVE_MODULATION),
            )
        ] = bool
    if include_learning_block_entities:
        schema[
            vol.Optional(
                CONF_SMART_PI_WATER_CURVE,
                default=defaults.get(CONF_SMART_PI_WATER_CURVE, DEFAULT_WATER_CURVE),
            )
        ] = bool
        for key in LEARNING_BLOCK_ENTITY_KEYS:
            schema[
                vol.Optional(key, description={"suggested_value": defaults.get(key)})
            ] = selector.EntitySelector(
                selector.EntitySelectorConfig(domain=LEARNING_BLOCK_ENTITY_DOMAINS)
            )
    return vol.Schema(schema)



def build_valve_curve_schema(defaults: dict[str, Any]) -> vol.Schema:
    """Build the SmartPI valve curve schema."""
    return vol.Schema(
        {
            vol.Optional(
                CONF_SMART_PI_MIN_VALVE,
                default=defaults[CONF_SMART_PI_MIN_VALVE],
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0,
                    max=100,
                    step=1,
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
            vol.Optional(
                CONF_SMART_PI_KNEE_VALVE,
                default=defaults[CONF_SMART_PI_KNEE_VALVE],
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0,
                    max=100,
                    step=1,
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
            vol.Optional(
                CONF_SMART_PI_MAX_VALVE,
                default=defaults[CONF_SMART_PI_MAX_VALVE],
            ): selector.NumberSelector(
                selector.NumberSelectorConfig(
                    min=0,
                    max=100,
                    step=1,
                    mode=selector.NumberSelectorMode.BOX,
                )
            ),
        }
    )


def build_water_curve_schema(defaults: dict[str, Any]) -> probatio.Schema:
    """Build the SmartPI hot-water heating curve schema: the sensor field shows only when the sensor is used."""
    return probatio.Schema(
        {
            data_entry_flow.Optional(
                CONF_SMART_PI_WATER_EMITTER,
                default=defaults.get(CONF_SMART_PI_WATER_EMITTER, DEFAULT_WATER_EMITTER),
            ): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=list(WATER_EMITTERS),
                    mode=selector.SelectSelectorMode.DROPDOWN,
                    translation_key=CONF_SMART_PI_WATER_EMITTER,
                )
            ),
            data_entry_flow.Optional(
                CONF_SMART_PI_WATER_USE_SENSOR,
                default=defaults.get(CONF_SMART_PI_WATER_USE_SENSOR, DEFAULT_WATER_USE_SENSOR),
            ): bool,
            data_entry_flow.Required(
                CONF_SMART_PI_WATER_SENSOR,
                description={"suggested_value": defaults.get(CONF_SMART_PI_WATER_SENSOR)},
                visible={"field": CONF_SMART_PI_WATER_USE_SENSOR, "value": True},
            ): selector.EntitySelector(
                selector.EntitySelectorConfig(domain="sensor", device_class="temperature")
            ),
        }
    )


def _water_curve_data(data: dict[str, Any], user_input: dict[str, Any]) -> dict[str, Any]:
    """Merge the hot-water heating curve input; a hidden or cleared sensor field is stored as unset."""
    data = dict(data)
    data.update(user_input)
    data[CONF_SMART_PI_WATER_SENSOR] = user_input.get(CONF_SMART_PI_WATER_SENSOR)
    return data


def build_options_schema(defaults: dict[str, Any]) -> vol.Schema:
    """Build the SmartPI defaults schema."""
    return build_main_options_schema(defaults, include_valve_linearization=False)


def build_user_target_schema() -> vol.Schema:
    """Build the SmartPI target thermostat schema."""
    return vol.Schema(
        {
            vol.Required(CONF_TARGET_VTHERM): selector.EntitySelector(
                selector.EntitySelectorConfig(domain=CLIMATE_DOMAIN)
            )
        }
    )


def build_user_settings_schema(
    defaults: dict[str, Any], is_valve: bool
) -> vol.Schema:
    """Build the SmartPI per-thermostat settings schema."""
    schema = dict(
        build_main_options_schema(
            defaults,
            include_valve_linearization=is_valve,
            include_learning_block_entities=True,
        ).schema
    )
    return vol.Schema(schema)


def _schema_defaults(user_input: dict[str, Any] | None = None) -> dict[str, Any]:
    """Return form defaults merged with the latest submitted values."""
    defaults = dict(DEFAULT_OPTIONS)
    if user_input is not None:
        defaults.update(user_input)
    return defaults


def _is_valve_state(state: Any) -> bool:
    """Return whether a VTherm state exposes a valve command space."""
    attributes = getattr(state, "attributes", {}) or {}
    configuration = attributes.get("configuration") or {}
    if _is_valve_config(configuration):
        return True
    return (
        attributes.get("vtherm_over_valve") is not None
        or attributes.get("vtherm_over_climate_valve", {}).get("have_valve_regulation")
        is True
    )


def _is_valve_config(config: dict[str, Any]) -> bool:
    """Return whether a VTherm config entry targets valve command space."""
    thermostat_type = config.get(CONF_THERMOSTAT_TYPE_KEY) or config.get("type")
    return (
        thermostat_type == THERMOSTAT_TYPE_VALVE
        or (
            thermostat_type == THERMOSTAT_TYPE_CLIMATE
            and config.get(CONF_AUTO_REGULATION_MODE_KEY) == AUTO_REGULATION_VALVE
        )
        or config.get("have_valve_regulation") is True
    )


def _is_valve_entity(hass: Any, entity_id: str, target_unique_id: str) -> bool:
    """Return whether a registered VTherm entity targets valve command space."""
    registry = er.async_get(hass)
    reg_entry = registry.async_get(entity_id)
    if reg_entry is not None and reg_entry.config_entry_id is not None:
        config_entry = hass.config_entries.async_get_entry(reg_entry.config_entry_id)
        if config_entry is not None and _is_valve_config(config_entry.data):
            return True

    state = hass.states.get(entity_id)
    if state is not None:
        return _is_valve_state(state)

    for entry in registry.entities.values():
        if entry.domain != CLIMATE_DOMAIN or entry.unique_id != target_unique_id:
            continue
        fallback_state = hass.states.get(entry.entity_id)
        return fallback_state is not None and _is_valve_state(fallback_state)
    return False


def _validate_valve_curve_config(config: dict[str, Any]) -> dict[str, str]:
    """Validate cross-field valve curve constraints."""
    try:
        min_valve = float(config[CONF_SMART_PI_MIN_VALVE])
        knee_valve = float(config[CONF_SMART_PI_KNEE_VALVE])
        max_valve = float(config[CONF_SMART_PI_MAX_VALVE])
    except (KeyError, TypeError, ValueError):
        return {"base": ERROR_INVALID_VALVE_CURVE}

    # Errors are attached to the field the user has to change.
    errors: dict[str, str] = {}
    if not 0.0 <= min_valve < knee_valve:
        errors[CONF_SMART_PI_MIN_VALVE] = ERROR_VALVE_MIN_NOT_BELOW_KNEE
    if not knee_valve < max_valve <= 100.0:
        errors[CONF_SMART_PI_KNEE_VALVE] = ERROR_VALVE_KNEE_NOT_BELOW_MAX
    return errors


class SmartPIConfigFlow(ConfigFlow, domain=DOMAIN):
    """Manage SmartPI plugin config entries."""

    VERSION = 1
    _pending_thermostat_data: dict[str, Any] | None = None
    _pending_thermostat_entity_id: str | None = None
    _pending_thermostat_is_valve: bool = False
    _pending_thermostat_title: str | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        """Create the default plugin settings entry when missing, else select a thermostat."""
        if self.hass.config_entries.async_entry_for_domain_unique_id(DOMAIN, DOMAIN) is None:
            await self.async_set_unique_id(DOMAIN)
            self._abort_if_unique_id_configured()
            return self.async_create_entry(
                title="SmartPI defaults",
                data=dict(DEFAULT_OPTIONS),
            )

        return await self.async_step_thermostat(user_input)

    async def async_step_thermostat(self, user_input: dict[str, Any] | None = None):
        """Select the target thermostat."""
        if user_input is not None:
            entity_id = user_input.get(CONF_TARGET_VTHERM)
            registry = er.async_get(self.hass)
            reg_entry = registry.async_get(entity_id)
            if reg_entry is None or reg_entry.unique_id is None:
                return self.async_show_form(
                    step_id="thermostat",
                    data_schema=build_user_target_schema(),
                    errors={CONF_TARGET_VTHERM: "invalid_entity"},
                )

            target_unique_id = reg_entry.unique_id
            await self.async_set_unique_id(f"{DOMAIN}-{target_unique_id}")
            self._abort_if_unique_id_configured()

            self._pending_thermostat_data = {CONF_TARGET_VTHERM: target_unique_id}
            self._pending_thermostat_entity_id = entity_id
            self._pending_thermostat_is_valve = _is_valve_entity(
                self.hass,
                entity_id,
                target_unique_id,
            )
            state = self.hass.states.get(entity_id)
            self._pending_thermostat_title = state.name if state is not None else entity_id
            return await self.async_step_thermostat_settings()

        return self.async_show_form(
            step_id="thermostat",
            data_schema=build_user_target_schema(),
        )

    async def async_step_thermostat_settings(
        self, user_input: dict[str, Any] | None = None
    ):
        """Handle the per-thermostat main settings entry."""
        data = dict(self._pending_thermostat_data or {})

        if user_input is not None:
            data.update(user_input)
            self._pending_thermostat_data = data
            if (
                self._pending_thermostat_is_valve
                and user_input.get(CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION)
            ):
                return self.async_show_form(
                    step_id="thermostat_valve_curve",
                    data_schema=build_valve_curve_schema(_schema_defaults(user_input)),
                )

            return self._thermostat_water_curve_or_create(data)

        return self.async_show_form(
            step_id="thermostat_settings",
            data_schema=build_user_settings_schema(
                _schema_defaults(data),
                self._pending_thermostat_is_valve,
            ),
        )

    async def async_step_thermostat_valve_curve(
        self, user_input: dict[str, Any] | None = None
    ):
        """Handle the per-thermostat valve curve entry."""
        data = dict(self._pending_thermostat_data or {})

        if user_input is not None:
            data.update(user_input)
            errors = _validate_valve_curve_config(_schema_defaults(data))
            if errors:
                return self.async_show_form(
                    step_id="thermostat_valve_curve",
                    data_schema=build_valve_curve_schema(_schema_defaults(data)),
                    errors=errors,
                )
            self._pending_thermostat_data = data
            return self._thermostat_water_curve_or_create(data)

        return self.async_show_form(
            step_id="thermostat_valve_curve",
            data_schema=build_valve_curve_schema(_schema_defaults(data)),
        )

    async def async_step_thermostat_water_curve(
        self, user_input: dict[str, Any] | None = None
    ):
        """Handle the per-thermostat hot-water heating curve entry."""
        data = dict(self._pending_thermostat_data or {})

        if user_input is not None:
            return self._create_thermostat_entry(_water_curve_data(data, user_input))

        return self.async_show_form(
            step_id="thermostat_water_curve",
            data_schema=build_water_curve_schema(data),
        )

    def _thermostat_water_curve_or_create(self, data: dict[str, Any]):
        """Show the hot-water heating curve step when the option is checked, else create the entry."""
        if data.get(CONF_SMART_PI_WATER_CURVE):
            return self.async_show_form(
                step_id="thermostat_water_curve",
                data_schema=build_water_curve_schema(data),
            )
        return self._create_thermostat_entry(data)

    def _create_thermostat_entry(self, data: dict[str, Any]):
        """Create the per-thermostat entry."""
        return self.async_create_entry(
            title=(
                self._pending_thermostat_title
                or self._pending_thermostat_entity_id
            ),
            data=data,
        )

    @staticmethod
    def async_get_options_flow(config_entry):
        """Return the options flow handler."""
        return SmartPIOptionsFlow(config_entry)


class SmartPIOptionsFlow(OptionsFlow):
    """Edit SmartPI plugin defaults."""

    def __init__(self, config_entry) -> None:
        """Store the config entry being edited."""
        self._config_entry = config_entry
        self._pending_options_data: dict[str, Any] | None = None

    def _is_valve_target_entry(self) -> bool:
        """Return whether the edited entry targets a valve thermostat."""
        target_unique_id = self._config_entry.data.get(CONF_TARGET_VTHERM)
        if target_unique_id is None:
            return False

        registry = er.async_get(self.hass)
        for entry in registry.entities.values():
            if entry.domain != CLIMATE_DOMAIN or entry.unique_id != target_unique_id:
                continue
            return _is_valve_entity(
                self.hass,
                entry.entity_id,
                target_unique_id,
            )
        return False

    async def async_step_init(self, user_input: dict[str, Any] | None = None):
        """Handle the options flow."""
        defaults = dict(DEFAULT_OPTIONS)
        defaults.update(self._config_entry.options or self._config_entry.data)
        is_valve_target = self._is_valve_target_entry()
        is_thermostat_entry = self._config_entry.data.get(CONF_TARGET_VTHERM) is not None

        if user_input is not None:
            data = dict(defaults)
            data.update(user_input)
            if is_thermostat_entry:
                # A cleared entity field is absent from the input: store it as unset.
                for key in LEARNING_BLOCK_ENTITY_KEYS:
                    data[key] = user_input.get(key)
            self._pending_options_data = data
            if (
                is_valve_target
                and user_input.get(CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION)
            ):
                return self.async_show_form(
                    step_id="valve_curve",
                    data_schema=build_valve_curve_schema(data),
                )
            return self._water_curve_or_create(data)

        return self.async_show_form(
            step_id="init",
            data_schema=build_main_options_schema(
                defaults,
                include_valve_linearization=is_valve_target,
                include_learning_block_entities=is_thermostat_entry,
            ),
        )

    async def async_step_valve_curve(self, user_input: dict[str, Any] | None = None):
        """Handle the options valve curve flow."""
        defaults = dict(DEFAULT_OPTIONS)
        defaults.update(self._config_entry.options or self._config_entry.data)
        data = dict(self._pending_options_data or defaults)

        if user_input is not None:
            data.update(user_input)
            errors = _validate_valve_curve_config(_schema_defaults(data))
            if errors:
                return self.async_show_form(
                    step_id="valve_curve",
                    data_schema=build_valve_curve_schema(_schema_defaults(data)),
                    errors=errors,
                )
            self._pending_options_data = data
            return self._water_curve_or_create(data)

        return self.async_show_form(
            step_id="valve_curve",
            data_schema=build_valve_curve_schema(_schema_defaults(data)),
        )

    async def async_step_water_curve(self, user_input: dict[str, Any] | None = None):
        """Handle the options hot-water heating curve flow."""
        defaults = dict(DEFAULT_OPTIONS)
        defaults.update(self._config_entry.options or self._config_entry.data)
        data = dict(self._pending_options_data or defaults)

        if user_input is not None:
            return self.async_create_entry(title="", data=_water_curve_data(data, user_input))

        return self.async_show_form(
            step_id="water_curve",
            data_schema=build_water_curve_schema(data),
        )

    def _water_curve_or_create(self, data: dict[str, Any]):
        """Show the hot-water heating curve step when the option is checked, else save the options."""
        if data.get(CONF_SMART_PI_WATER_CURVE):
            return self.async_show_form(
                step_id="water_curve",
                data_schema=build_water_curve_schema(data),
            )
        return self.async_create_entry(title="", data=data)
