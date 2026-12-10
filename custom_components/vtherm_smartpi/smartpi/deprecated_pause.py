"""Notify the user when the deprecated learning pause action is used."""

from homeassistant.components import persistent_notification
from homeassistant.core import HomeAssistant
from homeassistant.helpers import translation

from ..const import DOMAIN

TRANSLATION_KEY = "deprecated_learning_pause"

_TITLE = "SmartPI: deprecated learning pause"
_MESSAGE = (
    "The SmartPI learning of {name} was paused with the action "
    "vtherm_smartpi.set_smartpi_learning. This action is deprecated and will be "
    "removed in a future version.\n\n"
    "To suspend the learning, set a disturbance entity in the SmartPI settings and "
    "turn it on instead, for example from the automation that calls this action."
)


def notification_id(entity_id: str) -> str:
    """Return the notification id of one thermostat: a new call replaces the previous notice."""
    return f"{DOMAIN}_{TRANSLATION_KEY}_{entity_id}"


async def async_notify_deprecated_pause(hass: HomeAssistant, entity_id: str, name: str) -> None:
    """Publish a persistent notification saying the learning pause action is deprecated."""
    translations = await translation.async_get_translations(
        hass, hass.config.language, "issues", {DOMAIN}
    )
    prefix = f"component.{DOMAIN}.issues.{TRANSLATION_KEY}"
    message = translations.get(f"{prefix}.description", _MESSAGE).format(name=name)
    persistent_notification.async_create(
        hass,
        message,
        title=translations.get(f"{prefix}.title", _TITLE),
        notification_id=notification_id(entity_id),
    )
