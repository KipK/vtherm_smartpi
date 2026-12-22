# pylint: disable=line-too-long, abstract-method
"""SmartPI algorithm handler for the plugin runtime."""

import logging
from typing import TYPE_CHECKING
from homeassistant.util import slugify
from homeassistant.components.sensor import DOMAIN as SENSOR_DOMAIN
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.helpers.dispatcher import async_dispatcher_send
from datetime import timedelta

from .algo import SmartPI
from .state_store import SmartPIRoomHistoryStore, SmartPIRoomModelStore, SmartPIStateStore
from .smartpi.room_model.const import RM_EXCLUDED_SHEDDING, RM_EXCLUDED_WINDOW, RM_SAVE_DELAY_S
from .smartpi.learning_start import command_is_on_off
from .smartpi.room_history.const import HISTORY_SAVE_DELAY_S
from .smartpi.room_history.deps import dependencies_importable
from .smartpi.const import SMARTPI_RECALC_INTERVAL_SEC, SmartPIPhase
from .smartpi.calibration_report import schedule_report
from .smartpi.deprecated_pause import async_notify_deprecated_pause
from .const import (
    CONF_TARGET_VTHERM,
    CONF_MINIMAL_ACTIVATION_DELAY,
    CONF_MINIMAL_DEACTIVATION_DELAY,
    CONF_SMART_PI_DEADBAND,
    CONF_SMART_PI_HYSTERESIS_ON,
    CONF_SMART_PI_HYSTERESIS_OFF,
    CONF_SMART_PI_DEADBAND_INTEGRAL,
    CONF_SMART_PI_DEADBAND_PROPORTIONAL,
    CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE,
    CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION,
    CONF_SMART_PI_LEARNING_START, CONF_SMART_PI_MIN_VALVE, CONF_SMART_PI_KNEE_VALVE, CONF_SMART_PI_MAX_VALVE,
    CONF_SMART_PI_ROOM_MODEL,
    CONF_SMART_PI_FINE_VALVE_MODULATION,
    DEFAULT_OPTIONS,
    DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX,
    DOMAIN,
    diag_update_signal,
    EventType,
    HVAC_OFF_REASON_WINDOW_DETECTION,
    SIGNAL_SMARTPI_TARGET_UPDATED,
)
from .hvac_mode import VThermHvacMode_OFF, VThermHvacMode_HEAT, VThermHvacMode_COOL
from .commons import write_event_log
from .valve_config_check import (
    apply_valve_config_check,
    is_valve_range_known,
    read_opening_chains,
    read_opening_remap,
    read_valve_mode,
)
from .smartpi.valve_curve import ValveCurveParams

if TYPE_CHECKING:
    from vtherm_api.interfaces import InterfaceThermostatRuntime

_LOGGER = logging.getLogger(__name__)

class SmartPIHandler:
    """Handler for SmartPI-specific logic."""

    def __init__(self, thermostat: "InterfaceThermostatRuntime"):
        """Initialize handler with parent thermostat reference."""
        self._thermostat = thermostat
        self._store: SmartPIStateStore | None = None
        # Set by remove(): a removed handler neither restores, starts nor writes
        self._removed = False
        self._history_store: SmartPIRoomHistoryStore | None = None
        self._room_store: SmartPIRoomModelStore | None = None
        self._learning_task = None
        self._recalc_timer_remove = None
        # The recalculation timer has not started yet in this session
        self._first_timer_start = True
        # Remover of the applied-command receipt callback; None without receipts
        self._receipt_remove = None
        # State for learning
        self._last_temp = None
        self._last_ext_temp = None
        self._last_time = None
        self._last_on_percent = 0.0
        self._should_publish_intermediate: bool = True
        self._last_publish_signature = None
        self._pending_publish_signature = None
        self._allow_pwm_cycle_force: bool = False
        self._valve_linearization_configured: bool = False
        self._valve_curve_params: ValveCurveParams | None = None

    def init_algorithm(self):
        """Initialize SmartPI algorithm."""
        t = self._thermostat
        entry, _ = self._resolve_effective_config()

        # Initialize storage with slugified name to allow retrieval if re-created
        safe_name = slugify(t.name)
        self._store = SmartPIStateStore(t.hass, safe_name)
        # The room history and the room model are an experimental option: without it neither they nor their stores
        # exist, and what an earlier run left on disk is not touched.
        room_model = bool(entry[CONF_SMART_PI_ROOM_MODEL])
        self._history_store = SmartPIRoomHistoryStore(t.hass, safe_name, HISTORY_SAVE_DELAY_S) if room_model else None
        self._room_store = SmartPIRoomModelStore(t.hass, safe_name, RM_SAVE_DELAY_S) if room_model else None

        # Use the thermostat's cycle_min property directly for consistency
        # (base_thermostat reads CONF_CYCLE_MIN in __init__)
        cycle_min = t.cycle_min
        minimal_activation_delay = entry[CONF_MINIMAL_ACTIVATION_DELAY]
        minimal_deactivation_delay = entry[CONF_MINIMAL_DEACTIVATION_DELAY]
        max_on_percent = getattr(t, "max_on_percent", None)

        # Update thermostat attributes directly (like TPIHandler)
        t.minimal_activation_delay = minimal_activation_delay
        t.minimal_deactivation_delay = minimal_deactivation_delay
        self._synchronize_scheduler_timing(
            minimal_activation_delay,
            minimal_deactivation_delay,
        )

        # SmartPI specific
        deadband = entry[CONF_SMART_PI_DEADBAND]
        hyst_on = entry[CONF_SMART_PI_HYSTERESIS_ON]
        hyst_off = entry[CONF_SMART_PI_HYSTERESIS_OFF]
        deadband_integral_ratio = float(entry[CONF_SMART_PI_DEADBAND_INTEGRAL]) / 100.0
        deadband_proportional = bool(entry[CONF_SMART_PI_DEADBAND_PROPORTIONAL])
        self._allow_pwm_cycle_force = entry[CONF_SMART_PI_ALLOW_PWM_CYCLE_FORCE]
        self._valve_linearization_configured = entry[CONF_SMART_PI_ENABLE_VALVE_LINEARIZATION]
        valve_mode_enabled = bool(getattr(t.cycle_scheduler, "is_valve_mode", False))
        valve_linearization_enabled = (
            self._valve_linearization_configured
            and valve_mode_enabled
        )
        try:
            self._valve_curve_params = ValveCurveParams(
                min_valve=float(entry[CONF_SMART_PI_MIN_VALVE]),
                knee_valve=float(entry[CONF_SMART_PI_KNEE_VALVE]),
                max_valve=float(entry[CONF_SMART_PI_MAX_VALVE]),
            )
        except (TypeError, ValueError) as err:
            _LOGGER.error("%s - Invalid SmartPI valve curve parameters: %s", t, err)
            self._valve_linearization_configured = False
            valve_linearization_enabled = False
            self._valve_curve_params = None
        # Create SmartPI instance
        # Note: saved_state is loaded asynchronously later
        t.prop_algorithm = SmartPI(
            hass=t.hass,
            cycle_min=cycle_min,
            minimal_activation_delay=minimal_activation_delay,
            minimal_deactivation_delay=minimal_deactivation_delay,
            name=t.name,
            max_on_percent=max_on_percent,
            deadband_c=deadband,
            hysteresis_on=hyst_on,
            hysteresis_off=hyst_off,
            deadband_integral_ratio=deadband_integral_ratio,
            deadband_proportional=deadband_proportional,
            enable_valve_linearization=valve_linearization_enabled,
            valve_curve_params=self._valve_curve_params,
            room_model=room_model,
            learning_start=entry[CONF_SMART_PI_LEARNING_START],
            fine_valve_modulation=bool(entry[CONF_SMART_PI_FINE_VALVE_MODULATION]),
        )
        t.prop_algorithm.valve_chains_probe = lambda: read_opening_chains(t)
        t.prop_algorithm.configure_valve_linearization(
            valve_linearization_enabled,
            self._valve_curve_params,
            valve_mode=valve_mode_enabled,
            remap=read_opening_remap(t),
        )
        t.prop_algorithm.restart_exclusion_probe = self._restart_exclusion
        t.prop_algorithm.learning_block.configure(t.hass, entry)  # disturbance and heating-unavailable entities
        t.prop_algorithm.water.configure(t.hass, entry)  # hot-water heating curve (option, emitter, sensor)

        _LOGGER.info("%s - SmartPI Algorithm initialized", t)
        async_dispatcher_send(t.hass, SIGNAL_SMARTPI_TARGET_UPDATED, t.unique_id)

    def _resolve_effective_config(self) -> tuple[dict, object | None]:
        """Return the merged SmartPI configuration for the thermostat."""
        t = self._thermostat
        config = dict(DEFAULT_OPTIONS)
        config.update(t.entry_infos or {})

        plugin_entries = t.hass.config_entries.async_entries(DOMAIN, include_disabled=False)
        matching_entry = next(
            (
                entry
                for entry in plugin_entries
                if entry.data.get(CONF_TARGET_VTHERM) == t.unique_id
            ),
            None,
        )
        global_entry = next(
            (entry for entry in plugin_entries if entry.unique_id == DOMAIN),
            None,
        )
        entry_to_apply = matching_entry or global_entry
        if entry_to_apply is not None:
            config.update(entry_to_apply.data)
            config.update(entry_to_apply.options)

        return config, entry_to_apply

    async def async_added_to_hass(self):
        """Load persistent data."""
        t = self._thermostat
        if self._store:
            try:
                data = await self._store.async_load()
                if self._removed:
                    return
                if data and t.prop_algorithm:
                    t.prop_algorithm.load_state(data)
                    _LOGGER.debug("%s - SmartPI state loaded", t)
            except Exception as e:
                _LOGGER.error("%s - Failed to load SmartPI state: %s", t, e)
        algo = t.prop_algorithm
        if self._history_store and isinstance(algo, SmartPI) and getattr(algo, "room_history", None) is not None:
            try:
                data = await self._history_store.async_load()
                if self._removed:
                    return
                algo.room_history.load_state(data)
            except Exception as e:
                _LOGGER.error("%s - Failed to load SmartPI room history: %s", t, e)
            # The quiet periods need the home position to rule out the sun (validated by the manager)
            config = getattr(t.hass, "config", None)
            algo.room_history.set_position(getattr(config, "latitude", None), getattr(config, "longitude", None))
            available = dependencies_importable()
            algo.room_history.set_dependencies(available)
        if self._room_store and isinstance(algo, SmartPI) and getattr(algo, "room_model", None) is not None:
            try:
                data = await self._room_store.async_load()
                if self._removed:
                    return
                algo.room_model.load_state(data)
            except Exception as e:
                _LOGGER.error("%s - Failed to load SmartPI room model data: %s", t, e)

    @staticmethod
    def _window_open(t) -> bool:
        window_manager = getattr(t, "window_manager", None)
        return (
            getattr(window_manager, "is_window_detected", None) is True
            or t.hvac_off_reason == HVAC_OFF_REASON_WINDOW_DETECTION
        )

    @staticmethod
    def _history_exclusion(t, algo) -> str | None:
        """Why the heater is not under SmartPI's command at this tick (None when it is)."""
        if t.vtherm_hvac_mode != VThermHvacMode_HEAT:
            return "hvac not heating"
        return SmartPIHandler._control_exclusion(t, algo)

    @staticmethod
    def _control_exclusion(t, algo) -> str | None:
        """Why SmartPI's command is not the applied one, whatever the HVAC mode (None when it is)."""
        if SmartPIHandler._window_open(t):
            return RM_EXCLUDED_WINDOW
        if t.is_overpowering_detected is True:
            return RM_EXCLUDED_SHEDDING
        if algo.vt_safety_override:
            return "safety mode"
        on_percent = t.on_percent
        if on_percent is None:
            return "command unknown"
        if abs(on_percent - algo.on_percent) > 1e-6:
            return "command overridden"
        return None

    def _restart_exclusion(self) -> str | None:
        """Why SmartPI is not in control at the first tick after a restart, before any command.

        The command itself (overridden or unknown) is only known once applied:
        the safety mode is what overrides it at a restart.
        """
        t = self._thermostat
        if self._window_open(t):
            return RM_EXCLUDED_WINDOW
        if t.is_overpowering_detected is True:
            return RM_EXCLUDED_SHEDDING
        if getattr(getattr(t, "safety_manager", None), "is_safety_detected", False) is True:
            return "safety mode"
        return None

    @staticmethod
    def _room_model_exclusion(t, algo) -> str | None:
        """_history_exclusion, except that an open window wins over the HVAC mode it forces.

        VT turns the heater off (or to fan only) while a window is open: the room
        model follows the air through the window instead of pausing.
        """
        if SmartPIHandler._window_open(t) and getattr(t, "requested_hvac_mode", None) == VThermHvacMode_HEAT:
            return RM_EXCLUDED_WINDOW
        return SmartPIHandler._history_exclusion(t, algo)

    def _learning_jobs(self, algo) -> list:
        """The (manager, store) pairs whose computations run in the executor: room history, room model, readings."""
        start = getattr(algo, "_start", None)
        pairs = ((getattr(algo, "room_history", None), self._history_store), (getattr(algo, "room_model", None), self._room_store),
                 (getattr(start, "reading", None), None), (getattr(start, "model_reading", None), None))
        return [(manager, store) for manager, store in pairs if manager is not None]

    async def _run_learning(self, managers) -> None:
        """Run the due computations of the managers, one after the other."""
        for manager in managers:
            if manager.active:
                await manager.async_run(self._thermostat.hass)

    def _process_learning(self, algo) -> None:
        """Start the due computations (none while the learning is blocked); persist the managers that have a store."""
        t, jobs = self._thermostat, self._learning_jobs(algo)
        blocked = getattr(getattr(algo, "learning_block", None), "blocked", False) is True
        may_run = (self._learning_task is None or self._learning_task.done()) and not blocked
        if may_run and any(manager.active for manager, _ in jobs):
            self._learning_task = t.hass.async_create_background_task(
                self._run_learning([manager for manager, _ in jobs]), f"{DOMAIN}_learning"
            )
        for manager, store in jobs:
            if store is not None and manager.dirty:
                store.schedule_save(manager)
        schedule_report(t, algo)   # the end report of a calibration, sent from a task of its own

    async def async_startup(self):
        """Startup actions."""
        if self._removed:
            return
        self._sync_valve_settings(self._thermostat.cycle_scheduler)
        # Check if we need to start the periodic recalculation timer
        await self.on_state_changed(True)

    async def _async_save(self):
        """Write the SmartPI state to storage immediately."""
        t = self._thermostat
        if self._store and t.prop_algorithm:
            try:
                await self._store.save_now(t.prop_algorithm)
                _LOGGER.debug("%s - SmartPI state saved", t)
            except Exception as e:
                _LOGGER.error("%s - Failed to save SmartPI state: %s", t, e)

    def remove(self):
        """Cleanup and save state on removal."""
        t = self._thermostat
        if self._store and t.prop_algorithm:
            try:
                # Snapshot now; the write itself cannot be awaited from this sync method.
                t.hass.async_create_task(self._store.save_now(t.prop_algorithm))
                history = getattr(t.prop_algorithm, "room_history", None)
                if self._history_store is not None and history is not None:
                    t.hass.async_create_task(self._history_store.save_now(history))
                room = getattr(t.prop_algorithm, "room_model", None)
                if self._room_store is not None and room is not None:
                    t.hass.async_create_task(self._room_store.save_now(room))
            except Exception as e:
                _LOGGER.error("%s - Failed to save SmartPI state: %s", t, e)

        # Nothing of this instance is written after its final save: the replacement owns the files
        self._removed = True
        for store in (self._store, self._history_store, self._room_store):
            if store is not None:
                store.close()

        self._stop_learning_tasks()
        self._stop_recalc_timer()
        self._remove_receipt_callback()

    def _stop_learning_tasks(self) -> None:
        """Stop the learning computations: the executor jobs end early, the tasks are cancelled."""
        for manager, _ in self._learning_jobs(self._thermostat.prop_algorithm):
            manager.stop()
        if self._learning_task is not None and not self._learning_task.done():
            self._learning_task.cancel()
        self._learning_task = None

    def _remove_receipt_callback(self) -> None:
        """Unregister the applied-command receipt callback, if any."""
        if self._receipt_remove is not None:
            self._receipt_remove()
            self._receipt_remove = None

    def _sync_valve_settings(self, scheduler) -> None:
        """Give the valve curve the VT opening remap and publish the check of the valve settings."""
        t = self._thermostat
        algo = t.prop_algorithm
        if not algo:
            return
        valve_mode = bool(getattr(scheduler, "is_valve_mode", False))
        algo.configure_valve_linearization(
            self._valve_linearization_configured and valve_mode,
            self._valve_curve_params,
            valve_mode=valve_mode,
            remap=read_opening_remap(t),
        )
        apply_valve_config_check(t, self._valve_linearization_configured, scheduler)

    def on_scheduler_ready(self, scheduler) -> None:
        """Register SmartPI learning callbacks on the cycle scheduler."""
        algo = self._thermostat.prop_algorithm
        if algo:
            self._synchronize_scheduler_timing(
                self._thermostat.minimal_activation_delay,
                self._thermostat.minimal_deactivation_delay,
                scheduler=scheduler,
            )
            self._sync_valve_settings(scheduler)
            self._remove_receipt_callback()
            # Older VT versions do not report applied commands
            if hasattr(scheduler, "register_command_receipt_callback"):
                self._receipt_remove = scheduler.register_command_receipt_callback(
                    algo.on_command_receipt
                )
            else:
                _LOGGER.warning(
                    "%s - Versatile Thermostat does not report applied commands: "
                    "SmartPI takes the applied power from the cycle start notifications",
                    self._thermostat,
                )
                scheduler.register_cycle_start_callback(self._on_legacy_cycle_started)
            scheduler.register_cycle_end_callback(algo.on_cycle_completed)

    def _synchronize_scheduler_timing(
        self,
        minimal_activation_delay: int,
        minimal_deactivation_delay: int,
        *,
        scheduler=None,
    ) -> None:
        """Keep the scheduler timing inputs aligned with SmartPI configuration."""
        scheduler = (
            scheduler if scheduler is not None else self._thermostat.cycle_scheduler
        )
        if scheduler is None:
            return
        scheduler.min_activation_delay = int(minimal_activation_delay)
        scheduler.min_deactivation_delay = int(minimal_deactivation_delay)

    @staticmethod
    def _published_valve_power(thermostat) -> float | None:
        """Return the current valve opening published by the thermostat."""
        valve_open_percent = getattr(thermostat, "valve_open_percent", None)
        if valve_open_percent is None:
            return None
        try:
            return max(0.0, min(1.0, float(valve_open_percent) / 100.0))
        except (TypeError, ValueError):
            return None

    @classmethod
    def _is_emitter_heating(cls, thermostat) -> bool:
        """Return True when the emitter delivers heat, for the guard cut.

        In valve mode the valve opening commanded by the thermostat also counts: some
        regulated climates report idle by their own logic while the valve stays open.
        """
        if thermostat.is_device_active:
            return True
        valve_power = cls._published_valve_power(thermostat)
        return valve_power is not None and valve_power > 0.0

    async def _on_legacy_cycle_started(
        self,
        on_time_sec: float,
        off_time_sec: float,
        on_percent: float,
        hvac_mode: str,
    ) -> None:
        """Forward a cycle start of a scheduler without receipts."""
        algo = self._thermostat.prop_algorithm
        if isinstance(algo, SmartPI):
            await algo.on_cycle_started(
                on_time_sec,
                off_time_sec,
                on_percent,
                hvac_mode,
                physical_on_percent=self._published_valve_power(self._thermostat),
            )

    def should_publish_intermediate(self) -> bool:
        """Return True when VT may publish the current control iteration."""
        if self._should_publish_intermediate:
            self._last_publish_signature = self._pending_publish_signature
        return self._should_publish_intermediate

    def _build_publish_signature(self):
        """Return the thermostat inputs that should refresh the climate state."""
        t = self._thermostat
        return (
            t.current_temperature,
            t.current_outdoor_temperature,
            t.target_temperature,
            t.last_temperature_slope,
            t.vtherm_hvac_mode,
            getattr(t, "last_temperature_measure", None),
            getattr(t, "last_ext_temperature_measure", None),
        )

    async def control_heating(self, timestamp=None, force=False):
        """Control heating using SmartPI."""
        t = self._thermostat
        from .smartpi.guards import GuardAction

        algo = t.prop_algorithm if isinstance(t.prop_algorithm, SmartPI) else None
        previous_committed = algo.committed_on_percent if algo is not None else None
        self._pending_publish_signature = self._build_publish_signature()
        input_changed = self._pending_publish_signature != self._last_publish_signature
        self._should_publish_intermediate = (
            algo is None or timestamp is not None or force or input_changed
        )

        # When a forced recalculation is requested by the thermostat state machine
        # (setpoint/hvac/preset changes), close the running cycle first so the cycle-end
        # callback updates learning context before the next calculate().
        if force and t.cycle_scheduler and t.cycle_scheduler.is_cycle_running:
            if t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
                t.prop_algorithm._last_restart_reason = "external_force"
            await t.cycle_scheduler.cancel_cycle()
            force = False

        if t.prop_algorithm:
            # Learning update
            current_temp = t.current_temperature

            # --- Guard Cut ---
            algo = t.prop_algorithm

            guard_cut_action = algo.guards.check_guard_cut(
                current_temp=current_temp,
                target_temp=t.target_temperature,
                near_band_above=algo.deadband_mgr.near_band_above_deg,
                is_device_active=self._is_emitter_heating(t),
                hvac_mode=t.vtherm_hvac_mode,
                is_calibration=(algo.phase == SmartPIPhase.CALIBRATION),
                is_bootstrap=command_is_on_off(algo),
            )

            if guard_cut_action == GuardAction.CUT_TRIGGER:
                algo._last_restart_reason = "guard_cut"
                force = True

            # --- Guard Kick ---
            guard_kick_action = algo.guards.check_guard_kick(
                current_temp=current_temp,
                target_temp=t.target_temperature,
                near_band_below=algo.deadband_mgr.near_band_below_deg,
                in_near_band=algo.in_near_band,
                on_percent=algo.calculated_on_percent,
                hvac_mode=t.vtherm_hvac_mode,
                is_calibration=(algo.phase == SmartPIPhase.CALIBRATION),
                is_bootstrap=command_is_on_off(algo),
            )

            if guard_kick_action == GuardAction.KICK_TRIGGER:
                algo._last_restart_reason = "guard_kick"
                force = True

            # Calculate uses current temp, ext temp, etc.
            # If guard_cut is active, calculate() will set on_percent=0.
            cycle_boundary = (
                force
                or t.cycle_scheduler is None
                or not t.cycle_scheduler.is_cycle_running
            )
            safety = getattr(getattr(t, "safety_manager", None), "is_safety_detected", False)
            if (
                isinstance(algo, SmartPI)
                and getattr(algo, "valve_config_diag", None) is None
                and read_valve_mode(t) is True
                and is_valve_range_known(t)
            ):
                # The valve mode or range was unknown at the startup and scheduler hooks.
                self._sync_valve_settings(t.cycle_scheduler)
            algo.vt_safety_override = safety is True
            if isinstance(algo, SmartPI):
                # The restart is decided once, before the first observations of this session.
                algo.resolve_restart(
                    t.vtherm_hvac_mode, t.current_temperature, t.is_overpowering_detected is True
                )
            t.prop_algorithm.calculate(
                target_temp=t.target_temperature,
                current_temp=t.current_temperature,
                ext_current_temp=t.current_outdoor_temperature,
                slope=t.last_temperature_slope,
                hvac_mode=t.vtherm_hvac_mode,
                power_shedding=t.is_overpowering_detected,
                cycle_boundary=cycle_boundary,
                off_reason=t.hvac_off_reason,
                temperature_measure_id=getattr(t, "last_temperature_measure", None),
            )
            if isinstance(algo, SmartPI):
                # The restart decision checks the HVAC mode itself (HEAT or COOL).
                algo.note_control_exclusion(self._control_exclusion(t, algo))
            if isinstance(algo, SmartPI) and getattr(algo, "room_history", None) is not None:
                algo.observe_room_history(
                    t.target_temperature,
                    t.current_temperature,
                    t.current_outdoor_temperature,
                    t.vtherm_hvac_mode,
                    excluded=self._history_exclusion(t, algo),
                )
            if isinstance(algo, SmartPI) and getattr(algo, "room_model", None) is not None:
                algo.observe_room_model(
                    t.current_temperature,
                    t.current_outdoor_temperature,
                    t.vtherm_hvac_mode,
                    excluded=self._room_model_exclusion(t, algo),
                    measure_id=getattr(t, "last_temperature_measure", None),
                )
            if isinstance(algo, SmartPI):
                self._process_learning(algo)

            # Force cycle restart on deadband and near-band transitions so the
            # physically engaged PWM follows the zone change quickly.
            if (
                self._allow_pwm_cycle_force
                and getattr(algo.deadband_mgr, "deadband_changed", False) is True
            ):
                _LOGGER.debug(
                    "%s - Deadband state transition detected, forcing cycle restart",
                    t,
                )
                algo._last_restart_reason = "deadband_transition"
                force = True

            if (
                self._allow_pwm_cycle_force
                and getattr(algo.deadband_mgr, "near_band_changed", False) is True
            ):
                _LOGGER.debug(
                    "%s - Near-band state transition detected, forcing cycle restart",
                    t,
                )
                algo._last_restart_reason = "near_band_transition"
                force = True

        # Stop here if we are off
        if t.vtherm_hvac_mode == VThermHvacMode_OFF:
            _LOGGER.debug("%s - End of cycle (HVAC_MODE_OFF)", t)
            setattr(t, "_on_time_sec", 0)
            setattr(t, "_off_time_sec", int(t.cycle_min * 60))
            if t.is_device_active:
                await t.async_underlying_entity_turn_off()
            elif t.cycle_scheduler and t.cycle_scheduler.is_cycle_running:
                # The master scheduler may still hold a pending heat cycle while
                # the physical device is already in its OFF phase.
                await t.cycle_scheduler.cancel_cycle()
        elif (on_percent := t.on_percent) is None:
            _LOGGER.info("%s - on_percent unknown (no temperature), keeping the switch state", t)
        else:
            # Check if on_percent has changed
            on_percent_changed = abs(on_percent - self._last_on_percent) > 0.001
            self._last_on_percent = on_percent
            was_cycle_running = bool(getattr(t.cycle_scheduler, "is_cycle_running", False))
            force_cycle = (
                force
                or (t.prop_algorithm.phase == SmartPIPhase.CALIBRATION)
                or (command_is_on_off(t.prop_algorithm) and on_percent_changed)
            )

            await t.cycle_scheduler.start_cycle(
                t.vtherm_hvac_mode,
                on_percent,
                force_cycle,
            )
            if (
                algo is not None
                and self._receipt_remove is None
                and was_cycle_running
                and not force_cycle
                and getattr(t.cycle_scheduler, "is_valve_mode", False)
            ):
                # Without receipts the applied valve position is read back.
                algo.on_applied_power_updated(
                    self._published_valve_power(t), t.vtherm_hvac_mode
                )

        if (
            algo is not None
            and timestamp is None
            and not force
            and previous_committed is not None
        ):
            committed_changed = abs(algo.committed_on_percent - previous_committed) > 0.001
            self._should_publish_intermediate = self._should_publish_intermediate or committed_changed

        # Persist learning data through a debounced write
        if self._store and t.prop_algorithm:
            self._store.schedule_save(t.prop_algorithm)

        if self._should_publish_intermediate:
            async_dispatcher_send(t.hass, diag_update_signal(t.unique_id))

    async def on_state_changed(self, changed: bool):
        """Handle state changes."""
        del changed
        t = self._thermostat
        if t.vtherm_hvac_mode in [VThermHvacMode_HEAT, VThermHvacMode_COOL]:
            # Check if we're resuming from OFF (timer was stopped)
            timer_was_stopped = self._recalc_timer_remove is None

            self._start_recalc_timer()

            # When resuming from OFF state (e.g., window close), reset the cycle start state
            # to prevent using stale learning window data. A bridged restart is not
            # a resume: its learning window goes on.
            first_start, self._first_timer_start = self._first_timer_start, False
            if timer_was_stopped and t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
                if first_start and t.prop_algorithm.restart_bridged:
                    _LOGGER.debug("%s - SmartPI started after a bridged restart: cycle state kept", t.name)
                else:
                    t.prop_algorithm.reset_cycle_state()
                    _LOGGER.debug("%s - SmartPI resumed from OFF: cycle and learning window reset", t.name)
        else:
            self._stop_recalc_timer()

    def _start_recalc_timer(self):
        """Start the periodic recalculation timer."""
        t = self._thermostat
        if self._recalc_timer_remove or self._removed:
            return

        async def _recalc_callback(now):
            _LOGGER.debug("%s - SmartPI periodic calculation trigger", t)
            # Force control_heating but without timestamp to avoid triggering learning
            # The learning should only be triggered by the cycle manager (every cycle_min)
            # automatic recalculation is done inside control_heating
            await t.async_control_heating(timestamp=None)

        self._recalc_timer_remove = async_track_time_interval(
            t.hass,
            _recalc_callback,
            timedelta(seconds=SMARTPI_RECALC_INTERVAL_SEC)
        )
        _LOGGER.debug("%s - SmartPI calc timer started", t)

    def _stop_recalc_timer(self):
        """Stop the periodic recalculation timer."""
        t = self._thermostat
        if self._recalc_timer_remove:
            self._recalc_timer_remove()
            self._recalc_timer_remove = None
            _LOGGER.debug("%s - SmartPI calc timer stopped", t)

    def update_attributes(self):
        """Keep climate attributes generic for SmartPI."""
        t = self._thermostat
        specific_states = t._attr_extra_state_attributes["specific_states"]
        diagnostic_entity_id = self._resolve_diagnostic_entity_id()
        specific_states["regulation_diagnostics"] = diagnostic_entity_id
        algo = t.prop_algorithm if isinstance(t.prop_algorithm, SmartPI) else None
        specific_states["smartpi_learning_enabled"] = algo.learning_enabled if algo is not None else True

    def _resolve_diagnostic_entity_id(self) -> str | None:
        """Resolve the SmartPI diagnostic sensor entity id from the registry."""
        t = self._thermostat
        registry = er.async_get(t.hass)
        diagnostic_unique_id = f"{DIAGNOSTIC_SENSOR_UNIQUE_ID_PREFIX}_{t.unique_id}"
        return registry.async_get_entity_id(SENSOR_DOMAIN, DOMAIN, diagnostic_unique_id)

    async def service_reset_smart_pi_learning(self):
        """Reset learning data."""
        t = self._thermostat
        if t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
            t.prop_algorithm.reset_learning()
            t.hass.bus.async_fire(EventType.SMART_PI_EVENT.value, {
                 "entity_id": t.entity_id,
                 "type": "learning_reset"
             })
            write_event_log(_LOGGER, t, "SmartPI learning reset")
            await self.control_heating(force=True)
            self.update_attributes()
            t.async_write_ha_state()
            await self._async_save()

    async def service_set_smartpi_learning(self, learning_enabled: bool):
        """Enable or pause SmartPI thermal learning (deprecated: the disturbance entity suspends the learning)."""
        t = self._thermostat
        _LOGGER.warning(
            "%s - The vtherm_smartpi.set_smartpi_learning service is deprecated and will be removed in a future "
            "version: turn the disturbance entity of the SmartPI configuration on to suspend the learning",
            t,
        )
        if t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
            enabled = bool(learning_enabled)
            t.prop_algorithm.set_learning_enabled(enabled)
            t.hass.bus.async_fire(EventType.SMART_PI_EVENT.value, {
                "entity_id": t.entity_id,
                "type": "learning_enabled_changed",
                "learning_enabled": enabled,
            })
            write_event_log(
                _LOGGER,
                t,
                f"SmartPI learning {'enabled' if enabled else 'paused'}",
            )
            self.update_attributes()
            t.async_write_ha_state()
            async_dispatcher_send(t.hass, diag_update_signal(t.unique_id))
            await self._async_save()
            if not enabled:
                await async_notify_deprecated_pause(t.hass, t.entity_id, t.name)

    async def service_force_smartpi_calibration(self):
        """Request a calibration (measurement pulses near the setpoint)."""
        t = self._thermostat
        if t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
            t.prop_algorithm.force_calibration()
            t.hass.bus.async_fire(EventType.SMART_PI_EVENT.value, {
                 "entity_id": t.entity_id,
                 "type": "force_calibration"
             })
            write_event_log(_LOGGER, t, "SmartPI forced calibration triggered")
            # Force immediate recalculation to update state
            await self.control_heating(force=True)
            self.update_attributes()
            t.async_write_ha_state()
            await self._async_save()

    async def service_reset_smartpi_integral(self):
        """Reset the integral accumulator to zero."""
        t = self._thermostat
        if t.prop_algorithm and isinstance(t.prop_algorithm, SmartPI):
            t.prop_algorithm.ctl.integral = 0.0
            t.prop_algorithm.ctl.clear_integral_hold()
            t.hass.bus.async_fire(EventType.SMART_PI_EVENT.value, {
                "entity_id": t.entity_id,
                "type": "integral_reset"
            })
            write_event_log(_LOGGER, t, "SmartPI integral reset to zero")
            self.update_attributes()
            t.async_write_ha_state()
            await self._async_save()
