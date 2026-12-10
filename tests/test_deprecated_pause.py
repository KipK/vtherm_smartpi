"""Tests for the notification of the deprecated learning pause action."""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock

import pytest
from homeassistant.components import persistent_notification

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.const import DOMAIN
from custom_components.vtherm_smartpi.handler import SmartPIHandler
from custom_components.vtherm_smartpi.smartpi import deprecated_pause

_TRANSLATIONS_DIR = Path(__file__).resolve().parent.parent / "custom_components" / DOMAIN / "translations"
_LANGUAGES = ("en", "fr", "de")


@pytest.fixture
def messages(monkeypatch):
    """Serve the maintained notification texts through the HA translation loader."""
    texts = {
        language: json.loads((_TRANSLATIONS_DIR / f"{language}.json").read_text(encoding="utf-8"))[
            "issues"
        ][deprecated_pause.TRANSLATION_KEY]
        for language in _LANGUAGES
    }

    async def _load(hass, language, category, integrations):
        assert category == "issues"
        assert integrations == {DOMAIN}
        return {
            f"component.{DOMAIN}.issues.{deprecated_pause.TRANSLATION_KEY}.{key}": value
            for key, value in texts[language].items()
        }

    monkeypatch.setattr(deprecated_pause.translation, "async_get_translations", AsyncMock(side_effect=_load))
    return texts


@pytest.mark.parametrize("language", _LANGUAGES)
async def test_notification_names_the_thermostat_in_the_configured_language(hass, messages, language) -> None:
    """The notice uses the translated text and names the thermostat."""
    hass.config.language = language

    await deprecated_pause.async_notify_deprecated_pause(hass, "climate.room", "Room")

    notification = hass.data[persistent_notification.DOMAIN][deprecated_pause.notification_id("climate.room")]
    assert notification["title"] == messages[language]["title"]
    assert notification["message"] == messages[language]["description"].format(name="Room")
    assert "vtherm_smartpi.set_smartpi_learning" in notification["message"]


async def test_a_new_pause_replaces_the_notice_of_the_same_thermostat(hass, messages) -> None:
    """Repeated calls keep one notice per thermostat."""
    await deprecated_pause.async_notify_deprecated_pause(hass, "climate.a", "A")
    await deprecated_pause.async_notify_deprecated_pause(hass, "climate.a", "A")
    await deprecated_pause.async_notify_deprecated_pause(hass, "climate.b", "B")

    assert sorted(hass.data[persistent_notification.DOMAIN]) == sorted(
        [deprecated_pause.notification_id("climate.a"), deprecated_pause.notification_id("climate.b")]
    )


async def test_text_falls_back_to_english_when_no_translation_loads(hass, monkeypatch) -> None:
    """A missing translation keeps a readable notice."""
    monkeypatch.setattr(deprecated_pause.translation, "async_get_translations", AsyncMock(return_value={}))

    await deprecated_pause.async_notify_deprecated_pause(hass, "climate.room", "Room")

    notification = hass.data[persistent_notification.DOMAIN][deprecated_pause.notification_id("climate.room")]
    assert notification["message"].startswith("The SmartPI learning of Room was paused")


@pytest.mark.parametrize(("learning_enabled", "notified"), [(False, True), (True, False)])
async def test_only_a_pause_publishes_the_notice(monkeypatch, learning_enabled, notified) -> None:
    """The pause call notifies; the resume call stays silent."""
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.handler.er.async_get",
        lambda hass: MagicMock(async_get_entity_id=MagicMock(return_value=None)),
    )
    monkeypatch.setattr("custom_components.vtherm_smartpi.handler.async_dispatcher_send", MagicMock())
    notify = AsyncMock()
    monkeypatch.setattr("custom_components.vtherm_smartpi.handler.async_notify_deprecated_pause", notify)
    thermostat = MagicMock()
    thermostat.hass = MagicMock()
    thermostat.entity_id = "climate.room"
    thermostat.name = "Room"
    thermostat.unique_id = "vt-room"
    thermostat._attr_extra_state_attributes = {"specific_states": {}}
    thermostat.prop_algorithm = SmartPI(
        hass=thermostat.hass,
        cycle_min=10,
        minimal_activation_delay=0,
        minimal_deactivation_delay=0,
        name="Room",
    )
    handler = SmartPIHandler(thermostat)
    handler._async_save = AsyncMock()

    await handler.service_set_smartpi_learning(learning_enabled)

    if notified:
        notify.assert_awaited_once_with(thermostat.hass, "climate.room", "Room")
    else:
        notify.assert_not_awaited()
