"""Sensor platform for vtherm_smartpi."""

import logging

from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN, SensorEntity
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device import async_entity_id_to_device
from homeassistant.helpers.event import (
    async_track_entity_registry_updated_event,
    async_track_state_change_event,
)
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.components.climate import DOMAIN as CLIMATE_DOMAIN

from .const import (
    CONF_PROP_FUNCTION,
    CONF_SMART_PI_DEBUG,
    CONF_TARGET_VTHERM,
    DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX,
    DOMAIN,
    PROP_FUNCTION_SMART_PI,
    SIGNAL_SMARTPI_TARGET_UPDATED,
    diag_update_signal,
)
from .algo import SmartPI
from .smartpi.diagnostic_history import build_diagnostic_attributes
from .smartpi.device_link import cleanup_config_entry_devices, target_uses_smartpi
from .smartpi.const import SmartPIPhase
from .smartpi.learning_start import LEARNING_PULSES_STATE, learning_by_pulses

_LOGGER = logging.getLogger(__name__)
VT_DOMAIN = "versatile_thermostat"
# hass.data[DOMAIN] key: the diagnostic sensors in Home Assistant, by thermostat unique id.
_DATA_DIAGNOSTIC_SENSORS = "diagnostic_sensors"


def _live_diagnostic_sensors(hass: HomeAssistant) -> dict[str, "SmartPIDiagnosticSensor"]:
    """Return the diagnostic sensors in Home Assistant, by thermostat unique id."""
    return hass.data.setdefault(DOMAIN, {}).setdefault(_DATA_DIAGNOSTIC_SENSORS, {})


async def _async_release_diagnostic_sensor(
    hass: HomeAssistant,
    entry: ConfigEntry,
    target_unique_id: str,
) -> None:
    """Remove from Home Assistant the diagnostic sensor of the target that another entry created.

    A dedicated entry added while Home Assistant runs takes over a thermostat whose sensor the defaults entry
    created: that sensor leaves Home Assistant (its registry entry stays) so that the dedicated entry can add its
    own with the same unique id.
    """
    sensor = _live_diagnostic_sensors(hass).get(target_unique_id)
    owner = getattr(getattr(sensor, "platform", None), "config_entry", None)
    if sensor is None or owner is None or owner.entry_id == entry.entry_id:
        return
    await sensor.async_remove()


def _get_dedicated_target_unique_ids(hass: HomeAssistant) -> set[str]:
    """Return thermostat unique ids that already have a dedicated plugin entry."""
    return {
        plugin_entry.data[CONF_TARGET_VTHERM]
        for plugin_entry in hass.config_entries.async_entries(DOMAIN)
        if plugin_entry.data.get(CONF_TARGET_VTHERM)
    }


def _get_climate_entity_id(
    hass: HomeAssistant,
    target_unique_id: str,
) -> str | None:
    """Resolve the VT climate entity id for a thermostat unique id."""
    registry = er.async_get(hass)
    return registry.async_get_entity_id(
        CLIMATE_DOMAIN,
        VT_DOMAIN,
        target_unique_id,
    )


def _get_diagnostic_entity_id(
    hass: HomeAssistant,
    target_unique_id: str,
) -> str | None:
    """Return the diagnostic entity id for a thermostat target."""
    registry = er.async_get(hass)
    diagnostic_unique_id = f"{DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX}_{target_unique_id}"
    return registry.async_get_entity_id(SENSOR_DOMAIN, DOMAIN, diagnostic_unique_id)


def _is_smartpi_target(hass: HomeAssistant, target_unique_id: str) -> bool:
    """Return whether the thermostat target currently uses SmartPI."""
    return target_uses_smartpi(hass, target_unique_id)


def _remove_stale_diagnostic_entity(hass: HomeAssistant, target_unique_id: str) -> None:
    """Remove the diagnostic entity when its target no longer uses SmartPI."""
    entity_id = _get_diagnostic_entity_id(hass, target_unique_id)
    if entity_id is None:
        return
    er.async_get(hass).async_remove(entity_id)


def _is_tracked_diagnostic_present(
    hass: HomeAssistant,
    target_unique_id: str,
) -> bool:
    """Return whether a tracked diagnostic entity is still registered."""
    return _get_diagnostic_entity_id(hass, target_unique_id) is not None


def is_debug_recording(entry: ConfigEntry) -> bool:
    """Return whether the diagnostic sensors created by the entry record the live payload."""
    return bool(entry.options.get(CONF_SMART_PI_DEBUG, entry.data.get(CONF_SMART_PI_DEBUG, False)))


def _is_global_entry(entry: ConfigEntry) -> bool:
    """Return whether the SmartPI entry carries global defaults."""
    return entry.unique_id == DOMAIN or entry.data.get(CONF_TARGET_VTHERM) is None


def _get_default_target_unique_ids(hass: HomeAssistant) -> list[str]:
    """Return SmartPI thermostat unique ids that inherit the global entry."""
    dedicated_target_unique_ids = _get_dedicated_target_unique_ids(hass)
    registry = er.async_get(hass)
    target_unique_ids: list[str] = []

    for reg_entry in registry.entities.values():
        if reg_entry.domain != CLIMATE_DOMAIN:
            continue
        if reg_entry.platform != VT_DOMAIN:
            continue
        if reg_entry.unique_id in dedicated_target_unique_ids:
            continue
        if reg_entry.config_entry_id is None:
            continue

        vt_entry = hass.config_entries.async_get_entry(reg_entry.config_entry_id)
        if vt_entry is None or vt_entry.domain != VT_DOMAIN:
            continue
        if vt_entry.data.get(CONF_PROP_FUNCTION) != PROP_FUNCTION_SMART_PI:
            continue

        target_unique_ids.append(reg_entry.unique_id)

    return target_unique_ids


_DIAGNOSTIC_STATE_BY_PHASE = {
    SmartPIPhase.HYSTERESIS: "bootstrap_hysteresis",
    SmartPIPhase.CALIBRATION: "calibration",
    SmartPIPhase.STABLE: "stable",
}


def _get_diagnostic_state(algo: SmartPI) -> str:
    """Return the top-level diagnostic state for the SmartPI sensor."""
    if learning_by_pulses(algo):
        return LEARNING_PULSES_STATE
    return _DIAGNOSTIC_STATE_BY_PHASE[algo.phase]


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry, async_add_entities) -> None:
    """Set up the SmartPI sensor platform."""
    tracked_unique_ids: set[str] = set()

    @callback
    def _async_add_targets(target_unique_ids: list[str]) -> None:
        """Add diagnostics for resolved thermostat targets."""
        new_entities: list[SmartPIDiagnosticSensor] = []
        for target_unique_id in target_unique_ids:
            if not _is_smartpi_target(hass, target_unique_id):
                _remove_stale_diagnostic_entity(hass, target_unique_id)
                tracked_unique_ids.discard(target_unique_id)
                continue
            if target_unique_id in tracked_unique_ids and _is_tracked_diagnostic_present(
                hass,
                target_unique_id,
            ):
                continue
            tracked_unique_ids.discard(target_unique_id)
            climate_entity_id = _get_climate_entity_id(hass, target_unique_id)
            if not climate_entity_id:
                continue
            tracked_unique_ids.add(target_unique_id)
            sensor_class = (
                SmartPIRecordedDiagnosticSensor
                if is_debug_recording(entry)
                else SmartPIDiagnosticSensor
            )
            new_entities.append(
                sensor_class(hass, climate_entity_id, target_unique_id)
            )

        if new_entities:
            async_add_entities(new_entities)

    if _is_global_entry(entry):
        target_unique_ids = _get_default_target_unique_ids(hass)

        @callback
        def _async_add_default_target(target_unique_id: str | None = None) -> None:
            """Add diagnostics for a default-bound thermostat when it becomes SmartPI."""
            default_target_unique_ids = _get_default_target_unique_ids(hass)
            candidates = (
                [target_unique_id]
                if target_unique_id is not None
                else default_target_unique_ids
            )
            pending_unique_ids: list[str] = []
            for candidate_unique_id in candidates:
                if (
                    candidate_unique_id in tracked_unique_ids
                    and _is_tracked_diagnostic_present(hass, candidate_unique_id)
                ):
                    continue
                if candidate_unique_id not in default_target_unique_ids:
                    continue
                pending_unique_ids.append(candidate_unique_id)

            _async_add_targets(pending_unique_ids)

        entry.async_on_unload(
            async_dispatcher_connect(
                hass, SIGNAL_SMARTPI_TARGET_UPDATED, _async_add_default_target
            )
        )
    else:
        target_unique_id = entry.data.get(CONF_TARGET_VTHERM)
        target_unique_ids = [target_unique_id] if target_unique_id else []
        if target_unique_id:
            await _async_release_diagnostic_sensor(hass, entry, target_unique_id)

        @callback
        def _async_add_dedicated_target(updated_unique_id: str | None = None) -> None:
            """Add diagnostics for the dedicated thermostat when it becomes SmartPI."""
            if target_unique_id and updated_unique_id == target_unique_id:
                _async_add_targets([target_unique_id])

        entry.async_on_unload(
            async_dispatcher_connect(
                hass, SIGNAL_SMARTPI_TARGET_UPDATED, _async_add_dedicated_target
            )
        )

    cleanup_config_entry_devices(hass, entry.entry_id, target_unique_ids)
    _async_add_targets(target_unique_ids)


class SmartPIDiagnosticSensor(SensorEntity):
    """Diagnostic sensor for SmartPI."""

    _attr_has_entity_name = True
    _attr_should_poll = False
    _attr_entity_category = EntityCategory.DIAGNOSTIC
    _unrecorded_attributes = frozenset({"live"})
    _attr_icon = "mdi:chart-timeline"

    def __init__(
        self,
        hass: HomeAssistant,
        climate_entity_id: str,
        unique_id_base: str,
    ):
        """Initialize the sensor."""
        self.hass = hass
        self._climate_entity_id = climate_entity_id
        self._unique_id_base = unique_id_base
        self._attr_unique_id = f"{DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX}_{unique_id_base}"
        self._attr_name = "SmartPI Diagnostics"
        self._attr_native_value = "unknown"
        self._attr_extra_state_attributes = {}
        self._unsub = None
        self._unsub_climate_registry = None
        self._unsub_diag = None

        self.device_entry = async_entity_id_to_device(hass, climate_entity_id)

    async def async_added_to_hass(self):
        """Run when entity about to be added to hass."""
        self._track_climate()
        self._unsub_diag = async_dispatcher_connect(
            self.hass, diag_update_signal(self._unique_id_base), self._async_force_update
        )
        _live_diagnostic_sensors(self.hass)[self._unique_id_base] = self
        self._update_from_climate()

    async def async_will_remove_from_hass(self):
        """Clean up on removal."""
        sensors = _live_diagnostic_sensors(self.hass)
        if sensors.get(self._unique_id_base) is self:
            del sensors[self._unique_id_base]
        self._untrack_climate()
        if self._unsub_diag:
            self._unsub_diag()
            self._unsub_diag = None

    @callback
    def async_entity_id_changed(self, old_entity_id: str) -> None:
        """Let Home Assistant change the entity_id in place.

        Nothing of the sensor is keyed on its own entity_id: its signals and the
        live sensor registry use the thermostat unique id.
        """
        super().async_entity_id_changed(old_entity_id)

    @callback
    def _track_climate(self) -> None:
        """Listen to the state and the registry entry of the thermostat climate."""
        self._unsub = async_track_state_change_event(
            self.hass, [self._climate_entity_id], self._async_climate_changed
        )
        # Renaming the climate entity does not re-add this sensor: follow the
        # registry so the listeners and the state reads move to the new entity_id.
        self._unsub_climate_registry = async_track_entity_registry_updated_event(
            self.hass, [self._climate_entity_id], self._async_climate_registry_updated
        )

    @callback
    def _untrack_climate(self) -> None:
        """Release the thermostat climate listeners."""
        if self._unsub:
            self._unsub()
            self._unsub = None
        if self._unsub_climate_registry:
            self._unsub_climate_registry()
            self._unsub_climate_registry = None

    @callback
    def _async_climate_registry_updated(self, event) -> None:
        """Follow an entity_id change of the thermostat climate."""
        data = event.data
        if data["action"] != "update" or "old_entity_id" not in data:
            return
        new_entity_id = data["entity_id"]
        if new_entity_id == self._climate_entity_id:
            return
        self._untrack_climate()
        self._climate_entity_id = new_entity_id
        self._track_climate()
        # The climate state may not be written under its new entity_id yet:
        # its first state change under that id refreshes the sensor then.
        if self._update_from_climate():
            self.async_write_ha_state()

    @callback
    def _async_climate_changed(self, event):
        """Handle climate state change."""
        if self._update_from_climate():
            self.async_write_ha_state()

    @callback
    def _async_force_update(self):
        """Handle forced diagnostic update from SmartPI handler."""
        if self._update_from_climate():
            self.async_write_ha_state()

    @callback
    def _update_from_climate(self) -> bool:
        """Refresh attributes and report whether the HA state changed."""
        state = self.hass.states.get(self._climate_entity_id)
        if not state:
            return False

        # We can grab the actual algorithm instance from the climate object directly
        # since it's instantiated there.
        component = self.hass.data.get(CLIMATE_DOMAIN)
        if not component:
            return False

        vtherm_entity = next(
            (
                entity
                for entity in component.entities
                if entity.entity_id == self._climate_entity_id
            ),
            None,
        )

        if not vtherm_entity:
            return False

        algo = getattr(vtherm_entity, "prop_algorithm", None)
        if not algo or not isinstance(algo, SmartPI):
            if not _is_smartpi_target(self.hass, self._unique_id_base):
                _remove_stale_diagnostic_entity(self.hass, self._unique_id_base)
                return False
            native_value = "inactive"
            attributes = {}
        else:
            native_value = _get_diagnostic_state(algo)
            live = algo.get_published_diagnostics()
            attributes = build_diagnostic_attributes(live)

        changed = (
            self._attr_native_value != native_value
            or self._attr_extra_state_attributes != attributes
        )
        self._attr_native_value = native_value
        self._attr_extra_state_attributes = attributes
        return changed


class SmartPIRecordedDiagnosticSensor(SmartPIDiagnosticSensor):
    """Diagnostic sensor whose live payload is retained by the recorder."""

    _unrecorded_attributes = frozenset()
