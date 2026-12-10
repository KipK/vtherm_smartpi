"""SmartPI Guard Manager."""

from __future__ import annotations

import logging

from ..hvac_mode import VThermHvacMode, VThermHvacMode_COOL, VThermHvacMode_HEAT
from .const import GUARD_RESET_STEPS, NEAR_BAND_HYSTERESIS_C

_LOGGER = logging.getLogger(__name__)

GuardState = dict[str, int]

GUARD_CUT_I_MODE = "I:OVERRIDE(guard_cut)"   # integral mode of a calculation in a guard cut
GUARD_CUT_STATE = "heating cut above the setpoint"   # published regulation mode during a guard cut

class GuardAction:
    """Action returned by check_guards."""
    NONE = "none"
    CUT_TRIGGER = "cut_trigger"
    CUT_MAINTAIN = "cut_maintain" 
    CUT_RESET = "cut_reset"
    KICK_TRIGGER = "kick_trigger"
    KICK_MAINTAIN = "kick_maintain"
    KICK_RESET = "kick_reset"

class SmartPIGuards:
    """Manages Guard Cut and Guard Kick safety features."""

    def __init__(self):
        """Initialize guards."""
        self._guard_cut_active: bool = False
        self._guard_cut_count: int = 0
        self._guard_kick_active: bool = False
        self._guard_kick_count: int = 0
        # Smallest observed sensor step: a reset closer to the threshold than
        # one step lets a reading flickering between two levels re-trigger.
        self.sensor_step_c: float = 0.0
        # Setpoint and setpoint error of the last calculation in a guard cut (published only: the PI is not computed
        # then, and the setpoint of the regulation is only taken at its first calculation after the cut)
        self.cut_setpoint: float | None = None
        self.cut_error: float | None = None

    @property
    def guard_cut_active(self) -> bool:
        return self._guard_cut_active
    
    @property
    def guard_cut_count(self) -> int:
        return self._guard_cut_count
        
    @property
    def guard_kick_active(self) -> bool:
        return self._guard_kick_active
        
    @property
    def guard_kick_count(self) -> int:
        return self._guard_kick_count

    def note_cut(self, target_temp: float | None, current_temp: float | None, hvac_mode: VThermHvacMode) -> None:
        """A calculation in a guard cut: keep its setpoint and setpoint error (setpoint - temperature, mode sign) for
        publication."""
        self.cut_setpoint = None if target_temp is None else float(target_temp)
        if target_temp is None or current_temp is None:
            self.cut_error = None
            return
        error = float(target_temp) - float(current_temp)
        self.cut_error = -error if hvac_mode == VThermHvacMode_COOL else error

    def reset(self, keep_counts: bool = True) -> None:
        """Reset active flags."""
        self._guard_cut_active = False
        self._guard_kick_active = False
        if not keep_counts:
            self._guard_cut_count = 0
            self._guard_kick_count = 0

    def check_guard_cut(
        self,
        current_temp: float,
        target_temp: float,
        near_band_above: float,
        is_device_active: bool,
        hvac_mode: VThermHvacMode,
        is_calibration: bool,
        is_bootstrap: bool = False,
    ) -> str:
        """
        Check for Guard Cut condition (HEAT only).

        Triggers when the measured temperature exceeds target + near_band_above
        while the heater is active; resets at or below that threshold minus
        the reset margin of the guards (``_reset_margin_c``). The bootstrap heats between its own hysteresis
        thresholds: the guard does not act there and a running cut is released.
        Returns: GuardAction.CUT_TRIGGER, CUT_MAINTAIN, CUT_RESET, or NONE.
        """
        if is_bootstrap:
            if self._guard_cut_active:
                self._guard_cut_active = False
                return GuardAction.CUT_RESET
            return GuardAction.NONE

        # Pre-conditions
        if (
            current_temp is None 
            or target_temp is None 
            or hvac_mode != VThermHvacMode_HEAT
            or is_calibration
        ):
            return GuardAction.NONE

        threshold_above = target_temp + near_band_above
        reset_threshold = threshold_above - self._reset_margin_c()

        if self._guard_cut_active:
            if current_temp <= reset_threshold:
                # Reset
                self._guard_cut_active = False
                _LOGGER.info(
                    "Guard cut reset: T=%.2f°C <= %.2f°C",
                    current_temp, reset_threshold,
                )
                return GuardAction.CUT_RESET
            else:
                # Maintain
                _LOGGER.debug("Guard cut active, maintaining OFF")
                return GuardAction.CUT_MAINTAIN

        elif current_temp > threshold_above and is_device_active:
            # Trigger on the measured temperature, whatever the filtered near-band state
            self._guard_cut_active = True
            self._guard_cut_count += 1
            _LOGGER.warning(
                "Guard cut triggered (#%d): T=%.2f°C > %.2f°C (SP+NB). Forcing OFF.",
                self._guard_cut_count, current_temp, threshold_above,
            )
            return GuardAction.CUT_TRIGGER
            
        return GuardAction.NONE

    def check_guard_kick(
        self,
        current_temp: float,
        target_temp: float,
        near_band_below: float,
        in_near_band: bool,
        on_percent: float,
        hvac_mode: VThermHvacMode,
        is_calibration: bool,
        is_bootstrap: bool = False,
    ) -> str:
        """
        Check for Guard Kick condition (HEAT only).

        Triggers when, inside the near band, the measured temperature falls below
        target - near_band_below while the command is below 99 %; resets at or
        above that threshold plus the reset margin of the guards (``_reset_margin_c``).
        The bootstrap restarts the heating at its own hysteresis threshold: the
        guard does not act there and a running kick is released.
        Returns: GuardAction.KICK_TRIGGER, KICK_MAINTAIN, KICK_RESET, or NONE.
        """
        if is_bootstrap:
            if self._guard_kick_active:
                self._guard_kick_active = False
                return GuardAction.KICK_RESET
            return GuardAction.NONE

        # Pre-conditions
        if (
            current_temp is None 
            or target_temp is None 
            or hvac_mode != VThermHvacMode_HEAT
            or is_calibration
        ):
            return GuardAction.NONE

        threshold_below = target_temp - near_band_below
        reset_threshold_kick = threshold_below + self._reset_margin_c()

        if self._guard_kick_active:
            if current_temp >= reset_threshold_kick:
                # Reset
                self._guard_kick_active = False
                _LOGGER.info(
                    "Guard kick reset: T=%.2f°C >= %.2f°C",
                    current_temp, reset_threshold_kick,
                )
                return GuardAction.KICK_RESET
            else:
                # Maintain
                return GuardAction.KICK_MAINTAIN

        elif (
            in_near_band
            and current_temp < threshold_below
            and on_percent < 0.99
        ):
            # Trigger
            self._guard_kick_active = True
            self._guard_kick_count += 1
            _LOGGER.warning(
                "Guard kick triggered (#%d): T=%.2f°C < %.2f°C (SP-NB). Forcing cycle restart.",
                self._guard_kick_count, current_temp, threshold_below,
            )
            return GuardAction.KICK_TRIGGER
            
        return GuardAction.NONE

    def restore_cut(self, active: bool) -> None:
        """Resume a guard cut that was running when VT stopped (bridged HEAT restart only).

        The heater stayed off over the stop; the usual reset threshold then releases the cut.
        """
        if active:
            self._guard_cut_active = True

    def _reset_margin_c(self) -> float:
        """Reset hysteresis of both guards: at least NEAR_BAND_HYSTERESIS_C and GUARD_RESET_STEPS sensor steps."""
        return max(NEAR_BAND_HYSTERESIS_C, GUARD_RESET_STEPS * self.sensor_step_c)

    def save_state(self) -> GuardState:
        """Save state."""
        return {
            "guard_cut_count": self._guard_cut_count,
            "guard_kick_count": self._guard_kick_count,
        }

    def load_state(self, state: GuardState) -> None:
        """Load state."""
        self._guard_cut_count = int(state.get("guard_cut_count", 0))
        self._guard_kick_count = int(state.get("guard_kick_count", 0))
