"""
Learning Window Manager for Smart-PI.

Manages multi-cycle learning window state and accumulation for the a/b estimator.
"""
from __future__ import annotations

import logging
from datetime import datetime
from typing import TYPE_CHECKING, Any, Callable, Optional

from .const import (
    AB_SETTLE_ACTIVE_CAP_FRAC,
    AB_B_MIN_PASSIVE_GRADIENT_C,
    AB_B_OUTDOOR_TARGET_MARGIN_C,
    DELTA_MIN,
    DT_MAX_MIN,
    RESPONSE_LAG_MODEL_CHANGE_REL,
    RESPONSE_LAG_U_TOL,
    U_CV_MAX,
    U_CV_MIN_MEAN,
    U_OFF_MAX,
    U_ON_MIN,
    clamp,
)
from .ab_window_balance import ABWindowBalance
from .learning_outcomes import LearningOutcomes
from .measure_event import MODE_HEAT, MeasureEventDetector
from .power_steps import PowerSteps
from .response_model import delivered_fraction
from .temperature_history import TemperatureHistory
from .timestamp_utils import monotonic_to_wall_ts, wall_to_monotonic_ts

# Two observed intervals are contiguous within this tolerance (s).
_CONTIGUITY_TOL_S = 1.0
# Changes of the delivery (heating unavailable on/off) an active window with a delivery pause must see: three changes
# hold one full on/off cycle of the heating-unavailable entity, whatever state the window starts in.
HEAT_CYCLE_CHANGES = 3

if TYPE_CHECKING:
    from .ab_estimator import ABEstimator
    from .governance import SmartPIGovernance
    from .response_model import ResponseModel
    from ..hvac_mode import VThermHvacMode

_LOGGER = logging.getLogger(__name__)

# Power model not yet compared since a load: the first one is taken without recomputing the a collection.
_UNSET = object()


class LearningWindowManager:
    """
    Manages multi-cycle learning window state and accumulation.
    
    The learning window accumulates temperature and power data over multiple
    cycles to provide robust estimates for the a/b thermal model parameters.
    """

    def __init__(self, name: str, temperatures: "TemperatureHistory | None" = None):
        """Initialize the learning window manager.
        
        Args:
            name: Entity name for logging purposes.
            temperatures: The room temperature history the window slopes read (smartpi/temperature_history.py), an
                empty one when not given.
        """
        self._name = name
        self.temperatures = temperatures if temperatures is not None else TemperatureHistory()
        self._set_power_scale(1.0)
        
        # Learning window state (multi-cycle learning)
        self._active: bool = False
        self._start_ts: float | None = None
        self._T_int_start: float = 0.0
        self._T_ext_start: float = 0.0
        self._u_int: float = 0.0
        # Delivered power integral (applied power filtered by the response lag)
        self._uf_int: float = 0.0
        self._t_int_s: float = 0.0
        self._u_first: float | None = None
        # Time of the window during which the emitter delivered nothing of the command (heating unavailable)
        self._paused_s: float = 0.0
        # Changes of that pause seen inside the window, and the pause state of the last interval (None: not yet seen)
        self._heat_changes: int = 0
        self._paused_last: bool | None = None

        # Time spent sliding the window start, summed over the window life:
        # ticks in the expected direction do not clear it.
        self._sliding_elapsed_s: float = 0.0
        # End of the observed data of a window interrupted by an observation
        # gap: the window closes on its data up to this time.
        self._close_at: float | None = None

        # Power variance tracking (Welford online algorithm)
        self._u_count: int = 0
        self._u_mean: float = 0.0
        self._u_m2: float = 0.0      # Sum of squared differences from the mean

        # Learning start timestamp
        self._learning_start_date: Optional[datetime] = datetime.now()

        # Skip learning cycles after resume from interruption
        self._learning_resume_ts: Optional[float] = None

        # Track last published extending method to suppress duplicate messages
        self._last_extend_method: str = ""

        # Integral balance pools fed by windows closed without a robust slope.
        # A window reset during update() closes its segment into the pools;
        # an external reset discards it.
        self._balance = ABWindowBalance(name)
        self._updating: bool = False
        # A window timeout only bounds the OLS slope: the balance segment
        # carries over into the next window until a gate closes it.
        self._balance_carry: bool = False
        # Sliding-period counts of window outcomes for diagnostics.
        self._outcomes = LearningOutcomes()
        # Power steps: episodes, delivered power and settling gates.
        self._steps = PowerSteps(name)
        # Response model (smartpi/response_model.py) that the windows read, given by LearningStart.
        self.response_model: "ResponseModel | None" = None
        # The learning stage of a mode stopped waiting for its readings (smartpi/learning_start.py): its windows open
        # without a response model. None: never.
        self.stage_overdue: "Callable[[Any], bool] | None" = None
        # Detector of the measurement events (smartpi/measure_event.py): it feeds the readers of the events.
        self._events = MeasureEventDetector(name)
        # (theta, tau_e) of the power model of the collected a measurements, None without a model.
        self._power_model: object = None
        # End of the last observed interval (contiguity of the observations).
        self._last_update_now: float | None = None
        # Window saved before a restart (wall-clock times), resumed only when
        # the restart is bridged (resume_after_restart).
        self._restart_window: dict | None = None

    # --------------------------------------------------------------------------
    # Properties for diagnostic access
    # --------------------------------------------------------------------------
    
    @property
    def active(self) -> bool:
        """Return True if a learning window is currently active."""
        return self._active

    @property
    def start_ts(self) -> float | None:
        """Return the monotonic timestamp when the current window started."""
        return self._start_ts

    @property
    def T_int_start(self) -> float:
        """Return the indoor temperature at window start."""
        return self._T_int_start

    @property
    def T_ext_start(self) -> float:
        """Return the outdoor temperature at window start."""
        return self._T_ext_start

    @property
    def u_int(self) -> float:
        """Return the accumulated power integral (u * dt)."""
        return self._u_int

    @property
    def t_int_s(self) -> float:
        """Return the accumulated time integral in seconds."""
        return self._t_int_s

    @property
    def u_first(self) -> float | None:
        """Return the first power value in the window (for consistency check)."""
        return self._u_first

    @property
    def learning_start_date(self) -> Optional[datetime]:
        """Return the wall-clock date when learning started."""
        return self._learning_start_date

    @property
    def balance(self) -> ABWindowBalance:
        """Return the integral balance pools (diagnostics)."""
        return self._balance

    @property
    def power_steps(self) -> PowerSteps:
        """Return the power steps of the learning."""
        return self._steps

    def model(self, hvac_mode: "VThermHvacMode | None") -> dict | None:
        """Published response model of ``hvac_mode`` (``ResponseModel.values``), None without one."""
        if self.response_model is None or hvac_mode is None:
            return None
        return self.response_model.values(str(hvac_mode))

    def settle_power_model(self, estimator: Any, hvac_mode: "VThermHvacMode | None") -> None:
        """Tell ``estimator`` whether the delivered power model is settled, and publish ``a`` from its collected
        measurements once it is (at each learning update and at a load, so the learning stage never ends with an
        unpublished ``a``)."""
        estimator.a_model_ready = self.a_model_ready(hvac_mode)
        publish = getattr(estimator, "publish_collected_a", None)
        if callable(publish):
            from ..hvac_mode import VThermHvacMode_COOL

            publish(-1.0 if hvac_mode == VThermHvacMode_COOL else 1.0)

    def a_model_ready(self, hvac_mode: "VThermHvacMode | None") -> bool:
        """Whether the delivered power model of the a learning is settled: the response model of the mode is
        published, or RESPONSE_LAG_RESOLVE_EPISODES heating phases have ended without it (the applied power is
        used)."""
        return self.model(hvac_mode) is not None or self._steps.phases_resolve

    @property
    def events(self) -> MeasureEventDetector:
        """Return the detector of the measurement events."""
        return self._events

    def outcomes_summary(self, now: float) -> dict[str, list[list]]:
        """Return the most frequent window outcomes of the sliding period."""
        return self._outcomes.summary(now)

    @property
    def learning_resume_ts(self) -> Optional[float]:
        """Return the monotonic timestamp for learning resume cooldown."""
        return self._learning_resume_ts

    # --------------------------------------------------------------------------
    # State management methods
    # --------------------------------------------------------------------------

    def reset(self) -> None:
        """Reset the multi-cycle learning window state."""
        self._active = False
        self._start_ts = None
        self._u_int = 0.0
        self._uf_int = 0.0
        self._t_int_s = 0.0
        self._u_first = None
        self._paused_s = 0.0
        self._heat_changes = 0
        self._paused_last = None
        self._u_count = 0
        self._u_mean = 0.0
        self._u_m2 = 0.0
        self._last_extend_method = ""
        self._sliding_elapsed_s = 0.0
        self._close_at = None
        if not self._updating:
            self._balance.discard()

    def reset_all(self) -> None:
        """Reset all learning window state including timestamps."""
        self.reset()
        self._balance.clear()
        self._outcomes.clear()
        self._steps.clear()
        self._events.clear()
        self._power_model = None
        self._last_update_now = None
        self._T_int_start = 0.0
        self._T_ext_start = 0.0
        self._learning_start_date = datetime.now()
        self._learning_resume_ts = None
        self._restart_window = None

    def clear_power_stores(self) -> None:
        """Forget what the learning holds in the power of the command, which is short-lived: the window in progress and
        its accumulators (the one saved before a restart too), the balance pools, the command history of the power steps
        and the phase of the event detector. What was learned (episodes, readings, measurements) stays."""
        self.reset()
        self._balance.clear()
        self._steps.clear_runtime()
        self._events.clear()
        self._restart_window = None

    def set_learning_resume_ts(self, ts: Optional[float]) -> None:
        """Set the learning resume timestamp for cooldown after interruption.
        
        Args:
            ts: Monotonic timestamp until which learning should be paused.
        """
        self._learning_resume_ts = ts

    # --------------------------------------------------------------------------
    # Power variance tracking (Welford online algorithm)
    # --------------------------------------------------------------------------

    def _update_u_stats(self, u: float) -> None:
        """Update running mean/variance of u using Welford's online algorithm."""
        self._u_count += 1
        delta = u - self._u_mean
        self._u_mean += delta / self._u_count
        delta2 = u - self._u_mean
        self._u_m2 += delta * delta2

    @property
    def _u_std(self) -> float:
        """Return current standard deviation of u in the window."""
        if self._u_count < 2:
            return 0.0
        return (self._u_m2 / (self._u_count - 1)) ** 0.5

    @property
    def _u_cv(self) -> float:
        """Return coefficient of variation of u in the window.

        It is 0 while the window mean power is below U_CV_MIN_MEAN, so power
        returning in an OFF window is not seen until the mean reaches it.
        """
        if self._u_mean < U_CV_MIN_MEAN:
            return 0.0  # Mean too low, CV not meaningful
        return self._u_std / self._u_mean

    # --------------------------------------------------------------------------
    # Persistence methods
    # --------------------------------------------------------------------------

    def load_state(self, state: dict) -> None:
        """Load state from persistence dict.
        
        Args:
            state: Dictionary containing persisted state.
        """
        if not state:
            return

        # Parse learning start date from ISO string
        start_date_str = state.get("learning_start_date")
        if start_date_str:
            try:
                self._learning_start_date = datetime.fromisoformat(start_date_str)
            except (ValueError, TypeError):
                self._learning_start_date = datetime.now()
        else:
            self._learning_start_date = datetime.now()
            
        # The learning_resume_ts must NOT survive a restart: _startup_grace_period in
        # prop_algo_smartpi handles the post-boot freeze for one cycle. Restoring a stale
        # value (e.g., 20-min OFF-resume) would block learning for the full duration.
        self._learning_resume_ts = None
        # A state saved before the power steps holds them under the former key.
        self._steps.load_state(state.get("power_steps", state.get("response_lag")))
        self._power_model = _UNSET
        self._events.clear()
        restart = state.get("event_restart")
        if restart is None and isinstance(state.get("heating_balance"), dict):
            restart = state["heating_balance"].get("restart")   # saved by a version with the heating balance
        self._events.load_context(restart)
        window = state.get("window")
        self._restart_window = dict(window) if isinstance(window, dict) else None

    def _event_restart(self) -> dict | None:
        """The heating phase or rest of the event detector to resume after a restart (heating mode), None without."""
        context = self._events.restart_context()
        if context is None or context["mode"] != MODE_HEAT:
            return None
        return self._events.save_context(context)

    def _window_state(self) -> dict | None:
        """Window in progress and end of the last observed interval, in wall-clock time."""
        if self._restart_window is not None:
            # Saved again before the restart was decided: keep the first stop's window.
            return dict(self._restart_window)
        if self._last_update_now is None:
            return None
        return {
            "last_update_wall": monotonic_to_wall_ts(self._last_update_now),
            "active": self._active,
            "start_wall": monotonic_to_wall_ts(self._start_ts),
            "T_int_start": self._T_int_start,
            "T_ext_start": self._T_ext_start,
            "u_int": self._u_int,
            "uf_int": self._uf_int,
            "t_int_s": self._t_int_s,
            "u_first": self._u_first,
            "sliding_elapsed_s": self._sliding_elapsed_s,
            "close_at_wall": monotonic_to_wall_ts(self._close_at),
            "u_count": self._u_count,
            "u_mean": self._u_mean,
            "u_m2": self._u_m2,
            "last_extend_method": self._last_extend_method,
            **({"paused_s": self._paused_s} if self._paused_s else {}),
            **({"heat_changes": self._heat_changes} if self._heat_changes else {}),
        }

    def resume_after_restart(self, bridged: bool) -> None:
        """Apply the restart decision to the window and the power steps saved before the stop.

        Bridged: the window in progress resumes with its accumulators, and the
        first update after the restart, which spans the stop, keeps it
        contiguous. Its balance segment starts again at the restart. Otherwise
        nothing is resumed (as a window cleared at startup).
        """
        self._steps.resolve_restart(bridged)
        self._events.resolve_restart(bridged)
        saved, self._restart_window = self._restart_window, None
        if not bridged or not saved:
            return
        last = wall_to_monotonic_ts(saved.get("last_update_wall"))
        if last is None:
            return
        try:
            active = bool(saved.get("active"))
            start = wall_to_monotonic_ts(saved.get("start_wall"))
            values = {
                key: float(saved.get(key) or 0.0)
                for key in ("T_int_start", "T_ext_start", "u_int", "uf_int", "t_int_s",
                            "sliding_elapsed_s", "u_mean", "u_m2", "paused_s")
            }
            u_first = saved.get("u_first")
            u_first = None if u_first is None else float(u_first)
            u_count = int(saved.get("u_count") or 0)
            heat_changes = int(saved.get("heat_changes") or 0)
        except (TypeError, ValueError):
            return
        self._last_update_now = last
        if not active or start is None:
            return
        self._active = True
        self._start_ts = start
        self._T_int_start = values["T_int_start"]
        self._T_ext_start = values["T_ext_start"]
        self._u_int = values["u_int"]
        self._uf_int = values["uf_int"]
        self._t_int_s = values["t_int_s"]
        self._u_first = u_first
        self._paused_s = values["paused_s"]
        self._heat_changes = heat_changes
        self._sliding_elapsed_s = values["sliding_elapsed_s"]
        self._close_at = wall_to_monotonic_ts(saved.get("close_at_wall"))
        self._u_count = u_count
        self._u_mean = values["u_mean"]
        self._u_m2 = values["u_m2"]
        self._last_extend_method = str(saved.get("last_extend_method") or "")

    def save_state(self) -> dict:
        """Save state to persistence dict.
        
        Returns:
            Dictionary containing the current state.
        """
        return {
            "learning_start_date": (
                self._learning_start_date.isoformat() 
                if self._learning_start_date else None
            ),
            "power_steps": self._steps.save_state(),
            "event_restart": self._event_restart(),
            "window": self._window_state(),
        }

    # --------------------------------------------------------------------------
    # Learning window update method
    # --------------------------------------------------------------------------

    def update(
        self,
        dt_min: float,
        current_temp: float,
        ext_temp: float,
        u_active: float,
        estimator: "ABEstimator",
        governance: "SmartPIGovernance",
        now: float,
        is_calibrating: bool = False,
        is_hysteresis: bool = False,
        hvac_mode: "VThermHvacMode | None" = None,
        target_temp: float | None = None,
        a_learning_allowed: bool = True,
        a_learning_block_reason: str | None = None,
        raw_temp: float | None = None,
        min_active_window_min: float = 0.0,
        power_scale: float = 1.0,
        u_delivered: float | None = None,
    ) -> None:
        """Update the learning window, then pool a window closed by this update. ``power_scale`` is the power of the
        full command (smartpi/water_curve.py): the power classes of a window (``U_ON_MIN``, ``U_OFF_MAX``) are shares of
        it. ``u_delivered``: the power the emitter delivered over the interval (``u_active`` when not given), 0 while
        the heating is unavailable, scaled by the water ratio of a warming supply (smartpi/learning_block.py). The power
        steps and the measurement events follow the delivered power; the window classes, its power checks and its early
        submit rules read the command, as they read the duty of a switch through its on/off cycles, and a is referred to
        the delivered power averaged over the window."""
        self._set_power_scale(power_scale)
        u_delivered = u_active if u_delivered is None else u_delivered
        model = self.model(hvac_mode)
        if dt_min > 0:
            self._close_window_at_gap(now, dt_min * 60.0)
            self._last_update_now = now
            self._steps.observe(
                now=now,
                dt_s=dt_min * 60.0,
                u=clamp(u_delivered, 0.0, 1.0),
                hvac_mode=hvac_mode,
                model=model,
            )
            self._events.observe(
                now=now,
                dt_s=dt_min * 60.0,
                u=clamp(u_delivered, 0.0, 1.0),
                hvac_mode=hvac_mode,
                tin_history=self.temperatures.raw,
                context=(
                    "calibration" if is_calibrating
                    else "bootstrap" if is_hysteresis
                    else "regulation"
                ),
                ext=ext_temp,
            )
            self._follow_power_model(estimator, model, hvac_mode)
        self.settle_power_model(estimator, hvac_mode)
        was_active = self._active
        window_param = (
            "b" if self._u_first is not None and self._u_first < self._u_off_max else "a"
        )
        self._updating = True
        try:
            self._update_window(
                dt_min,
                current_temp,
                ext_temp,
                u_active,
                estimator,
                governance,
                now,
                model,
                is_hysteresis=is_hysteresis,
                hvac_mode=hvac_mode,
                target_temp=target_temp,
                a_learning_allowed=a_learning_allowed,
                a_learning_block_reason=a_learning_block_reason,
                raw_temp=raw_temp,
                min_active_window_min=self._bootstrap_active_window_min(
                    min_active_window_min, is_hysteresis
                ),
                paused=u_delivered <= 0.0 < u_active,
            )
        finally:
            self._updating = False
        carry, self._balance_carry = self._balance_carry, False
        if was_active and not self._active:
            self._outcomes.record(now, window_param, estimator.learn_last_reason)
        if self._balance.is_open and not self._active and not carry:
            pooled = self._balance.close(
                now=now,
                hvac_mode=hvac_mode,
                target_temp=target_temp,
                estimator=estimator,
                power_scale=self._power_scale,
            )
            if pooled is not None:
                param, submitted = pooled
                self._outcomes.record(
                    now,
                    param,
                    f"pool: {estimator.learn_last_reason}"
                    if submitted
                    else "pool: segment added",
                )

    def _set_power_scale(self, power_scale: float) -> None:
        """The power of the full command and the window power classes that follow from it."""
        self._power_scale = power_scale
        self._u_on_min = U_ON_MIN * power_scale
        self._u_off_max = U_OFF_MAX * power_scale

    def _short_of_heat_cycle(self) -> bool:
        """An active window during which the emitter delivered nothing for a while (heating unavailable) spans at least
        one full on/off cycle of the heating-unavailable entity (``HEAT_CYCLE_CHANGES`` changes inside it), as an active
        window spans a cycle of a switch: the delivered power averaged over a shorter one depends on where it falls in
        the cycle. Like the switch cycle, the cycle is set by the entity, not by the temperature data."""
        return self._paused_s > 0.0 and self._heat_changes < HEAT_CYCLE_CHANGES

    def _bootstrap_active_window_min(self, min_active_window_min: float, is_hysteresis: bool) -> float:
        """Minimum active window duration (min), capped by the bootstrap heating phases.

        In the bootstrap the heater runs at full power between the hysteresis
        thresholds, so a heating phase may be shorter than one PWM cycle. The
        minimum then falls to half the median heating phase, measured on the
        previous phases (fixed before the data of the window, as the cycle).
        """
        if not is_hysteresis:
            return min_active_window_min
        episode_s = self._steps.episode_median_s
        if episode_s is None:
            return min_active_window_min
        return min(min_active_window_min, AB_SETTLE_ACTIVE_CAP_FRAC * episode_s / 60.0)

    def _close_window_at_gap(self, now: float, dt_s: float) -> None:
        """Close a window at its last observation when the intervals are not contiguous.

        calculate() does not feed the learning during a heating guard cut and
        an interval is capped at one cycle: across such a gap the power and the
        temperature are unobserved. The window is submitted on its data up to
        the last observation when its slope is robust there (as on a power
        change), else abandoned; it never extends across the gap.
        """
        if (
            self._last_update_now is None
            or now - dt_s <= self._last_update_now + _CONTIGUITY_TOL_S
        ):
            return
        if self._active:
            self._close_at = self._last_update_now
            return
        # A balance segment carried over a window timeout spans the gap.
        self._balance_carry = False
        self._balance.discard()

    def _follow_power_model(
        self,
        estimator: "ABEstimator",
        model: dict | None,
        hvac_mode: "VThermHvacMode | None",
    ) -> None:
        """Recompute the b measurements and the a collection of the learning stage when the response model changes.

        The b measurements of the mode take the delivered power of their window recomputed from the command history
        (those it no longer covers keep theirs), then the a collection is recomputed. The model of a blank start is
        published before the first window of the stage, so its first publication finds nothing to recompute there.
        """
        current = None if model is None else (model["theta_s"], model["tau_e_s"])
        previous = self._power_model
        if previous is _UNSET:
            self._power_model = current
            return
        changed = (previous is None) != (current is None) or (
            previous is not None
            and current is not None
            and max(abs(sum(current) - sum(previous)), abs(current[0] - previous[0]))
            > RESPONSE_LAG_MODEL_CHANGE_REL * max(sum(previous), 1e-9)
        )
        if not changed:
            return
        self._power_model = current
        from ..hvac_mode import VThermHvacMode_COOL

        mode_sign = -1.0 if hvac_mode == VThermHvacMode_COOL else 1.0
        replay_b = getattr(estimator, "replay_b_power", None)
        if callable(replay_b) and replay_b(
            lambda window: self._steps.window_power(model, *window), mode_sign
        ) is True:
            _LOGGER.debug(
                "%s - b measurements recomputed: response model %s -> %s",
                self._name, previous, current,
            )
        replay = getattr(estimator, "replay_a_power", None)
        if not callable(replay):
            return
        settle = self._steps.active_settle_s(model)

        def power_of(geometry: tuple[float, float, float]) -> float | None:
            # Only windows that the settling gate would have admitted are
            # recomputed: their correction is small whatever the shape of the
            # response, unlike the one of a window within the transient.
            u_applied, start_s, duration_s = geometry
            if settle is not None and start_s < settle:
                return None
            return u_applied * delivered_fraction(start_s, duration_s, model)

        if replay(power_of, mode_sign, "replay: response model changed") is True:
            _LOGGER.debug(
                "%s - a collection recomputed: response model %s -> %s",
                self._name, previous, current,
            )

    def _power_geometry(self, u_applied: float) -> tuple[float, float, float] | None:
        """Window power geometry within a constant-power episode, or None."""
        ep_start = self._steps.episode_start
        ep_power = self._steps.episode_power
        if (
            ep_start is None
            or ep_power is None
            or self._start_ts is None
            or self._start_ts < ep_start
            or abs(u_applied - ep_power) > RESPONSE_LAG_U_TOL
        ):
            return None
        return (u_applied, self._start_ts - ep_start, self._t_int_s)

    def _update_window(
        self,
        dt_min: float,
        current_temp: float,
        ext_temp: float,
        u_active: float,
        estimator: "ABEstimator",
        governance: "SmartPIGovernance",
        now: float,
        model: dict | None,
        is_hysteresis: bool = False,
        hvac_mode: "VThermHvacMode | None" = None,
        target_temp: float | None = None,
        a_learning_allowed: bool = True,
        a_learning_block_reason: str | None = None,
        raw_temp: float | None = None,
        min_active_window_min: float = 0.0,
        paused: bool = False,
    ) -> None:
        """
        Update learning window and submit to estimator if conditions met.
        
        Args:
            dt_min: Elapsed time in minutes since last update.
            current_temp: Current indoor temperature.
            ext_temp: Current outdoor temperature.
            u_active: Power applied during this interval (0..1).
            estimator: The ABEstimator instance for learning submission.
            governance: The SmartPIGovernance instance for regime decisions.
            now: Current monotonic time.
            model: Published response model of the mode, None without one.
            is_hysteresis: True during the learning stage.
            hvac_mode: Current HVAC mode.
            target_temp: Current target temperature.
            a_learning_allowed: Whether ON/A learning is eligible.
            a_learning_block_reason: Diagnostic reason when ON/A learning is blocked.
            raw_temp: Raw measured indoor temperature for the integral balance
                (defaults to current_temp).
            paused: The emitter delivered nothing of the command over this
                interval (heating unavailable).
        """
        # Import here to avoid circular imports at module level
        from .governance import GovernanceDecision
        from .ab_estimator import ABEstimator
        from ..hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
        
        if dt_min <= 0:
            return

        dt_s = dt_min * 60.0

        # Setpoint changes do not reset an active window by themselves: the
        # ON/A gate below closes a window that started ON (u_first > U_ON_MIN, scaled)
        # on the observation where the setpoint changes.
        # A power change closes a window through the power CV check (which
        # acts only once the window mean power reaches U_CV_MIN_MEAN), a power
        # start closes a passive window at once, and a governance regime
        # transition within the cycle closes either.

        # --- Governance gate (thermal domain: a/b learning) ---
        gov_decision, gov_reason = governance.decide_update(
            'thermal', self._learning_resume_ts, now
        )
        if gov_decision in (GovernanceDecision.HARD_FREEZE, GovernanceDecision.FREEZE):
            estimator.learn_skip_count += 1
            estimator.learn_last_reason = f"skip: governance ({gov_reason.value})"
            if self._active:
                self.reset()
            return

        # This gate only protects ON/A learning from contaminated setpoint
        # transients. OFF/B learning must continue through the normal guards.
        blocked_a_window = (
            self._active and self._u_first is not None and self._u_first > self._u_on_min
        )
        blocked_a_start = not self._active and u_active > self._u_on_min
        if not a_learning_allowed and (blocked_a_window or blocked_a_start):
            estimator.learn_skip_count += 1
            estimator.learn_last_reason = (
                a_learning_block_reason or "skip: setpoint transient"
            )
            self.reset()
            return

        # --- Learning stage: no window before the response model of the mode ---
        # (provisional allowed): the settling gates and the delivered power read it.
        if is_hysteresis and model is None and not (self.stage_overdue is not None and self.stage_overdue(hvac_mode)):
            estimator.learn_skip_count += 1
            estimator.learn_last_reason = "skip: learning stage - response model not yet published"
            if self._active:
                self.reset()
            return

        # --- Interruption / Resume Check ---
        if self._learning_resume_ts:
            if now < self._learning_resume_ts:
                estimator.learn_skip_count += 1
                estimator.learn_last_reason = "skip: resume cool-down"
                self.reset()
                return
            else:
                self._learning_resume_ts = None

        # --- Validation: external temperature required ---
        if ext_temp is None:
            estimator.learn_skip_count += 1
            estimator.learn_last_reason = "skip: no external temp"
            self.reset()
            return

        # --- Learning Window Accumulation ---
        early_submit = False
        if not self._active:
            # The slope settles after a power step: the window starts once the
            # response transient has decayed (waits of the response model).
            proposed_start_ts = now - dt_s
            settle_end = None
            settle_param = ""
            if u_active > self._u_on_min:
                settle_end, settle_param = self._steps.active_gate_end(model), "a"
            elif u_active < self._u_off_max:
                settle_end, settle_param = self._steps.passive_gate_end(model), "b"
            if settle_end is not None and proposed_start_ts < settle_end:
                proposed_start_ts = settle_end

            # A start still in the future: the response transient has not
            # decayed yet — emit a single skip and wait.
            if proposed_start_ts >= now:
                estimator.learn_skip_count += 1
                estimator.learn_last_reason = f"skip: response transient ({settle_param})"
                return

            # OK to start window (possibly at the end of the settling wait)
            self._active = True
            self._start_ts = proposed_start_ts
            self._T_int_start = current_temp
            self._T_ext_start = ext_temp
            self._u_int = 0.0
            self._uf_int = 0.0
            self._t_int_s = 0.0
            self._u_first = u_active
            self._sliding_elapsed_s = 0.0
            self._heat_changes, self._paused_last = 0, None
            # Initialize power variance tracking and record first sample
            self._u_count = 0
            self._u_mean = 0.0
            self._u_m2 = 0.0
            self._update_u_stats(u_active)
        else:
            # Check power consistency via coefficient of variation (Welford)
            cv = self._u_cv
            close_at = self._close_at
            # A power start ends a passive window: its data stop at the step
            # (the heating reaches the room after the dead time).
            power_step = self._u_first < self._u_off_max and u_active > self._u_off_max
            if close_at is not None or cv > U_CV_MAX or power_step:
                # Regime change or observation gap: window must close now.
                # Try OLS slope on collected samples before deciding to submit or abandon.
                u_eff_win = self._u_int / max(self._t_int_s, 1e-9)
                trim_frac = 0.10 if u_eff_win < self._u_off_max else 0.0
                early_samples = [
                    p for p in self.temperatures.raw
                    if p[0] >= self._start_ts and (close_at is None or p[0] <= close_at)
                ]
                slope_early, method_early, _ = ABEstimator.robust_dTdt_per_min(
                    early_samples, trim_start_frac=trim_frac
                )
                delta_T_early = abs(self._T_int_start - self._T_ext_start)
                # The duration of an active window is set before its data: a
                # stop as soon as a short window looks significant favours
                # the steepest noisy slopes (optional stopping).
                if (
                    slope_early is not None
                    and u_eff_win > self._u_on_min
                    and self._t_int_s < min_active_window_min * 60.0
                ):
                    slope_early, method_early = None, "active_window_shorter_than_cycle"
                elif slope_early is not None and u_eff_win > self._u_on_min and self._short_of_heat_cycle():
                    slope_early, method_early = None, "active_window_shorter_than_heating_cycle"
                if slope_early is not None and delta_T_early >= DELTA_MIN:
                    _LOGGER.debug(
                        "%s - power CV %.2f > %.2f: early submit via slope (%.0fs)",
                        self._name, cv, U_CV_MAX, self._t_int_s,
                    )
                    early_submit = True
                    slope_val, method = slope_early, method_early
                else:
                    estimator.learn_skip_count += 1
                    estimator.learn_last_reason = (
                        f"skip: observation gap ({method_early})"
                        if close_at is not None
                        else f"skip: power step ({method_early})"
                        if power_step
                        else f"skip: power instability (CV={cv:.2f}, {method_early})"
                    )
                    self.reset()
                    return
            else:
                early_submit = False

        # An early submit uses the already-accumulated data and does not add the
        # transition tick.
        # End of the accumulated data: this observation, or the last one before an early submit.
        data_end = now if not early_submit else close_at if close_at is not None else now - dt_s
        if not early_submit:
            # Accumulate current sample into power stats and energy integral
            self._update_u_stats(u_active)
            self._u_int += clamp(u_active, 0.0, 1.0) * dt_s
            delivered = clamp(self._steps.interval_mean_power, 0.0, 1.0)
            self._uf_int += delivered * dt_s
            # The balance pools refer active windows to the delivered power and
            # keep the applied power of passive ones (their classification is
            # unchanged); the OLS b counts the residual delivered power.
            pool_u = (
                delivered
                if self._u_first is not None and self._u_first > self._u_on_min
                else clamp(u_active, 0.0, 1.0)
            )
            self._t_int_s += dt_s
            if paused:
                self._paused_s += dt_s
            if self._paused_last is not None and paused != self._paused_last:
                self._heat_changes += 1
            self._paused_last = paused

            # Current Window Stats
            window_dt_min = self._t_int_s / 60.0

            dT = current_temp - self._T_int_start
            delta_T = self._T_int_start - self._T_ext_start

            # Calculate preliminary u_eff for direction check
            if self._t_int_s > 0.0:
                u_eff_pre = self._u_int / self._t_int_s
            else:
                u_eff_pre = 0.0

            # --- Extension Checks ---
            if abs(delta_T) < DELTA_MIN:
                self.reset()
                estimator.learn_last_reason = "skip: delta too small"
                return

            # --- Sliding start: discard data while slope direction is wrong ---
            # Work in an oriented temperature space where positive means that
            # active HVAC power moves the room in the requested direction.
            oriented_dT = -dT if hvac_mode == VThermHvacMode_COOL else dT

            # B (OFF): temperature still follows the previous active response.
            # A (ON): temperature still follows the passive response after start.
            # Slide the window anchor forward instead of resetting: this keeps the window
            # open while ensuring tin_history[start_ts:] only captures post-anomaly data.
            b_wrong_dir = (u_eff_pre < self._u_off_max and oriented_dT > 0)
            a_wrong_dir = (u_eff_pre > self._u_on_min and oriented_dT < 0)
            if b_wrong_dir or a_wrong_dir:
                # Accumulate the sliding duration over the window life (ticks
                # in the expected direction do not clear it). Using a per-tick
                # window_dt_min would reset the timer every slide, making
                # DT_MAX_MIN unreachable when dt_s is small.
                self._sliding_elapsed_s += dt_s
                if self._sliding_elapsed_s < DT_MAX_MIN * 60:
                    self._balance.discard()
                    self._start_ts = now
                    self._T_int_start = current_temp
                    self._T_ext_start = ext_temp
                    self._t_int_s = 0.0
                    self._u_int = 0.0
                    self._uf_int = 0.0
                    self._paused_s = 0.0
                    self._heat_changes, self._paused_last = 0, paused
                    label = (
                        f"B flywheel ({dT:+.2f}°C)"
                        if b_wrong_dir
                        else f"A deadtime ({dT:+.2f}°C)"
                    )
                    estimator.learn_last_reason = f"skip: {label}, sliding start"
                    return
                else:
                    # Cumulative DT_MAX_MIN reached with slope still wrong → abandon
                    self.reset()
                    estimator.learn_last_reason = (
                        "skip: B flywheel timeout" if b_wrong_dir else "skip: A deadtime timeout"
                    )
                    return

            if paused:
                # The balance pools stretches at a constant delivered power: a pause ends the segment collected.
                self._balance.discard()
            else:
                self._balance.observe(
                    now,
                    dt_s,
                    pool_u,
                    current_temp if raw_temp is None else raw_temp,
                    ext_temp,
                )

            # Try slope quality: submit if robust, extend if not, timeout if limit reached.
            # robust_dTdt_per_min enforces its own internal guards (jumps, amplitude, t-test).
            trim_frac = 0.10 if u_eff_pre < self._u_off_max else 0.0
            relevant_samples = [p for p in self.temperatures.raw if p[0] >= self._start_ts]
            slope_val, method, n_samples = ABEstimator.robust_dTdt_per_min(
                relevant_samples, trim_start_frac=trim_frac
            )
            if (
                slope_val is not None
                and u_eff_pre > self._u_on_min
                and window_dt_min < min_active_window_min
            ):
                slope_val, method = None, "active_window_shorter_than_cycle"
            elif slope_val is not None and u_eff_pre > self._u_on_min and self._short_of_heat_cycle():
                slope_val, method = None, "active_window_shorter_than_heating_cycle"
            if slope_val is not None:
                # Slope is robust: proceed to submission with this slope.
                pass
            elif window_dt_min < DT_MAX_MIN:
                # Signal not yet robust: extend window.
                # Only publish on method transition to keep rejection reasons visible.
                if method != self._last_extend_method:
                    estimator.learn_last_reason = (
                        f"extending: slope not robust ({method}, n={n_samples})"
                    )
                    self._last_extend_method = method
                return
            else:
                # Absolute timeout reached with no valid slope: abandon.
                self._balance_carry = True
                self.reset()
                estimator.learn_last_reason = f"skip: window timeout ({method})"
                return

        if self._t_int_s <= 0.0:
            self.reset()
            estimator.learn_last_reason = "skip: window duty invalid"
            return

        # --- Learning Submission ---
        u_eff = self._u_int / self._t_int_s

        # A window can start as passive and become active after power changes.
        # Recheck the effective duty before submission so such a mixed window
        # cannot bypass the transient gate.
        if not a_learning_allowed and u_eff > self._u_on_min:
            estimator.learn_skip_count += 1
            estimator.learn_last_reason = (
                a_learning_block_reason or "skip: setpoint transient"
            )
            self.reset()
            return

        if u_eff < self._u_off_max:
            # OFF Learning
            if hvac_mode == VThermHvacMode_HEAT:
                loss_gradient = self._T_int_start - self._T_ext_start
                if loss_gradient < AB_B_MIN_PASSIVE_GRADIENT_C:
                    estimator.learn_skip_count += 1
                    estimator.learn_last_reason = (
                        "skip: b heat mode - insufficient heat-loss gradient"
                    )
                    self.reset()
                    return

                if (
                    target_temp is not None
                    and self._T_ext_start
                    > target_temp - AB_B_OUTDOOR_TARGET_MARGIN_C
                ):
                    estimator.learn_skip_count += 1
                    estimator.learn_last_reason = (
                        "skip: b heat mode - outdoor too close to target"
                    )
                    self.reset()
                    return
            elif hvac_mode == VThermHvacMode_COOL:
                gain_gradient = self._T_ext_start - self._T_int_start
                if gain_gradient < AB_B_MIN_PASSIVE_GRADIENT_C:
                    estimator.learn_skip_count += 1
                    estimator.learn_last_reason = (
                        "skip: b cool mode - insufficient heat-gain gradient"
                    )
                    self.reset()
                    return

                if (
                    target_temp is not None
                    and self._T_ext_start
                    < target_temp + AB_B_OUTDOOR_TARGET_MARGIN_C
                ):
                    estimator.learn_skip_count += 1
                    estimator.learn_last_reason = (
                        "skip: b cool mode - outdoor too close to target"
                    )
                    self.reset()
                    return

            self._balance.discard()
            estimator.diag_dTdt_method = method
            # The residual heat of the emitter after a cut: b = (a p - slope) / delta T,
            # p the delivered power over the window.
            estimator.learn(
                dT_int_per_min=slope_val,
                u=0.0,
                residual_power=self._uf_int / self._t_int_s,
                power_window=(data_end - self._t_int_s, data_end),
                episode=self._steps.cut_start,
                episode_unobserved=self._steps.cut_unobserved,
                t_int=self._T_int_start,
                t_ext=self._T_ext_start,
                hvac_mode=(
                    VThermHvacMode_COOL
                    if hvac_mode == VThermHvacMode_COOL
                    else VThermHvacMode_HEAT
                ),
                power_scale=self._power_scale,
            )
        elif u_eff > self._u_on_min:
            # ON phase: a is referred to the delivered power, which equals the
            # applied power while the response lag is unknown.
            if self._paused_s > 0.0 and self._uf_int / self._t_int_s < self._u_on_min:
                # Commanded on, but the heating was unavailable for most of the window.
                estimator.learn_skip_count += 1
                estimator.learn_last_reason = "skip: heating unavailable for most of the window"
                self.reset()
                return
            self._balance.discard()
            estimator.diag_dTdt_method = method
            estimator.learn(
                dT_int_per_min=slope_val,
                u=self._uf_int / self._t_int_s,
                power_geometry=self._power_geometry(u_eff),
                power_window=(data_end - self._t_int_s, data_end),
                t_int=self._T_int_start,
                t_ext=self._T_ext_start,
                hvac_mode=(
                    VThermHvacMode_COOL
                    if hvac_mode == VThermHvacMode_COOL
                    else VThermHvacMode_HEAT
                ),
                power_scale=self._power_scale,
            )
        else:
            estimator.learn_last_reason = "skip: low excitation (u mid)"

        self.reset()
