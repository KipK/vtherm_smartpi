"""Tests for SmartPIHandler._resolve_effective_config entry selection."""

from types import SimpleNamespace

from custom_components.vtherm_smartpi.const import (
    CONF_SMART_PI_DEADBAND,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_LEARNING_START,
    CONF_SMART_PI_ROOM_MODEL,
    CONF_TARGET_VTHERM,
    DEFAULT_OPTIONS,
    DOMAIN,
)
from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.handler import SmartPIHandler
from fakes.fake_thermostat_runtime import FakeThermostatRuntime

DEDICATED_DEADBAND = 0.123
GLOBAL_DEADBAND = 0.456


def _entry(*, dedicated: bool, deadband: float, disabled: bool = False) -> SimpleNamespace:
    """Return a plugin entry stand-in bound to the fake thermostat or to the defaults."""
    runtime = FakeThermostatRuntime()
    return SimpleNamespace(
        unique_id=f"{DOMAIN}-{runtime.unique_id}" if dedicated else DOMAIN,
        data={CONF_TARGET_VTHERM: runtime.unique_id} if dedicated else {},
        options={CONF_SMART_PI_DEADBAND: deadband},
        disabled_by="user" if disabled else None,
    )


def _resolve(*entries: SimpleNamespace) -> tuple[dict, object | None]:
    thermostat = FakeThermostatRuntime()
    thermostat.hass.config_entries._entries.extend(entries)
    return SmartPIHandler(thermostat)._resolve_effective_config()


def test_dedicated_entry_wins_over_global_entry():
    """An enabled dedicated entry is applied over the global entry."""
    dedicated = _entry(dedicated=True, deadband=DEDICATED_DEADBAND)
    config, applied = _resolve(_entry(dedicated=False, deadband=GLOBAL_DEADBAND), dedicated)

    assert applied is dedicated
    assert config[CONF_SMART_PI_DEADBAND] == DEDICATED_DEADBAND


def test_disabled_dedicated_entry_falls_back_to_enabled_global_entry():
    """A disabled dedicated entry is ignored in favour of the enabled global entry."""
    global_entry = _entry(dedicated=False, deadband=GLOBAL_DEADBAND)
    config, applied = _resolve(
        _entry(dedicated=True, deadband=DEDICATED_DEADBAND, disabled=True), global_entry
    )

    assert applied is global_entry
    assert config[CONF_SMART_PI_DEADBAND] == GLOBAL_DEADBAND


def test_disabled_dedicated_entry_without_global_entry_uses_defaults():
    """Without an enabled global entry, a disabled dedicated entry leaves the defaults."""
    config, applied = _resolve(_entry(dedicated=True, deadband=DEDICATED_DEADBAND, disabled=True))

    assert applied is None
    assert config[CONF_SMART_PI_DEADBAND] == DEFAULT_OPTIONS[CONF_SMART_PI_DEADBAND]


def test_disabled_global_entry_is_ignored():
    """A disabled global entry leaves the defaults."""
    config, applied = _resolve(_entry(dedicated=False, deadband=GLOBAL_DEADBAND, disabled=True))

    assert applied is None
    assert config[CONF_SMART_PI_DEADBAND] == DEFAULT_OPTIONS[CONF_SMART_PI_DEADBAND]


def test_disabled_global_entry_does_not_hide_enabled_dedicated_entry():
    """An enabled dedicated entry stays applied when the global entry is disabled."""
    dedicated = _entry(dedicated=True, deadband=DEDICATED_DEADBAND)
    config, applied = _resolve(
        dedicated, _entry(dedicated=False, deadband=GLOBAL_DEADBAND, disabled=True)
    )

    assert applied is dedicated
    assert config[CONF_SMART_PI_DEADBAND] == DEDICATED_DEADBAND


def test_entry_with_the_removed_ff3_option_sets_up():
    """A stored entry that still holds the removed feed-forward option is applied without it."""
    thermostat = FakeThermostatRuntime()
    thermostat.hass.config_entries._entries.append(
        SimpleNamespace(
            unique_id=DOMAIN,
            data={"smart_pi_use_ff3": False},
            options={"smart_pi_use_ff3": True, CONF_SMART_PI_DEADBAND: GLOBAL_DEADBAND},
            disabled_by=None,
        )
    )
    handler = SmartPIHandler(thermostat)

    handler.init_algorithm()

    assert isinstance(thermostat.prop_algorithm, SmartPI)
    assert thermostat.prop_algorithm.deadband_c == GLOBAL_DEADBAND


def _algorithm_of(data: dict, options: dict):
    thermostat = FakeThermostatRuntime()
    thermostat.hass.config_entries._entries.append(
        SimpleNamespace(unique_id=DOMAIN, data=data, options=options, disabled_by=None)
    )
    SmartPIHandler(thermostat).init_algorithm()
    return thermostat.prop_algorithm


def test_the_handler_passes_the_start_of_the_learning_to_the_algorithm():
    """The option reaches SmartPI; an entry without it (saved before the option existed) runs the bootstrap."""
    direct = _algorithm_of({}, {CONF_SMART_PI_LEARNING_START: "direct"})
    assert direct.learning_start == "direct" and direct.command_is_hysteresis is False
    assert direct.dt_est.direct is True
    for data, options in (({}, {}), ({}, {CONF_SMART_PI_DEADBAND: GLOBAL_DEADBAND}), ({CONF_SMART_PI_LEARNING_START: "bootstrap"}, {})):
        bootstrap = _algorithm_of(data, options)
        assert bootstrap.learning_start == "bootstrap" and bootstrap.command_is_hysteresis is True


def test_the_handler_passes_the_deadband_proportional_option_to_the_algorithm():
    """The option reaches SmartPI; an entry saved before the option existed keeps P at 0 in the deadband."""
    assert _algorithm_of({}, {CONF_SMART_PI_DEADBAND_PROPORTIONAL: True}).deadband_proportional is True
    assert _algorithm_of({}, {}).deadband_proportional is False
    assert _algorithm_of({}, {CONF_SMART_PI_DEADBAND: GLOBAL_DEADBAND}).deadband_proportional is False


def _handler_of(data: dict, options: dict) -> SmartPIHandler:
    thermostat = FakeThermostatRuntime()
    thermostat.hass.config_entries._entries.append(
        SimpleNamespace(unique_id=DOMAIN, data=data, options=options, disabled_by=None)
    )
    handler = SmartPIHandler(thermostat)
    handler.init_algorithm()
    return handler


def test_the_room_model_is_off_by_default_and_builds_neither_manager_nor_store():
    """Without the option, an entry saved before it existed included, no room history or room model exists."""
    assert DEFAULT_OPTIONS[CONF_SMART_PI_ROOM_MODEL] is False
    for data, options in (({}, {}), ({}, {CONF_SMART_PI_DEADBAND: GLOBAL_DEADBAND}), ({}, {CONF_SMART_PI_ROOM_MODEL: False})):
        handler = _handler_of(data, options)
        algo = handler._thermostat.prop_algorithm
        assert algo.room_history is None and algo.room_model is None
        assert handler._history_store is None and handler._room_store is None
        assert handler._store is not None
        assert "room_model" not in algo.get_published_diagnostics()


def test_the_room_model_option_builds_the_managers_and_their_stores():
    """With the option on, the history and the model exist, each with its store."""
    handler = _handler_of({}, {CONF_SMART_PI_ROOM_MODEL: True})
    algo = handler._thermostat.prop_algorithm
    assert algo.room_history is not None and algo.room_model is not None
    assert handler._history_store is not None and handler._room_store is not None
    assert "room_model" in algo.get_published_diagnostics()
