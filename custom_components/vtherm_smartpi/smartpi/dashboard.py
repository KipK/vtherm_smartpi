"""Declaration of the SmartPI UI plugin of the Versatile Thermostat dashboard.

The dashboard (integration ``vtherm_dashboard``) is optional. When it is loaded, SmartPI serves its JavaScript module
from a static path and declares it in the UI plugin registry of ``vtherm_api``; otherwise nothing is served or declared
and nothing is logged. A dashboard installed later is picked up at the next start of Home Assistant.
"""
from __future__ import annotations

import hashlib
from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.core import HomeAssistant
from vtherm_api.log_collector import get_vtherm_logger
from vtherm_api.vtherm_api import VThermAPI

from ..const import DOMAIN

_LOGGER = get_vtherm_logger(__name__)

DASHBOARD_DOMAIN = "vtherm_dashboard"
UI_PLUGIN_ID = DOMAIN                       # the same identifier is registered by the JavaScript module
DASHBOARD_VERSION = ">=0.4.0,<1.0"          # dashboard versions whose plugin contract and widget grid the module uses
LOAD_AFTER = ["core"]                       # the widgets and the regulation page are placed relative to the core plugin
STATIC_URL = f"/{DOMAIN}_static"
WWW_DIR = Path(__file__).resolve().parent.parent / "www"
UI_BUNDLE_NAME = "vtherm-smartpi.js"

_DATA_STATIC_SERVED = "dashboard_static_served"
_DATA_BUNDLE_URL = "dashboard_bundle_url"


def dashboard_is_loaded(hass: HomeAssistant) -> bool:
    """Return whether the Versatile Thermostat dashboard is loaded."""
    return DASHBOARD_DOMAIN in hass.config.components


def _bundle_url() -> str | None:
    """Return the URL of the module, versioned by its content so a browser never keeps a stale copy."""
    try:
        digest = hashlib.sha256((WWW_DIR / UI_BUNDLE_NAME).read_bytes()).hexdigest()[:12]
    except OSError:
        return None
    return f"{STATIC_URL}/{UI_BUNDLE_NAME}?v={digest}"


def declare_ui_plugin(hass: HomeAssistant) -> None:
    """Declare the module in the registry of the current API object (idempotent).

    Versatile Thermostat rebuilds its API object, with empty registries, after its last entry is unloaded: the caller
    declares the module again at that point, as it does for the algorithm factory.
    """
    url = hass.data.get(DOMAIN, {}).get(_DATA_BUNDLE_URL)
    if url is None:
        return
    api = VThermAPI.get_vtherm_api(hass)
    if api is None:
        return
    try:
        api.register_ui_plugin(UI_PLUGIN_ID, url, DASHBOARD_VERSION, load_after=LOAD_AFTER)
    except ValueError as err:
        _LOGGER.warning("SmartPI dashboard module not declared: %s", err)


async def async_setup_dashboard(hass: HomeAssistant) -> None:
    """Serve and declare the module when the dashboard is loaded."""
    if not dashboard_is_loaded(hass):
        return
    data = hass.data.setdefault(DOMAIN, {})
    url = await hass.async_add_executor_job(_bundle_url)
    if url is None:
        _LOGGER.warning("SmartPI dashboard module missing: %s", WWW_DIR / UI_BUNDLE_NAME)
        return
    if not data.get(_DATA_STATIC_SERVED):
        try:
            await hass.http.async_register_static_paths(
                [StaticPathConfig(STATIC_URL, str(WWW_DIR), cache_headers=False)]
            )
        except RuntimeError:
            _LOGGER.debug("SmartPI static path %s already served", STATIC_URL)
        data[_DATA_STATIC_SERVED] = True
    data[_DATA_BUNDLE_URL] = url
    declare_ui_plugin(hass)
