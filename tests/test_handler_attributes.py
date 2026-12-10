"""Tests for SmartPI thermostat attributes."""

import logging
from unittest.mock import AsyncMock, MagicMock

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.const import (
    DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX,
    DOMAIN,
)
from custom_components.vtherm_smartpi.handler import SmartPIHandler


def test_update_attributes_publishes_diagnostic_entity_id(monkeypatch):
    """Expose the SmartPI diagnostic sensor entity id in specific_states."""
    registry = MagicMock()
    registry.async_get_entity_id.return_value = "sensor.smartpi_diagnostics"
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.handler.er.async_get",
        lambda hass: registry,
    )

    thermostat = MagicMock()
    thermostat.hass = MagicMock()
    thermostat.unique_id = "vt-test"
    thermostat.prop_algorithm = object()
    thermostat._attr_extra_state_attributes = {"specific_states": {}}

    handler = SmartPIHandler(thermostat)

    handler.update_attributes()

    assert thermostat._attr_extra_state_attributes["specific_states"][
        "regulation_diagnostics"
    ] == "sensor.smartpi_diagnostics"
    assert thermostat._attr_extra_state_attributes["specific_states"][
        "smartpi_learning_enabled"
    ] is True
    registry.async_get_entity_id.assert_called_once_with(
        "sensor",
        DOMAIN,
        f"{DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX}_vt-test",
    )


async def test_set_learning_service_publishes_and_persists(monkeypatch, caplog):
    """The deprecated handler service warns, then publishes and saves the learning flag immediately."""
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.handler.er.async_get",
        lambda hass: MagicMock(async_get_entity_id=MagicMock(return_value=None)),
    )
    dispatcher_send = MagicMock()
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.handler.async_dispatcher_send",
        dispatcher_send,
    )
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.handler.async_notify_deprecated_pause",
        AsyncMock(),
    )

    thermostat = MagicMock()
    thermostat.hass = MagicMock()
    thermostat.entity_id = "climate.test"
    thermostat.unique_id = "vt-test"
    thermostat._attr_extra_state_attributes = {"specific_states": {}}
    thermostat.prop_algorithm = SmartPI(
        hass=thermostat.hass,
        cycle_min=10,
        minimal_activation_delay=0,
        minimal_deactivation_delay=0,
        name="Handler learning test",
    )
    handler = SmartPIHandler(thermostat)
    handler._async_save = AsyncMock()

    with caplog.at_level(logging.WARNING, logger="custom_components.vtherm_smartpi.handler"):
        await handler.service_set_smartpi_learning(False)

    assert "set_smartpi_learning service is deprecated" in caplog.text
    assert thermostat.prop_algorithm.learning_enabled is False
    assert thermostat._attr_extra_state_attributes["specific_states"][
        "smartpi_learning_enabled"
    ] is False
    thermostat.async_write_ha_state.assert_called_once_with()
    handler._async_save.assert_awaited_once_with()
    dispatcher_send.assert_called_once_with(
        thermostat.hass,
        "smartpi_diag_update_vt-test",
    )
    thermostat.hass.bus.async_fire.assert_called_once_with(
        "vtherm_smartpi_event",
        {
            "entity_id": "climate.test",
            "type": "learning_enabled_changed",
            "learning_enabled": False,
        },
    )


def _thermostat() -> MagicMock:
    """Build a thermostat whose entity id differs from its name."""
    thermostat = MagicMock()
    thermostat.hass = MagicMock()
    thermostat.entity_id = "climate.living_room"
    thermostat.name = "Living room"
    return thermostat


async def test_force_calibration_service_requests_a_calibration_and_fires_the_smartpi_event():
    """The calibration service requests a calibration and fires one SmartPI event with the climate entity id."""
    thermostat = _thermostat()
    thermostat.prop_algorithm = SmartPI(
        hass=thermostat.hass,
        cycle_min=10,
        minimal_activation_delay=0,
        minimal_deactivation_delay=0,
        name="Living room",
    )
    handler = SmartPIHandler(thermostat)
    handler._async_save = AsyncMock()
    handler.control_heating = AsyncMock()
    handler.update_attributes = MagicMock()
    thermostat.prop_algorithm.force_calibration = MagicMock(return_value=True)

    await handler.service_force_smartpi_calibration()

    thermostat.prop_algorithm.force_calibration.assert_called_once_with()
    fired = [c.args for c in thermostat.hass.bus.async_fire.call_args_list]
    assert fired == [("vtherm_smartpi_event", {"entity_id": "climate.living_room", "type": "force_calibration"})]
    handler.control_heating.assert_awaited_once_with(force=True)
