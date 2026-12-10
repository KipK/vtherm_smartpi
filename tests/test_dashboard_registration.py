"""Declaration of the SmartPI module in the UI plugin registry of the VTherm dashboard."""
from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from awesomeversion import AwesomeVersion
from homeassistant.config_entries import SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryChange, ConfigEntryState
from homeassistant.helpers.dispatcher import async_dispatcher_send
from vtherm_api.vtherm_api import VThermAPI

from custom_components.vtherm_smartpi import async_setup
from custom_components.vtherm_smartpi.smartpi import dashboard

URL = "/vtherm_smartpi_static/vtherm-smartpi.js?v=abc"


@pytest.fixture(autouse=True)
def compatible_vtherm(monkeypatch):
    """Keep the tests independent of the locally installed VT version."""
    monkeypatch.setattr(
        "custom_components.vtherm_smartpi.smartpi.compatibility.async_get_integration",
        AsyncMock(return_value=SimpleNamespace(version=AwesomeVersion("10.6.2"))),
    )


@pytest.fixture
def served(hass, monkeypatch):
    """A bundle on disk and an HTTP component that records the static paths."""
    monkeypatch.setattr(dashboard, "_bundle_url", lambda: URL)
    http = SimpleNamespace(async_register_static_paths=AsyncMock())
    hass.http = http
    return http


def _plugins(hass):
    return VThermAPI.get_vtherm_api(hass).get_ui_plugins()


async def test_without_dashboard_nothing_is_served_or_declared(hass, served) -> None:
    assert await async_setup(hass, {})
    served.async_register_static_paths.assert_not_awaited()
    assert _plugins(hass) == []


async def test_with_dashboard_the_module_is_served_and_declared(hass, served) -> None:
    hass.config.components.add(dashboard.DASHBOARD_DOMAIN)
    assert await async_setup(hass, {})

    served.async_register_static_paths.assert_awaited_once()
    (config,) = served.async_register_static_paths.await_args.args[0]
    assert config.url_path == dashboard.STATIC_URL
    assert config.path == str(dashboard.WWW_DIR)
    (plugin,) = _plugins(hass)
    assert plugin.id == "vtherm_smartpi"
    assert plugin.js_url == URL
    assert plugin.dashboard_version == dashboard.DASHBOARD_VERSION
    assert plugin.load_after == ("core",)


async def test_declaration_is_idempotent(hass, served) -> None:
    hass.config.components.add(dashboard.DASHBOARD_DOMAIN)
    assert await async_setup(hass, {})
    dashboard.declare_ui_plugin(hass)
    await dashboard.async_setup_dashboard(hass)
    assert len(_plugins(hass)) == 1
    served.async_register_static_paths.assert_awaited_once()


async def test_missing_bundle_declares_nothing(hass, served, monkeypatch) -> None:
    monkeypatch.setattr(dashboard, "_bundle_url", lambda: None)
    hass.config.components.add(dashboard.DASHBOARD_DOMAIN)
    assert await async_setup(hass, {})
    served.async_register_static_paths.assert_not_awaited()
    assert _plugins(hass) == []


async def test_declared_again_when_vt_rebuilds_its_api(hass, served) -> None:
    hass.config.components.add(dashboard.DASHBOARD_DOMAIN)
    assert await async_setup(hass, {})
    api_class = type(VThermAPI.get_vtherm_api(hass))

    # VT drops its API object after its last entry is unloaded, then builds a new one at the next setup.
    hass.data["versatile_thermostat"].pop("vtherm_api")
    assert api_class.get_vtherm_api(hass).get_ui_plugins() == []
    entry = SimpleNamespace(domain="versatile_thermostat", state=ConfigEntryState.SETUP_IN_PROGRESS)
    async_dispatcher_send(hass, SIGNAL_CONFIG_ENTRY_CHANGED, ConfigEntryChange.UPDATED, entry)
    await hass.async_block_till_done()

    assert [plugin.id for plugin in _plugins(hass)] == ["vtherm_smartpi"]


def test_bundle_url_is_versioned_by_content(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(dashboard, "WWW_DIR", tmp_path)
    assert dashboard._bundle_url() is None
    (tmp_path / dashboard.UI_BUNDLE_NAME).write_text("one")
    first = dashboard._bundle_url()
    (tmp_path / dashboard.UI_BUNDLE_NAME).write_text("two")
    second = dashboard._bundle_url()
    assert first.startswith(f"{dashboard.STATIC_URL}/{dashboard.UI_BUNDLE_NAME}?v=")
    assert first != second
