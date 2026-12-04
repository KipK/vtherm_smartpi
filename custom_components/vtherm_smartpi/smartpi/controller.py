from __future__ import annotations

import logging
from math import isfinite

from .const import (
    KI_MIN,
    OVERSHOOT_I_CLAMP_EPS_C,
    clamp
)
from .deadband_output import deadband_proportional_error, deadband_proportional_share
from ..hvac_mode import VThermHvacMode, VThermHvacMode_COOL

_LOGGER = logging.getLogger(__name__)

# Integral modes in which the PI drives the actuator, so its integral tracks output limits.
_TRACKED_I_MODES = ("I:RUN", "I:SKIP", "I:CLAMP")
# Integral modes of a calculation that stopped before the PI (missing sensor, off,
# power shedding, heating cut): they describe that calculation only.
_SKIPPED_CALCULATION_I_MODES = ("I:FREEZE(missing_sensor)", "I:FREEZE(hvac_off)", "I:RESET", "I:OVERRIDE")


class SmartPIController:
    """
    PID Controller for Smart-PI.
    
    Responsible for:
    1. PID Calculation (Proportional, Integral, FF).
    2. Integral management (Anti-windup, Leaks, Clamping).
    3. Hysteresis logic (Phase 1).
    4. Output saturation handling.
    """

    def __init__(self, name: str):
        self._name = name
        
        # PI State
        self.integral: float = 0.0
        self.u_prev: float = 0.0
        self.u_ff: float = 0.0
        self.u_p: float = 0.0
        self.u_i: float = 0.0
        self.u_pi: float = 0.0
        self.u_cmd: float = 0.0     # Requested (clamped 0-1)
        self.u_hold: float = 0.0    # Held deadband power
        self.u_limited: float = 0.0 # After rate/max limit
        self.u_applied: float = 0.0 # Output after timing constraints
        
        # Diagnostics
        self.last_error_p_db: float = 0.0
        self.last_i_mode: str = "init"
        self.last_integral_hold_source: str = "none"
        self.last_sat: str = "init"
        self.sat_p: bool = False
        self.sat_i: bool = False
        self.deadband_power_source: str = "none"
        self.deadband_p_mode: str = "init"
        self.integral_hold_mode: str = "none"
        self.last_aw_du: float = 0.0  # tracked excess of the last tick (<= 0)

        # Hysteresis State
        self.hysteresis_state: str = "off"

    def reset(self):
        self.integral = 0.0
        self.u_prev = 0.0
        self.u_ff = 0.0
        self.u_p = 0.0
        self.u_i = 0.0
        self.u_pi = 0.0
        self.u_hold = 0.0
        self.last_error_p_db = 0.0
        self.sat_p = False
        self.sat_i = False
        self.deadband_power_source = "none"
        self.deadband_p_mode = "init"
        self.integral_hold_mode = "none"
        self.last_integral_hold_source = "none"
        self.last_aw_du = 0.0
        self.hysteresis_state = "off"

    def forget_skipped_calculation(self) -> None:
        """An on/off command does not run the integral: drop the mode of an earlier skipped calculation."""
        if self.last_i_mode.startswith(_SKIPPED_CALCULATION_I_MODES):
            self.last_i_mode = "init"

    @property
    def integral_hold_active(self) -> bool:
        """Return True when integral protection hold is active."""
        return self.integral_hold_mode != "none"

    def start_integral_hold(self, mode: str) -> None:
        """Activate the generic integral hold state."""
        if not mode or mode == "none":
            return
        self.integral_hold_mode = mode

    def clear_integral_hold(self) -> None:
        """Release the generic integral hold state."""
        self.integral_hold_mode = "none"
        
        
    def load_state(self, state: dict):
        if not state:
            return
        self.integral = float(state.get("integral") or 0.0)
        self.last_integral_hold_source = "none"
        # Note: other internal diagnositcs not critical to restore
        
    def save_state(self) -> dict:
        return {
            "integral": self.integral,
        }

    def calculate_hysteresis(
        self,
        target_temp: float,
        current_temp: float,
        hvac_mode: VThermHvacMode,
        hyst_off: float,
        hyst_on: float
    ) -> float:
        """Simple hysteresis control.

        HEAT: ON at SP - hyst_on, OFF at SP + hyst_off.
        COOL (exact mirror): ON at SP + hyst_on, OFF at SP - hyst_off.
        """
        on_percent = 0.0
        
        if hvac_mode == VThermHvacMode_COOL:
            if current_temp <= target_temp - hyst_off:
                on_percent = 0.0
                self.hysteresis_state = "off"
            elif current_temp >= target_temp + hyst_on:
                on_percent = 1.0
                self.hysteresis_state = "on"
            else:
                self.hysteresis_state = "band"
                on_percent = None  # No change
        else: # HEAT
            if current_temp >= target_temp + hyst_off:
                on_percent = 0.0
                self.hysteresis_state = "off"
            elif current_temp <= target_temp - hyst_on:
                on_percent = 1.0
                self.hysteresis_state = "on"
            else:
                self.hysteresis_state = "band"
                on_percent = None # No change
                
        # If in band, we need to know previous state. 
        # But this function is stateless regarding previous OUTPUT, only previous HYST STATE.
        # Actually in the main class it sets self._on_percent directly.
        # We will return None if "no change"
        return on_percent

    def compute_pwm(
        self,
        error: float,
        error_p: float,
        kp: float,
        ki: float,
        u_ff: float,
        dt_min: float,
        in_deadband: bool,
        integrator_hold: bool,
        deadband_c: float,
        core_deadband: bool | None = None,
        deadband_integral_ratio: float = 0.0,
        deadband_proportional: bool = False,
        integrator_hold_source: str = "external",
        u_max: float = 1.0,
        unwind_band_c: float | None = None,
    ) -> float:
        """
        Main PID Calculation logic.
        Updates self.integral, self.u_pi, self.u_cmd.
        Returns u_cmd (clamped 0-1). Conditional integration treats `u_max`,
        the static upper output limit in linear demand space, as saturation.
        Within `unwind_band_c` of the setpoint (about one sensor step), when
        the output without the proportional term stays within its limits, the
        saturation comes from the proportional response to one sensor step,
        not from a transient or an actuator limit: conditional integration
        still lets the integral unwind toward zero there, so that a quantized
        measurement does not freeze a steady offset (deadband on one level,
        saturation on the next).
        Inside the deadband (core and hysteresis shell) the integral runs at
        `deadband_integral_ratio` of its speed, symmetrically (no overshoot
        clamp there), unless another hold applies; 0 freezes it in the core
        and leaves the shell to the caller's hold. Inside the dead zone P is 0,
        or with `deadband_proportional` acts on the square root of that ratio
        of the error (0 with a frozen integral), continuous with the full P
        outside.
        """
        self.last_integral_hold_source = "none"
        self.sat_i = False
        freeze_deadband = in_deadband if core_deadband is None else core_deadband
        in_band = in_deadband or freeze_deadband
        band_ratio = clamp(float(deadband_integral_ratio), 0.0, 1.0) if in_band else 0.0
        had_hold = self.integral_hold_active

        if had_hold and freeze_deadband:
            self.clear_integral_hold()

        # In the core the integral runs slowly only when no other hold applies; otherwise it is frozen.
        frozen = freeze_deadband and not (band_ratio > 0.0 and not integrator_hold and not had_hold)

        error_p_db, self.deadband_p_mode = deadband_proportional_error(
            error_p=error_p,
            deadband_c=deadband_c,
            freeze_deadband=freeze_deadband,
            p_share=deadband_proportional_share(deadband_integral_ratio) if deadband_proportional else 0.0,
        )
        self.last_error_p_db = error_p_db
        
        i_max = 2.0 / max(ki, KI_MIN)
        u_pi = 0.0
        
        # --- Pre-calculate saturation state universally ---
        u_pi_pre = kp * error_p_db + ki * self.integral
        u_raw_pre = u_ff + u_pi_pre
        
        if u_raw_pre > u_max:
            sat = "SAT_HI"
        elif u_raw_pre < 0.0:
            sat = "SAT_LO"
        else:
            sat = "NO_SAT"
        self.last_sat = sat
        
        # P-Saturation check
        u_raw_p = u_ff + kp * error_p_db
        self.sat_p = (u_raw_p > 1.0 + 1e-9 or u_raw_p < -1e-9)
        # ------------------------------------------------
        
        if frozen:
            # Core deadband with a frozen integral: P is its deadband share (0 without it), the output holds FF + P + I.
            self.last_i_mode = "I:FREEZE(deadband)"

            self.integral = clamp(self.integral, -i_max, i_max)

            u_pi = kp * error_p_db + ki * self.integral

            self.u_hold = u_ff + u_pi
            self.deadband_power_source = "ff_plus_pi"
        else:
            self.deadband_power_source = "none"
            if self.integral_hold_active:
                u_pi = kp * error_p_db + ki * self.integral
                self.last_i_mode = f"I:HOLD({self.integral_hold_mode})"
                self.last_integral_hold_source = self.integral_hold_mode
            elif integrator_hold:
                u_pi = kp * error_p_db + ki * self.integral
                self.last_i_mode = "I:HOLD"
                self.last_integral_hold_source = str(integrator_hold_source)
            else:
                # Conditional Integration
                near_setpoint = unwind_band_c is not None and 0.0 < abs(error) <= unwind_band_c
                saturated_against = (sat == "SAT_HI" and error > 0) or (
                    sat == "SAT_LO" and error < 0
                )
                # One sensor step from the setpoint, a saturation produced by
                # the proportional term alone may still unwind the integral
                # toward zero (never across it): winding further into the
                # saturation stays blocked, and an output held at its limit by
                # FF + I keeps the integral, which then carries the model bias.
                u_without_p = u_ff + ki * self.integral
                saturated_by_p = 0.0 <= u_without_p <= u_max
                unwind_only = (
                    saturated_against
                    and near_setpoint
                    and saturated_by_p
                    and self.integral * error < 0.0
                )
                if saturated_against and not unwind_only:
                    self.last_i_mode = f"I:SKIP({sat})"
                    u_pi = u_pi_pre
                    self.sat_i = True
                else:
                    d_integral = error * dt_min
                    self.last_i_mode = "I:RUN"
                    slow = band_ratio > 0.0
                    if slow:
                        d_integral *= band_ratio
                        self.last_i_mode = "I:RUN(deadband)"
                    if unwind_only:
                        d_integral = (
                            max(d_integral, -self.integral)
                            if self.integral > 0.0
                            else min(d_integral, -self.integral)
                        )
                        self.last_i_mode = f"I:UNWIND({sat})"

                    # Signed overshoot clamp — once the signed error is near/beyond
                    # zero we do not allow the integral to grow further.
                    # Inside the deadband the slow step is symmetric: no clamp.
                    if error <= OVERSHOOT_I_CLAMP_EPS_C and not slow:
                        if d_integral > 0.0:
                            d_integral = 0.0
                            self.last_i_mode = "I:CLAMP(near_ovr)"
                            
                    self.integral += d_integral
                    self.integral = clamp(self.integral, -i_max, i_max)
                    u_pi = kp * error_p_db + ki * self.integral

        self.u_p = kp * error_p_db
        self.u_i = ki * self.integral
        self.u_pi = u_pi
        self.u_ff = u_ff

        if not frozen:
            self.u_hold = 0.0

        # In deadband the explicit hold is the frozen PI: `u_ff + u_pi`.
        self.u_cmd = clamp(u_ff + u_pi, 0.0, 1.0)

        return self.u_cmd

    def track_output_limit(
        self,
        u_max: float,
        kp: float,
        ki: float,
        dt_min: float,
    ) -> float:
        """Back-calculate the integral toward a known upper limit below 1.

        The limit is `u_max` (max_on_percent in linear space). The excess of
        this tick's PI request over it drains the integral with Tt = Ti = Kp/Ki,
        down to zero at most: an excess carried by the proportional term alone
        does not wind the integral in the opposite direction. The [0, 1]
        saturation stays with conditional integration. Only the integral
        moves: u_i keeps the decomposition that produced the command.
        Returns the tracked excess (<= 0).
        """
        self.last_aw_du = 0.0
        if dt_min <= 0.0 or not self.last_i_mode.startswith(_TRACKED_I_MODES):
            return 0.0
        requested = clamp(self.u_ff + self.u_pi, 0.0, 1.0)
        du = min(requested, u_max) - requested
        if du >= 0.0:
            return 0.0
        self._back_calculate(du, kp, ki, dt_min)
        self.last_aw_du = du
        return du

    def _back_calculate(self, du: float, kp: float, ki: float, dt_min: float) -> None:
        """Move the integral by beta * du / Ki toward zero only, never across it."""
        ki_eff = max(ki, KI_MIN)
        tt_min = max(kp, 1e-6) / ki_eff
        beta = dt_min / max(tt_min, dt_min)
        delta = beta * du / ki_eff
        if self.integral * delta >= 0.0:
            return
        integral = self.integral + delta
        self.integral = 0.0 if integral * self.integral < 0.0 else integral

    def scale_power(self, factor: float) -> None:
        """The command is expressed in a unit ``factor`` times larger: the integral (whose term, with the gain
        recalculated at the next calculation, is kept bumpless) and the previous commands follow."""
        self.integral *= factor
        self.u_prev *= factor
        self.u_hold *= factor

    def transfer_gains(self, old_ki: float, new_ki: float, name: str) -> None:
        """Bumpless change of Ki: the integral is rescaled so that Ki * I does not move.

        Any change is rescaled: with Ki above its floor the near-band taper moves it by small steps, and a threshold
        would let Ki * I drift during holds. A change of Kp is not moved into the integral (the proportional term
        acts on the error as usual).
        """
        if old_ki > 0.0 and new_ki > 0.0 and old_ki != new_ki:
            self.integral = self.integral * (old_ki / new_ki)
            _LOGGER.debug("%s - Ki changed from %.5f to %.5f, rescaled integral to %.4f for bumpless gain transfer",
                          name, old_ki, new_ki, self.integral)

    def absorb_feedforward_step(self, *, ki: float, delta_ff: float) -> float:
        """Move a feed-forward step into the integral so that FF + I does not jump.

        I <- I - delta_ff / Ki, within the integral limits (+-2 / Ki); the
        integral may cross zero. Returns
        the power actually moved (equal to delta_ff unless a limit bounds it).
        """
        if not isfinite(float(delta_ff)) or abs(float(delta_ff)) <= 1e-12:
            return 0.0
        ki_value = max(float(ki), KI_MIN)
        i_max = 2.0 / ki_value
        old = self.integral
        self.integral = clamp(old - float(delta_ff) / ki_value, -i_max, i_max)
        return (old - self.integral) * ki_value

    def finalize_cycle(
        self,
        u_limited: float,
        u_applied: float,
    ) -> None:
        """Record the latest output without committing u_prev."""
        self.u_applied = u_applied
        self.u_limited = u_limited
