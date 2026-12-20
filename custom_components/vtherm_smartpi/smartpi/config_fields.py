"""Settings of a SmartPI entry: one table of fields and one validation, shared by the config flow and the dashboard.

A field has a kind (``number``, ``boolean``, ``select``, ``entity``), its bounds and step, the section of the
settings it belongs to, and the entries that carry it: every entry, or only a thermostat entry (``dedicated``), and
for some only a thermostat over a valve. ``visible_when`` names the boolean field that turns it on.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Mapping

from homeassistant.helpers import selector

from ..const import (
    CONF_MINIMAL_ACTIVATION_DELAY,
    CONF_MINIMAL_DEACTIVATION_DELAY,
    CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
    CONF_SMART_PI_DEADBAND,
    CONF_SMART_PI_DEADBAND_INTEGRAL,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_DEBUG,
    CONF_SMART_PI_DISTURBANCE_ENTITY,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_FINE_VALVE_MODULATION,
    CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY,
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
    LEARNING_STARTS,
    WATER_EMITTERS,
)

KIND_NUMBER = "number"
KIND_BOOLEAN = "boolean"
KIND_SELECT = "select"
KIND_ENTITY = "entity"

SECTION_ESSENTIAL = "essential"
SECTION_LEARNING_BLOCK = "learning_block"
SECTION_VALVE = "valve"
SECTION_WATER = "water"
SECTION_ADVANCED = "advanced"

SCOPE_GLOBAL = "global"
SCOPE_DEDICATED = "dedicated"

ERROR_INVALID_TYPE = "invalid_type"
ERROR_OUT_OF_RANGE = "out_of_range"
ERROR_UNKNOWN_FIELD = "unknown_field"
ERROR_NOT_AVAILABLE = "not_available"
ERROR_REQUIRED = "required"
ERROR_INVALID_VALVE_CURVE = "invalid_valve_curve"
ERROR_VALVE_MIN_NOT_BELOW_KNEE = "valve_min_not_below_knee"
ERROR_VALVE_KNEE_NOT_BELOW_MAX = "valve_knee_not_below_max"

# Domains of the entities that block the learning (disturbance, heating unavailable)
LEARNING_BLOCK_ENTITY_DOMAINS = ("binary_sensor", "input_boolean")


@dataclass(frozen=True)
class SettingField:
    """One setting of a SmartPI entry."""

    key: str
    kind: str
    section: str
    min: float | None = None
    max: float | None = None
    step: float | None = None
    unit: str | None = None                 # "temperature" means the temperature unit of Home Assistant
    options: tuple[str, ...] = ()
    domains: tuple[str, ...] = ()
    device_class: str | None = None
    dedicated_only: bool = False
    valve_only: bool = False
    visible_when: str | None = None
    slider: bool = False

    def public(self) -> dict[str, Any]:
        """Return the description of the field for the dashboard."""
        described = {
            "key": self.key,
            "kind": self.kind,
            "section": self.section,
            "min": self.min,
            "max": self.max,
            "step": self.step,
            "unit": self.unit,
            "options": list(self.options),
            "domains": list(self.domains),
            "device_class": self.device_class,
            "visible_when": self.visible_when,
        }
        return {key: value for key, value in described.items() if value not in (None, [])}


def _temperature(key: str, section: str) -> SettingField:
    return SettingField(key, KIND_NUMBER, section, min=0.0, max=2.0, step=0.01, unit="temperature")


def _delay(key: str) -> SettingField:
    return SettingField(key, KIND_NUMBER, SECTION_ADVANCED, min=0, max=3600, step=1, unit="s")


def _opening(key: str) -> SettingField:
    return SettingField(
        key, KIND_NUMBER, SECTION_VALVE, min=0, max=100, step=1, unit="%",
        dedicated_only=True, valve_only=True, visible_when=CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    )


FIELDS: tuple[SettingField, ...] = (
    _temperature(CONF_SMART_PI_DEADBAND, SECTION_ESSENTIAL),
    SettingField(CONF_SMART_PI_LEARNING_START, KIND_SELECT, SECTION_ESSENTIAL, options=LEARNING_STARTS),
    SettingField(CONF_SMART_PI_DISTURBANCE_ENTITY, KIND_ENTITY, SECTION_LEARNING_BLOCK,
                 domains=LEARNING_BLOCK_ENTITY_DOMAINS, dedicated_only=True),
    SettingField(CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY, KIND_ENTITY, SECTION_LEARNING_BLOCK,
                 domains=LEARNING_BLOCK_ENTITY_DOMAINS, dedicated_only=True),
    SettingField(CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION, KIND_BOOLEAN, SECTION_VALVE,
                 dedicated_only=True, valve_only=True),
    SettingField(CONF_SMART_PI_FINE_VALVE_MODULATION, KIND_BOOLEAN, SECTION_VALVE,
                 dedicated_only=True, valve_only=True),
    _opening(CONF_SMART_PI_MIN_VALVE),
    _opening(CONF_SMART_PI_KNEE_VALVE),
    _opening(CONF_SMART_PI_MAX_VALVE),
    SettingField(CONF_SMART_PI_WATER_CURVE, KIND_BOOLEAN, SECTION_WATER, dedicated_only=True),
    SettingField(CONF_SMART_PI_WATER_EMITTER, KIND_SELECT, SECTION_WATER, options=WATER_EMITTERS,
                 dedicated_only=True, visible_when=CONF_SMART_PI_WATER_CURVE),
    SettingField(CONF_SMART_PI_WATER_USE_SENSOR, KIND_BOOLEAN, SECTION_WATER,
                 dedicated_only=True, visible_when=CONF_SMART_PI_WATER_CURVE),
    SettingField(CONF_SMART_PI_WATER_SENSOR, KIND_ENTITY, SECTION_WATER, domains=("sensor",),
                 device_class="temperature", dedicated_only=True, visible_when=CONF_SMART_PI_WATER_USE_SENSOR),
    _temperature(CONF_SMART_PI_HYSTERESIS_ON, SECTION_ADVANCED),
    _temperature(CONF_SMART_PI_HYSTERESIS_OFF, SECTION_ADVANCED),
    _delay(CONF_MINIMAL_ACTIVATION_DELAY),
    _delay(CONF_MINIMAL_DEACTIVATION_DELAY),
    SettingField(CONF_SMART_PI_DEADBAND_INTEGRAL, KIND_NUMBER, SECTION_ADVANCED, min=0, max=100, step=25,
                 unit="%", slider=True),
    SettingField(CONF_SMART_PI_DEADBAND_PROPORTIONAL, KIND_BOOLEAN, SECTION_ADVANCED),
    SettingField(CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE, KIND_BOOLEAN, SECTION_ADVANCED),
    SettingField(CONF_SMART_PI_ROOM_MODEL, KIND_BOOLEAN, SECTION_ADVANCED),
    SettingField(CONF_SMART_PI_DEBUG, KIND_BOOLEAN, SECTION_ADVANCED),
)

FIELDS_BY_KEY: dict[str, SettingField] = {f.key: f for f in FIELDS}


def number_selector(key: str) -> selector.NumberSelector:
    """Return the config flow selector of a number field, with the bounds of the table."""
    spec = FIELDS_BY_KEY[key]
    unit = None if spec.unit == "temperature" else spec.unit
    return selector.NumberSelector(
        selector.NumberSelectorConfig(
            min=spec.min,
            max=spec.max,
            step=spec.step,
            mode=selector.NumberSelectorMode.SLIDER if spec.slider else selector.NumberSelectorMode.BOX,
            **({"unit_of_measurement": unit} if unit else {}),
        )
    )


def fields_for(scope: str, is_valve: bool) -> tuple[SettingField, ...]:
    """Return the fields an entry of this scope carries."""
    return tuple(
        f for f in FIELDS
        if (scope == SCOPE_DEDICATED or not f.dedicated_only) and (is_valve or not f.valve_only)
    )


def validate_valve_curve(config: Mapping[str, Any]) -> dict[str, str]:
    """Validate the cross-field constraints of the valve curve."""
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


def _field_error(spec: SettingField, value: Any) -> str | None:
    """Return the error of one value, or None."""
    if spec.kind == KIND_BOOLEAN:
        return None if isinstance(value, bool) else ERROR_INVALID_TYPE
    if spec.kind == KIND_SELECT:
        if not isinstance(value, str):
            return ERROR_INVALID_TYPE
        return None if value in spec.options else ERROR_OUT_OF_RANGE
    if spec.kind == KIND_ENTITY:
        if value is None:
            return None
        if not isinstance(value, str) or "." not in value:
            return ERROR_INVALID_TYPE
        return None if value.split(".", 1)[0] in spec.domains else ERROR_OUT_OF_RANGE
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        return ERROR_INVALID_TYPE
    if (spec.min is not None and value < spec.min) or (spec.max is not None and value > spec.max):
        return ERROR_OUT_OF_RANGE
    if spec.step is not None and spec.step >= 1:
        base = spec.min or 0
        if abs((value - base) / spec.step - round((value - base) / spec.step)) > 1e-9:
            return ERROR_OUT_OF_RANGE
    return None


def validate_patch(
    patch: Mapping[str, Any], current: Mapping[str, Any], scope: str, is_valve: bool
) -> tuple[dict[str, Any], dict[str, str]]:
    """Validate a patch against the fields of the entry; return the merged values and the errors by field.

    The whole patch is checked before anything is written: one error refuses it all.
    """
    allowed = {f.key: f for f in fields_for(scope, is_valve)}
    errors: dict[str, str] = {}
    for key, value in patch.items():
        spec = allowed.get(key)
        if spec is None:
            errors[key] = ERROR_UNKNOWN_FIELD if key not in FIELDS_BY_KEY else ERROR_NOT_AVAILABLE
            continue
        error = _field_error(spec, value)
        if error is not None:
            errors[key] = error
    merged = dict(current)
    merged.update(patch)
    if not errors:
        if is_valve and scope == SCOPE_DEDICATED and merged.get(CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION):
            errors.update(validate_valve_curve(merged))
        if (
            scope == SCOPE_DEDICATED
            and merged.get(CONF_SMART_PI_WATER_CURVE)
            and merged.get(CONF_SMART_PI_WATER_USE_SENSOR)
            and not merged.get(CONF_SMART_PI_WATER_SENSOR)
        ):
            errors[CONF_SMART_PI_WATER_SENSOR] = ERROR_REQUIRED
    return merged, errors
