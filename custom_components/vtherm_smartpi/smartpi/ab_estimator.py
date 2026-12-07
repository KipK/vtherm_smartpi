"""
AB Estimator for Smart-PI.
Online robust estimator for thermal model parameters a and b.

Model: dT/dt = a*u - b*(T_int - T_ext)
"""
from __future__ import annotations

import logging
import math
import statistics
from collections import deque
from dataclasses import dataclass
from typing import Callable, Deque, Optional, Tuple

from ..hvac_mode import (
    VThermHvacMode,
    VThermHvacMode_COOL,
    VThermHvacMode_HEAT,
)
from .ab_aggregator import ab_publish
from .ab_drift import (
    DriftCandidate,
    DriftChannelState,
    DriftDecision,
    append_drift_candidate,
    clear_channel_state,
    compute_recenter_virtual_center,
    deserialize_channel_state,
    detect_persistent_drift,
    robust_mad,
    robust_median,
    scale_channel_state,
    serialize_channel_state,
)
from .const import (
    AB_A_SOFT_GATE_MIN_B,
    AB_B_CONVERGENCE_MAD_RATIO,
    AB_B_CONVERGENCE_MIN_BHIST,
    AB_B_CONVERGENCE_MIN_SAMPLES,
    AB_B_CONVERGENCE_RANGE_RATIO,
    AB_HISTORY_SIZE,
    AB_MAD_K,
    AB_MAD_REL_FLOOR,
    AB_MAD_SIGMA_MULT,
    AB_DRIFT_BUFFER_MAXLEN,
    AB_DRIFT_MAX_BUFFER_MAD_FACTOR,
    AB_DRIFT_MAD_FLOOR_ABS,
    AB_DRIFT_MIN_COUNT,
    AB_DRIFT_MIN_SHIFT_FACTOR,
    AB_DRIFT_RECENTER_ALPHA,
    AB_DRIFT_RECENTER_MAX_CYCLES,
    AB_DRIFT_RECENTER_STEP_MAX_FACTOR,
    AB_DRIFT_SEQ_GAP_MAX,
    AB_MIN_SAMPLES_A,
    AB_MIN_SAMPLES_A_CONSISTENT,
    AB_A_CONSISTENT_MAX_REL_MAD,
    AB_MIN_SAMPLES_B,
    AB_VAL_TOLERANCE,
    AB_WMED_ALPHA,
    AB_WMED_PLATEAU_N,
    AB_WMED_R,
    B_EPISODE_DROP_REL,
    B_EPISODE_ID_TOL_S,
    B_STABILITY_MAD_RATIO_MAX,
    DELTA_MIN_OFF,
    DELTA_MIN_ON,
    DT_DERIVATIVE_MIN_ABS,
    OLS_MIN_JUMPS,
    OLS_MIN_SPAN_STEPS,
    OLS_SPAN_MIN_STEP_C,
    OLS_T_MIN,
    U_OFF_MAX,
    U_ON_MIN,
    clamp,
)
from .starting_values import StartingValues
from .timestamp_utils import monotonic_to_wall_ts, wall_to_monotonic_ts

_LOGGER = logging.getLogger(__name__)


def _consistent(values: list[float]) -> bool:
    """Whether enough a measurements agree for an early first publication."""
    if len(values) < AB_MIN_SAMPLES_A_CONSISTENT:
        return False
    med = statistics.median(values)
    if med == 0.0:
        return False
    mad = statistics.median(abs(v - med) for v in values)
    return mad <= AB_A_CONSISTENT_MAX_REL_MAD * abs(med)


def _observation(
    d_t_dt: float,
    delta: float,
    u: float,
    power_geometry: tuple[float, float, float] | None,
    window: tuple[float, float] | None = None,
) -> tuple:
    """Return the stored observation of an a measurement: (dT/dt, delta, delivered power), then the power geometry
    (None when unknown) and the window start and end in monotonic time, both only when the window is known."""
    geometry = None if power_geometry is None else tuple(float(v) for v in power_geometry)
    if window is not None:
        return (d_t_dt, delta, u, geometry) + tuple(float(t) for t in window)
    if geometry is None:
        return (d_t_dt, delta, u)
    return (d_t_dt, delta, u, geometry)


def _a_geometry(obs: tuple) -> tuple[float, float, float] | None:
    """The power geometry of an a observation, None when unknown."""
    return obs[3] if len(obs) > 3 else None


def _a_scaled(obs: tuple, factor: float) -> tuple:
    """An a observation with its delivered power and the applied power of its geometry divided by ``factor``."""
    geometry = _a_geometry(obs)
    scaled = (obs[0], obs[1], obs[2] / factor)
    if len(obs) > 3:
        scaled += (None if geometry is None else (geometry[0] / factor,) + tuple(geometry[1:]),) + obs[4:]
    return scaled


def _a_observation(value: object) -> tuple | None:
    """A saved a observation (dT/dt, delta, delivered power, then the window start and end in wall-clock time when
    known), None when it is not of that shape; the window comes back in monotonic time and a malformed one is dropped."""
    if not isinstance(value, (list, tuple)) or len(value) not in (3, 5):
        return None
    obs = tuple(float(v) for v in value[:3])
    if len(value) == 3:
        return obs
    try:
        wall = tuple(float(t) for t in value[3:])
    except (TypeError, ValueError):
        return obs
    window = tuple(wall_to_monotonic_ts(t) for t in wall)
    if None in window or wall[0] > wall[1]:
        return obs
    return obs + (None,) + window


def _saved_a_observation(obs: tuple) -> list:
    """An a observation as saved state (the power geometry is not kept), its window in wall-clock time."""
    return list(obs[:3]) + [monotonic_to_wall_ts(t) for t in obs[4:]]


def _aligned(observations: Deque[tuple | None], measurements: Deque[float]) -> Deque[tuple | None]:
    """The observations aligned on the measurements: the oldest measurements, added without one, get None."""
    kept = list(observations)[-len(measurements):] if measurements else []
    return deque([None] * (len(measurements) - len(kept)) + kept, maxlen=AB_HISTORY_SIZE)


def _saved_number(state: dict, key: str, default: float) -> float:
    """A saved scalar of the state, ``default`` when it is missing, None, not a number or not finite (a malformed value
    must not make the whole load fail)."""
    try:
        value = float(state.get(key, default))
    except (TypeError, ValueError):
        return default
    return value if math.isfinite(value) else default


def _b_observation(value: object) -> tuple | None:
    """A saved b observation (dT/dt, delta, delivered power, mode sign, then the window start and end in wall-clock time
    when known), None when malformed; the window comes back in monotonic time."""
    if not isinstance(value, (list, tuple)) or len(value) not in (4, 6):
        return None
    try:
        obs = tuple(float(v) for v in value)
    except (TypeError, ValueError):
        return None
    if not all(math.isfinite(v) for v in obs) or obs[1] == 0.0 or obs[3] not in (-1.0, 1.0):
        return None
    window = tuple(wall_to_monotonic_ts(t) for t in obs[4:])
    return obs[:4] if None in window else obs[:4] + window


def _saved_b_observation(obs: tuple) -> list:
    """A b observation as saved state, its window in wall-clock time."""
    return list(obs[:4]) + [monotonic_to_wall_ts(t) for t in obs[4:]]


@dataclass(frozen=True)
class TauReliability:
    """Result of tau (time constant) reliability check."""
    reliable: bool
    tau_min: float  # minutes (min of candidates used)


class ABEstimator:
    """
    Robust Online Estimator for a and b using Continuous approach:

    Model: dT/dt = a*u - b*(T_int - T_ext)

    1. OLS is used for dT/dt calculation over a sliding window.
    2. Median + MAD is used for robust a and b parameter estimation from history.
    """

    def __init__(self, a_init: float = 0.0005, b_init: float = 0.0010):
        self.A_INIT = a_init
        self.B_INIT = b_init

        self.a = a_init
        self.b = b_init
        # Starting values of a and b standing for the learning's own until it has them (smartpi/starting_values.py)
        self.start = StartingValues()
        # True while a calibration is in progress (set by smartpi/learning_start.py): no a measure is taken then
        self.calibrating = False
        self.model_hvac_mode: str | None = None
        self._state_loaded = False
        # Mode-dependent a channel of the HVAC mode that is not active, by mode name, as saved state (see
        # ensure_hvac_mode). Empty for a thermostat that never changes mode.
        self._mode_stash: dict[str, dict] = {}

        # Robust bounds
        self.A_MIN: float = 1e-5
        self.A_MAX: float = 0.5
        self.B_MIN: float = 1e-5
        self.B_MAX: float = 0.05

        # --- Strategy: Median + MAD (Robust) ---
        # Raw measurement history
        self.a_meas_hist: Deque[float] = deque(maxlen=AB_HISTORY_SIZE) # Keep last 31
        self.b_meas_hist: Deque[float] = deque(maxlen=AB_HISTORY_SIZE)
        # Observation (dT/dt, T_int - T_ext, u) behind each a measurement, aligned
        # with a_meas_hist, so that the measurements follow later b updates.
        # None for a measurement restored without its observation. A fourth
        # element, not persisted, holds the power geometry of the window
        # (applied power, start after the power step, duration) when known.
        self._a_obs_hist: Deque[tuple | None] = deque(maxlen=AB_HISTORY_SIZE)
        # Observation (dT/dt, T_int - T_ext, delivered power, mode sign, then the window start and end when known)
        # behind each b measurement, aligned with b_meas_hist, so that the measurements follow later changes of a
        # (residual heat a p of the emitter after a cut) and of the response model (the delivered power of the
        # window). None for a measurement without its observation.
        self._b_obs_hist: Deque[tuple | None] = deque(maxlen=AB_HISTORY_SIZE)
        # Passive episode of the b windows seen last (the start of its power cut): its first two accepted windows
        # [value, observation], and whether its b learning ended. Saved with the state (b_episode).
        self._ep_id: float | None = None
        self._ep_ref: list[list] = []
        self._ep_ended = False
        # The episode was loaded from a saved state and is not matched with a window yet.
        self._ep_loaded = False

        # Stability tracking for a and b (tau) - used for reliability check
        self._b_hat_hist: Deque[float] = deque(maxlen=20)
        self._a_hat_hist: Deque[float] = deque(maxlen=20)

        # Whether the delivered power model of the a measurements is resolved.
        # Before the first a publication, the a measurements are only
        # collected while it is not (set by the learning window).
        self.a_model_ready: bool = True

        # Counters
        self.learn_ok_count = 0  # Total successful updates
        self.learn_ok_count_a = 0
        self.learn_ok_count_b = 0
        self.learn_skip_count = 0
        self.learn_last_reason: Optional[str] = "init"
        # Per-channel drift sequence counters (gap check in detect_persistent_drift)
        self._learn_seq_a = 0
        self._learn_seq_b = 0

        # Diagnostics
        self.diag_dTdt_method: str = "init"

        self.diag_b_mad_over_med: Optional[float] = None
        self.diag_a_mad_over_med: Optional[float] = None

        # Aggregation diagnostics
        self.diag_ab_bootstrap: bool = False
        self.diag_ab_points: int = 0
        self.diag_ab_mode_effective: str = "init"
        self.diag_a_last_reason: str = "init"
        self.diag_b_last_reason: str = "init"

        # Persistent drift state per parameter
        self.a_drift = DriftChannelState()
        self.b_drift = DriftChannelState()

    def reset(self) -> None:
        """Reset learned parameters and history to initial values."""
        self.a = self.A_INIT
        self.b = self.B_INIT
        self.start.reset()
        self.model_hvac_mode = None
        self._state_loaded = False
        self._mode_stash.clear()
        self.learn_ok_count = 0
        self.learn_ok_count_a = 0
        self.learn_ok_count_b = 0
        self.learn_skip_count = 0
        self.learn_last_reason = "reset"
        self._learn_seq_a = 0
        self._learn_seq_b = 0
        self._b_hat_hist.clear()
        self._a_hat_hist.clear()
        self.a_meas_hist.clear()
        self._a_obs_hist.clear()
        self.b_meas_hist.clear()
        self._b_obs_hist.clear()
        self._clear_episode()
        clear_channel_state(self.a_drift)
        clear_channel_state(self.b_drift)

        self.diag_b_mad_over_med = None
        self.diag_a_mad_over_med = None
        self.diag_ab_bootstrap = False
        self.diag_ab_points = 0
        self.diag_ab_mode_effective = "init"
        self.diag_a_last_reason = "reset"
        self.diag_b_last_reason = "reset"

    def _clear_episode(self) -> None:
        """Forget the passive episode in progress."""
        self._ep_id = None
        self._ep_ref = []
        self._ep_ended = False
        self._ep_loaded = False

    @staticmethod
    def _mode_sign(hvac_mode: VThermHvacMode) -> float:
        """Return the physical sign of active HVAC power in the room model."""
        return -1.0 if hvac_mode == VThermHvacMode_COOL else 1.0

    def _reset_a_channel(self, hvac_mode: VThermHvacMode) -> None:
        """Reset only mode-dependent actuation learning while preserving losses."""
        mode_sign = self._mode_sign(hvac_mode)
        self.a = mode_sign * abs(self.A_INIT)
        self.start.release("a")
        self.learn_ok_count = max(0, self.learn_ok_count - self.learn_ok_count_a)
        self.learn_ok_count_a = 0
        self.a_meas_hist.clear()
        self._a_obs_hist.clear()
        self._a_hat_hist.clear()
        clear_channel_state(self.a_drift)
        self.diag_a_mad_over_med = None
        self.diag_a_last_reason = "reset: hvac mode contract"
        self.learn_last_reason = "reset: hvac mode contract"

    def _a_channel_snapshot(self) -> dict | None:
        """The mode-dependent a channel as saved state, None when nothing was learned or given for it."""
        if not (self.learn_ok_count_a > 0 or self.a_meas_hist or self._a_hat_hist or self.start.standing("a")):
            return None
        return {
            "a": self.a,
            "b": self.b,
            "learn_ok_count_a": self.learn_ok_count_a,
            "learn_seq_a": self._learn_seq_a,
            "a_meas_hist": list(self.a_meas_hist),
            "a_obs_hist": [None if obs is None else _saved_a_observation(obs) for obs in self._a_obs_hist],
            "a_hat_hist": list(self._a_hat_hist),
            "a_drift": serialize_channel_state(self.a_drift),
            "start_a": self.start.value("a"),
        }

    def _restore_a_channel(self, snap: dict, hvac_mode: VThermHvacMode) -> bool:
        """Take back the a channel saved for ``hvac_mode``, on top of a channel just reset. A snapshot that is
        malformed or whose sign contradicts the mode is dropped (False) and the reset stands. The measurements follow
        the b of today when it moved since."""
        try:
            a, saved_b = float(snap["a"]), float(snap["b"])
            count, seq = int(snap["learn_ok_count_a"]), int(snap["learn_seq_a"])
            meas = [float(v) for v in snap["a_meas_hist"]]
            hat = [float(v) for v in snap["a_hat_hist"]]
            raw_obs = snap["a_obs_hist"]
            if len(raw_obs) != len(meas):
                raw_obs = [None] * len(meas)
            obs = [None if o is None else _a_observation(o) for o in raw_obs]
            if any(o is None and raw is not None for o, raw in zip(obs, raw_obs)):
                obs = [None] * len(meas)
            start_a = snap.get("start_a")
            start_a = None if start_a is None else float(start_a)
            drift = deserialize_channel_state(snap.get("a_drift", {}), buffer_maxlen=AB_DRIFT_BUFFER_MAXLEN)
        except (KeyError, TypeError, ValueError):
            return False
        mode_sign = self._mode_sign(hvac_mode)
        if count < 0 or not all(mode_sign * v > 0.0 for v in [a, *meas, *hat]):
            return False
        self.a = a
        self.learn_ok_count += count
        self.learn_ok_count_a = count
        self._learn_seq_a = seq
        self.a_meas_hist = deque(meas, maxlen=AB_HISTORY_SIZE)
        self._a_obs_hist = deque(obs, maxlen=AB_HISTORY_SIZE)
        self._a_hat_hist = deque(hat, maxlen=20)
        self.a_drift = drift
        if start_a is not None:
            self.start.stand("a", start_a)
        if self.b != saved_b:
            self._replay_a_measurements(mode_sign)
        self._update_mad_diag("a", self.a_meas_hist)
        self.diag_a_last_reason = "restored: hvac mode"
        self.learn_last_reason = "restored: hvac mode"
        return True

    def _scaled_a(self, value: float, factor: float) -> tuple[float, bool]:
        """A published a (signed) multiplied by ``factor``, bounded as the learning bounds it, and whether a bound moved it."""
        scaled = abs(value) * factor
        bounded = clamp(scaled, self.A_MIN, self.A_MAX)
        return math.copysign(bounded, value), bounded != scaled

    def scale_a_channel(self, factor: float, mode_name: str) -> bool:
        """Express the a channel of ``mode_name`` in a unit in which a is ``factor`` times larger (the power of the
        command is then ``1 / factor`` times its former value, as the observations behind the measurements hold it): the
        published value, the measurements, the history, the drift state, the starting value, the powers of the a
        observations and of the b observations of the mode (a p stays). The channel is the active one, or the one set
        aside while the other mode is active; b is a unit-free rate and stays. Returns whether a bound moved a published
        value."""
        clamped = False
        if self.model_hvac_mode in (None, mode_name):
            if self.usable_a:
                self.a, moved = self._scaled_a(self.a, factor)
                clamped |= moved
            self.a_meas_hist = deque((v * factor for v in self.a_meas_hist), maxlen=AB_HISTORY_SIZE)
            self._a_hat_hist = deque((v * factor for v in self._a_hat_hist), maxlen=20)
            self._a_obs_hist = deque(
                (None if o is None else _a_scaled(o, factor) for o in self._a_obs_hist), maxlen=AB_HISTORY_SIZE)
            scale_channel_state(self.a_drift, factor)
            if self.start.standing("a"):
                value, moved = self._scaled_a(self.start.value("a"), factor)
                self.start.stand("a", value)
                clamped |= moved
        elif mode_name in self._mode_stash:
            clamped |= self._scale_snapshot(self._mode_stash[mode_name], factor)
        sign = 1.0 if mode_name == str(VThermHvacMode_HEAT) else -1.0
        self._b_obs_hist = deque(
            (o[:2] + (o[2] / factor,) + o[3:] if o is not None and o[3] == sign else o for o in self._b_obs_hist),
            maxlen=AB_HISTORY_SIZE)
        for pair in self._ep_ref:
            if pair[1] is not None and pair[1][3] == sign:
                pair[1] = pair[1][:2] + (pair[1][2] / factor,) + pair[1][3:]
        return clamped

    def _scale_snapshot(self, snap: dict, factor: float) -> bool:
        """``scale_a_channel`` of a channel set aside as saved state; a malformed snapshot is left as it is."""
        try:
            a, moved = self._scaled_a(float(snap["a"]), factor)
            meas = [float(v) * factor for v in snap["a_meas_hist"]]
            hat = [float(v) * factor for v in snap["a_hat_hist"]]
            obs = [
                None if o is None else [float(o[0]), float(o[1]), float(o[2]) / factor, *o[3:]] for o in snap["a_obs_hist"]
            ]
            drift = deserialize_channel_state(snap.get("a_drift", {}), buffer_maxlen=AB_DRIFT_BUFFER_MAXLEN)
            scale_channel_state(drift, factor)
            start = snap.get("start_a")
            start, start_moved = (None, False) if start is None else self._scaled_a(float(start), factor)
        except (KeyError, TypeError, ValueError, IndexError):
            return False
        snap.update(a=a, a_meas_hist=meas, a_hat_hist=hat, a_obs_hist=obs, a_drift=serialize_channel_state(drift),
                    start_a=start)
        return moved or start_moved

    @property
    def usable_a(self) -> bool:
        """Whether a is usable: published by the learning, or a starting value stands."""
        return self.learn_ok_count_a > 0 or self.start.standing("a")

    @property
    def usable_b(self) -> bool:
        """Whether b is usable for the model: a starting value stands, or the learning's own time constant has been
        reliable."""
        return self.start.standing("b") or self.start.own_b

    @property
    def ramp_count(self) -> int:
        """Measures the feed-forward ramp reads: the larger of the credit of the starting values and the accepted ones."""
        return self.start.ramp_count(self.learn_ok_count)

    def give_starting_values(self, a: float | None, b: float | None, mode: str, mode_sign: float) -> None:
        """Give the starting values measured in ``mode`` (``a`` as a magnitude in C/min at full power, ``b`` in 1/min),
        once per mode and blank start; ``b`` (shared by the modes) is taken from the first hand-over only. ``a`` takes the
        sign of the mode and the usual bounds; a ``b`` outside them is not given. A quantity the learning already has of
        its own is released at once. Nothing is written for it: the learning's own value stays."""
        a = None if a is None else mode_sign * clamp(abs(a), self.A_MIN, self.A_MAX)
        b = b if b is not None and self.B_MIN <= b <= self.B_MAX and not self.start.handed else None
        a_before = self._a_for_b()
        if not self.start.give(a, b, mode):
            return
        if self.learn_ok_count_a > 0:
            self.start.release("a")
        elif a is not None:
            self.a = a
        if self.start.own_b:
            self.start.release("b")
        elif b is not None:
            changed = b != self.b
            self.b = b
            if changed:
                self._replay_a_measurements(mode_sign)
        self._follow_a(a_before, mode_sign)

    def correct_a(self, hvac_mode: VThermHvacMode, value: float) -> None:
        """A calibration corrects ``a`` (magnitude in C/min at full power) in ``hvac_mode`` while the learning has not
        published its own: the value stands until it does; the measures collected so far are kept."""
        a_before = self._a_for_b()
        self.a = self._mode_sign(hvac_mode) * clamp(abs(value), self.A_MIN, self.A_MAX)
        self.start.correct("a", self.a)
        self._follow_a(a_before, self._mode_sign(hvac_mode))
        self.diag_a_last_reason = self.learn_last_reason = "corrected: calibration"

    def confirm_a(
        self, hvac_mode: VThermHvacMode, center: float, candidates: list[DriftCandidate], near: Callable[[float], bool]
    ) -> None:
        """A calibration reading off the published ``a`` is confirmed by the learning's own recent measures: nothing is
        erased and no value is imposed. The confirming drift ``candidates`` join the history as accepted measures, ``a``
        is published again from the history, and the gate of the channel recenters on ``center`` (signed median of the
        confirming measures) until the measures of the new regime (``near`` the reading) hold the median of the
        history, so that they are accepted and ``a`` moves as they arrive. A measure the recentered gate rejects ends
        the recentering, as for a drift (smartpi/ab_drift.py)."""
        mode_sign = self._mode_sign(hvac_mode)
        moved = sorted((c for c in self.a_drift.drift_buffer if any(c is k for k in candidates)), key=lambda c: c.seq)
        self._a_obs_hist = _aligned(self._a_obs_hist, self.a_meas_hist)
        for candidate in moved:
            self.a_meas_hist.append(candidate.value)
            self._a_obs_hist.append(None)          # a drift candidate keeps no observation: not replayed
        held = sum(1 for value in self.a_meas_hist if near(value))
        clear_channel_state(self.a_drift)
        self.a_drift.state = "RECENTERING"
        self.a_drift.virtual_center = float(center)
        self.a_drift.last_gate_center = float(center)
        self.a_drift.recenter_cycles_left = max(1, AB_HISTORY_SIZE // 2 + 1 - held)
        self.a_drift.last_reason = "RECENTERING_CONFIRMED_BY_CALIBRATION"
        a_before = self._a_for_b()
        if moved:
            new_a, _ = ab_publish(self.a_meas_hist, plateau_n=AB_WMED_PLATEAU_N, alpha=AB_WMED_ALPHA, r=AB_WMED_R)
            self.a = mode_sign * clamp(abs(new_a), self.A_MIN, self.A_MAX)
            self._a_hat_hist.append(self.a)
            self.learn_ok_count += len(moved)
            self.learn_ok_count_a += len(moved)
            self._follow_a(a_before, mode_sign)
        self._update_mad_diag("a", self.a_meas_hist)
        self.diag_a_last_reason = self.learn_last_reason = "recentering: calibration confirmed by the learning"

    def correct_b(self, value: float, mode_sign: float) -> bool:
        """A calibration corrects ``b`` (1/min): the channel restarts and the value stands until the learning's own
        time constant is reliable again; the a measurements follow it. False for a value outside the bounds."""
        if not self.B_MIN <= value <= self.B_MAX:
            return False
        self.learn_ok_count = max(0, self.learn_ok_count - self.learn_ok_count_b)
        self.learn_ok_count_b = 0
        self._learn_seq_b = 0
        self.b_meas_hist.clear()
        self._b_obs_hist.clear()
        self._clear_episode()
        self._b_hat_hist.clear()
        clear_channel_state(self.b_drift)
        self.diag_b_mad_over_med = None
        self.start.own_b = False
        self.start.correct("b", value)
        changed = value != self.b
        self.b = value
        if changed:
            self._replay_a_measurements(mode_sign)
        self.diag_b_last_reason = self.learn_last_reason = "corrected: calibration"
        return True

    def _release_b(self, mode_sign: float) -> None:
        """The learning's own time constant is reliable: the starting value of b stops standing, b takes the value the
        learning published last and the a measurements follow it."""
        self.start.own_b = True
        if self.start.release("b") and self._b_hat_hist:
            new_b = self._b_hat_hist[-1]
            changed = new_b != self.b
            self.b = new_b
            if changed:
                self._replay_a_measurements(mode_sign)

    def ensure_hvac_mode(self, hvac_mode: VThermHvacMode | None) -> bool:
        """Ensure persisted actuation data follows the signed mono-mode contract.

        On a change of mode the a channel of the outgoing mode is set aside and the one set aside for the incoming
        mode, if any, is taken back; without one the channel starts blank. b is shared.

        Legacy HEAT states already use a positive coefficient and remain valid.
        Legacy COOL states used the same positive bootstrap coefficient but could
        not learn a cooling coefficient; only their mode-dependent A channel is
        discarded. The passive B channel remains physically reusable.

        Returns True when persisted or learned A state had to be invalidated.
        """
        if hvac_mode not in (VThermHvacMode_HEAT, VThermHvacMode_COOL):
            return False

        mode_name = str(hvac_mode)
        mode_sign = self._mode_sign(hvac_mode)
        a_values = [self.a, *self.a_meas_hist, *self._a_hat_hist]
        sign_consistent = all(mode_sign * float(value) > 0.0 for value in a_values)
        mode_changed = (
            self.model_hvac_mode is not None
            and self.model_hvac_mode != mode_name
        )

        reset_required = mode_changed or not sign_consistent
        had_mode_dependent_state = (
            self._state_loaded
            or mode_changed
            or self.learn_ok_count_a > 0
            or bool(self.a_meas_hist)
            or bool(self._a_hat_hist)
        )
        if mode_changed:
            self._clear_episode()
            outgoing = self._a_channel_snapshot()
            if outgoing is None:
                self._mode_stash.pop(self.model_hvac_mode, None)
            else:
                self._mode_stash[self.model_hvac_mode] = outgoing
        if reset_required:
            self._reset_a_channel(hvac_mode)
        if mode_changed and mode_name in self._mode_stash:
            self._restore_a_channel(self._mode_stash.pop(mode_name), hvac_mode)

        self.model_hvac_mode = mode_name
        return reset_required and had_mode_dependent_state

    # ---------- Robust helpers (Static) ----------

    @staticmethod
    def robust_dTdt_per_min(
        samples: list[Tuple[float, float]],
        *,
        trim_start_frac: float = 0.0,
        trim_end_frac: float = 0.0,
    ) -> Tuple[float | None, str, int]:
        """
        Calculate robust dT/dt (°C/min) given a list of (t_sec, T_int).

        Uses a 2-layer validation:
        1. Jump count guardrail: reject if too few temperature level changes
        2. OLS on all points, span guard (fitted change of at least
           OLS_MIN_SPAN_STEPS sensor steps) + Student t-test for slope significance

        Args:
            samples: list of (timestamp, value)
            trim_start_frac: fraction of time window to ignore at start (0.0-0.5)
            trim_end_frac: fraction of time window to ignore at end (0.0-0.5)

        Returns:
            (slope_per_min, method_used, n_points)
            slope_per_min is None if calculation impossible
        """
        if not samples or len(samples) < 6:
            return None, "insufficient_samples", len(samples)

        samples_sorted = sorted(samples, key=lambda p: p[0])

        # Optional trimming by time span (safety-clamped)
        if trim_start_frac > 0.0 or trim_end_frac > 0.0:
            t_start = samples_sorted[0][0]
            t_end = samples_sorted[-1][0]
            span = t_end - t_start

            tf_start = clamp(trim_start_frac, 0.0, 0.45)
            tf_end = clamp(trim_end_frac, 0.0, 0.45)

            t_valid_start = t_start + span * tf_start
            t_valid_end = t_end - span * tf_end

            samples_trimmed = [p for p in samples_sorted if t_valid_start <= p[0] <= t_valid_end]

            if len(samples_trimmed) < 4:
                return None, "insufficient_samples_trimmed", len(samples_trimmed)

            samples_sorted = samples_trimmed

        x = [p[0] for p in samples_sorted]
        y = [p[1] for p in samples_sorted]
        n = len(x)

        # Layer 1: Jump count guardrail
        jumps = 0
        last_v = y[0]
        for v in y[1:]:
            if v != last_v:
                jumps += 1
                last_v = v
        if jumps < OLS_MIN_JUMPS:
            return None, "too_few_jumps", jumps

        # Amplitude guard (secondary)
        amp = max(y) - min(y)
        if amp < DT_DERIVATIVE_MIN_ABS:
            return None, "low_amplitude", n

        # Layer 2: OLS on all original points + t-test
        sx = sum(x)
        sy = sum(y)
        sxx = sum(xi * xi for xi in x)
        sxy = sum(xi * yi for xi, yi in zip(x, y))

        ss_xx = sxx - (sx * sx) / n
        if ss_xx < 1e-15:
            return None, "ols_fail", n

        ss_xy = sxy - (sx * sy) / n
        b1 = ss_xy / ss_xx
        b0 = (sy - b1 * sx) / n

        # Span guard, applied once the slope is significant: the fitted change
        # over the window must cover several sensor steps. Over a shorter
        # change the quantised signal (and the publications it triggers)
        # dominates the fit, and testing the slope at each update would submit
        # the first window where it happens to look significant. The step is
        # the smallest change observed in the window, floored for noisy
        # fine-resolution sensors.
        steps = [abs(b - a) for a, b in zip(y, y[1:]) if b != a]
        step_c = max(min(steps), OLS_SPAN_MIN_STEP_C)
        accepted = (
            (None, "span_below_resolution", n)
            if abs(b1) * (x[-1] - x[0]) < OLS_MIN_SPAN_STEPS * step_c
            else (b1 * 60.0, "ols_ttest", n)
        )

        # SSE = sum of squared residuals
        sse = sum((yi - (b0 + b1 * xi)) ** 2 for xi, yi in zip(x, y))

        # Effective sample count: repeated identical values do not add
        # independent information. Use distinct levels (jumps + 1) as
        # degrees of freedom to avoid artificially inflating confidence.
        n_eff = jumps + 1
        if n_eff <= 2:
            return None, "ols_fail", n

        mse = sse / (n_eff - 2)
        se_b1_sq = mse / ss_xx
        if se_b1_sq <= 0:
            # Perfect fit (no residual variance)
            return accepted

        se_b1 = math.sqrt(se_b1_sq)
        if se_b1 < 1e-15:
            return accepted

        t_stat = abs(b1) / se_b1
        if t_stat < OLS_T_MIN:
            return None, "slope_not_significant", n

        return accepted

    def _update_mad_diag(self, param_name: str, history: Deque[float]) -> None:
        """Refresh MAD diagnostics using accepted history only."""

        values = list(history)
        if len(values) < 2:
            if param_name == "a":
                self.diag_a_mad_over_med = None
            else:
                self.diag_b_mad_over_med = None
            return

        med = robust_median(values)
        mad = robust_mad(values, med)
        ratio = 0.0
        if med is not None and mad is not None and mad > AB_VAL_TOLERANCE:
            ratio = mad / (abs(med) + 1e-9)

        if param_name == "a":
            self.diag_a_mad_over_med = ratio
        else:
            self.diag_b_mad_over_med = ratio

    def _process_param_measure(
        self,
        *,
        name: str,
        value: float,
        history: Deque[float],
        drift_channel: DriftChannelState,
        min_collect_count: int,
        allow_drift: bool,
        seq: int,
    ) -> DriftDecision:
        """Apply nominal or drift-aware gating for a measured parameter."""

        hist_values = list(history)
        if len(hist_values) + 1 < min_collect_count:
            clear_channel_state(drift_channel)
            drift_channel.last_reason = "COLLECTING"
            return DriftDecision(
                accepted=True,
                accepted_reason="COLLECTING",
                used_recenter=False,
                gate_center=None,
                candidate_center=None,
                candidate_mad=None,
                shift=None,
                side=None,
            )

        hist_center = robust_median(hist_values)
        if hist_center is None:
            clear_channel_state(drift_channel)
            drift_channel.last_reason = "NORMAL_ACCEPT"
            return DriftDecision(
                accepted=True,
                accepted_reason="NORMAL_ACCEPT",
                used_recenter=False,
                gate_center=None,
                candidate_center=None,
                candidate_mad=None,
                shift=None,
                side=None,
            )

        hist_mad = robust_mad(hist_values, hist_center)
        hist_mad_eff = max(hist_mad or 0.0, AB_DRIFT_MAD_FLOOR_ABS, AB_MAD_REL_FLOOR * abs(hist_center))

        using_virtual_gate = (
            drift_channel.state == "RECENTERING"
            and drift_channel.virtual_center is not None
        )
        if using_virtual_gate:
            gate_center = drift_channel.virtual_center
        else:
            gate_center = hist_center
        drift_channel.last_gate_center = gate_center

        gate_sigma = AB_MAD_SIGMA_MULT * AB_MAD_K * hist_mad_eff
        if abs(value - gate_center) <= gate_sigma:
            if not using_virtual_gate:
                clear_channel_state(drift_channel)
                drift_channel.last_reason = "NORMAL_ACCEPT"
                used_recenter = False
            else:
                drift_channel.reject_streak = 0
                drift_channel.recenter_cycles_left -= 1
                drift_channel.last_reason = "ACCEPTED_BY_RECENTERING"
                used_recenter = True
                if drift_channel.recenter_cycles_left <= 0:
                    clear_channel_state(drift_channel)
                    drift_channel.last_reason = "RECENTERING_FINISHED"

            return DriftDecision(
                accepted=True,
                accepted_reason=drift_channel.last_reason,
                used_recenter=used_recenter,
                gate_center=gate_center,
                candidate_center=drift_channel.last_candidate_center,
                candidate_mad=drift_channel.last_candidate_mad,
                shift=drift_channel.last_shift,
                side=drift_channel.last_side,
            )

        if not allow_drift:
            clear_channel_state(drift_channel)
            drift_channel.last_reason = (
                "REJECT_NOT_ELIGIBLE_FOR_DRIFT" if name == "a" else "REJECT_OUTLIER"
            )
            return DriftDecision(
                accepted=False,
                accepted_reason=drift_channel.last_reason,
                used_recenter=False,
                gate_center=gate_center,
                candidate_center=None,
                candidate_mad=None,
                shift=None,
                side=None,
            )

        drift_channel.reject_streak += 1
        append_drift_candidate(
            channel=drift_channel,
            value=value,
            seq=seq,
            hist_center=hist_center,
        )

        drift_ok, drift_diag = detect_persistent_drift(
            channel=drift_channel,
            hist_center=hist_center,
            hist_mad_eff=hist_mad_eff,
            min_count=AB_DRIFT_MIN_COUNT,
            max_buffer_mad_factor=AB_DRIFT_MAX_BUFFER_MAD_FACTOR,
            min_shift_factor=AB_DRIFT_MIN_SHIFT_FACTOR,
            seq_gap_max=AB_DRIFT_SEQ_GAP_MAX,
        )

        if not drift_ok:
            drift_channel.state = (
                "DRIFT_SUSPECTED" if len(drift_channel.drift_buffer) > 0 else "NORMAL"
            )
            drift_channel.last_reason = drift_diag["reason"]
            return DriftDecision(
                accepted=False,
                accepted_reason=drift_diag["reason"],
                used_recenter=False,
                gate_center=gate_center,
                candidate_center=drift_channel.last_candidate_center,
                candidate_mad=drift_channel.last_candidate_mad,
                shift=drift_channel.last_shift,
                side=drift_channel.last_side,
            )

        candidate_center = float(drift_diag["cand_center"])
        candidate_mad = float(drift_diag["cand_mad"])
        shift = float(drift_diag["shift"])
        side = int(drift_diag["side"])
        virtual_center = compute_recenter_virtual_center(
            current_center=gate_center,
            candidate_center=candidate_center,
            hist_mad_eff=hist_mad_eff,
            alpha=AB_DRIFT_RECENTER_ALPHA,
            step_max_factor=AB_DRIFT_RECENTER_STEP_MAX_FACTOR,
        )

        drift_channel.state = "RECENTERING"
        drift_channel.virtual_center = virtual_center
        drift_channel.recenter_cycles_left = AB_DRIFT_RECENTER_MAX_CYCLES
        drift_channel.last_candidate_center = candidate_center
        drift_channel.last_candidate_mad = candidate_mad
        drift_channel.last_shift = shift
        drift_channel.last_side = side
        drift_channel.last_gate_center = virtual_center
        drift_channel.last_reason = "PERSISTENT_DRIFT_DETECTED"

        if abs(value - virtual_center) <= gate_sigma:
            drift_channel.reject_streak = 0
            drift_channel.recenter_cycles_left -= 1
            drift_channel.last_reason = "ACCEPTED_BY_RECENTERING"
            return DriftDecision(
                accepted=True,
                accepted_reason="ACCEPTED_BY_RECENTERING",
                used_recenter=True,
                gate_center=virtual_center,
                candidate_center=candidate_center,
                candidate_mad=candidate_mad,
                shift=shift,
                side=side,
            )

        return DriftDecision(
            accepted=False,
            accepted_reason="PERSISTENT_DRIFT_DETECTED",
            used_recenter=True,
            gate_center=virtual_center,
            candidate_center=candidate_center,
            candidate_mad=candidate_mad,
            shift=shift,
            side=side,
        )

    def _apply_published_value(
        self,
        *,
        param_name: str,
        history: Deque[float],
        value: float,
    ) -> float:
        """Append a real measurement and publish the aggregated parameter."""

        history.append(value)
        new_value, ab_diag = ab_publish(
            history,
            plateau_n=AB_WMED_PLATEAU_N,
            alpha=AB_WMED_ALPHA,
            r=AB_WMED_R,
        )
        self.diag_ab_bootstrap = ab_diag.get("ab_bootstrap", False)
        self.diag_ab_points = ab_diag.get("ab_points", len(history))
        self.diag_ab_mode_effective = ab_diag.get("ab_mode_effective", "weighted_median")
        self._update_mad_diag(param_name, history)
        return new_value

    # ---------- Main learning ----------

    def learn(
        self,
        dT_int_per_min: float,
        u: float,
        t_int: float,
        t_ext: float,
        *,
        max_abs_dT_per_min: float = 0.35,
        hvac_mode: VThermHvacMode = VThermHvacMode_HEAT,
        power_geometry: tuple[float, float, float] | None = None,
        residual_power: float = 0.0,
        power_window: tuple[float, float] | None = None,
        episode: float | None = None,
        episode_unobserved: bool = False,
        power_scale: float = 1.0,
    ) -> None:
        """
        Update (a,b) using Median + MAD approach.

        episode names the passive episode of a b window (the start of its power cut, None when unknown): the
        consistency rule of the episode applies to its windows (``_episode_filter``). ``episode_unobserved`` tells that
        the cut was not seen (a restart that was not resumed), so the episode takes no b window.

        power_scale: power of the full command (smartpi/water_curve.py); the power classes ``U_OFF_MAX`` and
        ``U_ON_MIN`` are shares of it.

        power_geometry (applied power, window start after the power step,
        window duration, in s) lets an a measurement follow a later change of
        the delivered power model during the bootstrap.

        residual_power is the mean delivered power over a passive window (the
        heat the emitter still gives after a cut): b = (a p - dT/dt) / delta,
        with the usable a (published or starting value), else p is not counted
        until a is known (the measurement follows the changes of a). power_window
        (start, end of the window, monotonic s) lets a b measurement follow a
        later change of the response model (replay_b_power); an a measurement
        keeps it as the date of its window, which nothing reads.

        Model: dT/dt = a*u - b*(T_int - T_ext)
        """
        self.ensure_hvac_mode(hvac_mode)
        mode_sign = self._mode_sign(hvac_mode)
        dTdt = float(dT_int_per_min)
        delta = float(t_int - t_ext)

        # 1. Reject gross physics outliers
        if abs(dTdt) > max_abs_dT_per_min:
            self.learn_skip_count += 1
            self.learn_last_reason = "skip: slope outlier"
            return

        # ---------- OFF phase: learn b ----------
        # dT/dt = a * p - b * delta  =>  b = (a * p - dT/dt) / delta
        if u < U_OFF_MAX * power_scale:
            if abs(delta) < DELTA_MIN_OFF:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: b delta too small"
                return

            power = max(float(residual_power), 0.0)
            b_meas = (self._a_for_b() * power - dTdt) / delta
            if b_meas <= 0:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: b_meas <= 0"
                self.diag_b_last_reason = self.learn_last_reason
                return

            self._learn_seq_b += 1
            decision = self._process_param_measure(
                name="b",
                value=b_meas,
                history=self.b_meas_hist,
                drift_channel=self.b_drift,
                min_collect_count=AB_MIN_SAMPLES_B,
                allow_drift=True,
                seq=self._learn_seq_b,
            )
            self.diag_b_last_reason = decision.accepted_reason
            b_obs = (dTdt, delta, power, mode_sign)
            if power_window is not None:
                b_obs += tuple(float(t) for t in power_window)

            if decision.accepted and episode is not None and self._episode_filter(
                episode, episode_unobserved, b_meas, b_obs, mode_sign
            ):
                return

            if decision.accepted_reason == "COLLECTING":
                self._b_obs_hist = _aligned(self._b_obs_hist, self.b_meas_hist)
                self.b_meas_hist.append(b_meas)
                self._b_obs_hist.append(b_obs)
                self.learn_skip_count += 1
                self.learn_last_reason = (
                    f"skip: collecting b meas ({len(self.b_meas_hist)}/{AB_MIN_SAMPLES_B})"
                )
                self.diag_b_last_reason = self.learn_last_reason
                self._update_mad_diag("b", self.b_meas_hist)
                return

            if not decision.accepted:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: b_meas outlier"
                self.diag_b_last_reason = decision.accepted_reason
                self._update_mad_diag("b", self.b_meas_hist)
                return

            self._b_obs_hist = _aligned(self._b_obs_hist, self.b_meas_hist)
            new_b = self._apply_published_value(
                param_name="b",
                history=self.b_meas_hist,
                value=b_meas,
            )
            self._b_obs_hist.append(b_obs)
            new_b = clamp(new_b, self.B_MIN, self.B_MAX)

            if not self.start.standing("b"):
                b_changed = new_b != self.b
                self.b = new_b
                if b_changed:
                    self._replay_a_measurements(mode_sign)
            self._b_hat_hist.append(new_b)
            self.learn_ok_count += 1
            self.learn_ok_count_b += 1
            self.learn_last_reason = f"learned b ({self.diag_ab_mode_effective})"
            self.diag_b_last_reason = decision.accepted_reason
            if not self.start.own_b and self._learned_tau().reliable:
                self._release_b(mode_sign)
            return

        # ---------- ON phase: learn a ----------
        # dT/dt = a*u - b*delta  =>  a = (dT/dt + b*delta) / u
        if u > U_ON_MIN * power_scale:
            if self.calibrating:
                # the pulses of a calibration and the recoveries after them would bias a: the calibration reads it
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: calibration in progress"
                return
            if abs(delta) < DELTA_MIN_ON:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: a delta too small"
                return

            waiting_model = not self.a_model_ready and self.learn_ok_count_a == 0
            # While the power model is unresolved the collection is not
            # published before the history is full.
            min_a_samples = AB_HISTORY_SIZE + 1 if waiting_model else AB_MIN_SAMPLES_A

            a_meas = (dTdt + self.b * delta) / u
            if not waiting_model and self.learn_ok_count_a == 0 and _consistent(
                [*self.a_meas_hist, a_meas]
            ):
                # Agreeing measurements: publish with this one.
                min_a_samples = len(self.a_meas_hist)
            if mode_sign * a_meas <= 0:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: a_meas wrong hvac sign"
                self.diag_a_last_reason = self.learn_last_reason
                return

            if len(self.b_meas_hist) < AB_A_SOFT_GATE_MIN_B and not self.start.standing("b"):
                # Kept until b has its samples: the publication of b recomputes it
                # (_replay_a_measurements) before a is published.
                self.a_meas_hist.append(a_meas)
                self._a_obs_hist.append(_observation(dTdt, delta, u, power_geometry, power_window))
                self.learn_skip_count += 1
                self.learn_last_reason = (
                    f"skip: a kept until b is learned "
                    f"({len(self.b_meas_hist)}/{AB_A_SOFT_GATE_MIN_B} b samples)"
                )
                self.diag_a_last_reason = self.learn_last_reason
                self._update_mad_diag("a", self.a_meas_hist)
                return

            self._learn_seq_a += 1
            decision = self._process_param_measure(
                name="a",
                value=a_meas,
                history=self.a_meas_hist,
                drift_channel=self.a_drift,
                min_collect_count=min_a_samples,
                allow_drift=self.b_converged_for_a(),
                seq=self._learn_seq_a,
            )
            self.diag_a_last_reason = decision.accepted_reason

            if decision.accepted_reason == "COLLECTING":
                self.a_meas_hist.append(a_meas)
                self._a_obs_hist.append(_observation(dTdt, delta, u, power_geometry, power_window))
                self.learn_skip_count += 1
                self.learn_last_reason = (
                    f"skip: collecting a meas ({len(self.a_meas_hist)}/{AB_MIN_SAMPLES_A}"
                    + (", waiting for the response lag)" if waiting_model else ")")
                )
                self.diag_a_last_reason = self.learn_last_reason
                self._update_mad_diag("a", self.a_meas_hist)
                return

            if not decision.accepted:
                self.learn_skip_count += 1
                self.learn_last_reason = "skip: a_meas outlier"
                self.diag_a_last_reason = decision.accepted_reason
                self._update_mad_diag("a", self.a_meas_hist)
                return

            new_a = self._apply_published_value(
                param_name="a",
                history=self.a_meas_hist,
                value=a_meas,
            )
            self._a_obs_hist.append(_observation(dTdt, delta, u, power_geometry, power_window))
            new_a = mode_sign * clamp(abs(new_a), self.A_MIN, self.A_MAX)

            a_before = self._a_for_b()
            self.a = new_a
            self._a_hat_hist.append(new_a)
            self.learn_ok_count += 1
            self.learn_ok_count_a += 1
            self.start.release("a")
            self._follow_a(a_before, mode_sign)
            self.learn_last_reason = f"learned a ({self.diag_ab_mode_effective})"
            self.diag_a_last_reason = decision.accepted_reason
            return

        self.learn_skip_count += 1
        self.learn_last_reason = "skip: u mid-range"

    # ---------- Passive-episode consistency of the b windows ----------

    def _recomputed_b(self, value: float, obs: tuple | None, mode_sign: float) -> float:
        """A b measurement recomputed from its observation with the current a (as _replay_b_measurements)."""
        if obs is None or obs[3] != mode_sign or obs[2] <= 0.0:
            return value
        replayed = (self._a_for_b() * obs[2] - obs[0]) / obs[1]
        return replayed if replayed > 0.0 else value

    def _episode_filter(
        self, episode: float, unobserved: bool, b_meas: float, b_obs: tuple, mode_sign: float
    ) -> bool:
        """The consistency rule of a passive episode for an accepted b window: True when the window is skipped.

        The reference is the mean of the first two accepted windows of the episode, recomputed from their
        observations. A later window lower than it by more than B_EPISODE_DROP_REL ends the b learning of the
        episode: it and the following windows are skipped until the next power cut. Higher windows are never cut. An
        episode whose cut was not observed takes no window.
        """
        if self._ep_loaded:
            # The open episode of a saved state continues when the power steps resume the same cut.
            self._ep_loaded = False
            if self._ep_id is not None and abs(episode - self._ep_id) <= B_EPISODE_ID_TOL_S:
                self._ep_id = episode
        if episode != self._ep_id:
            self._ep_id = episode
            self._ep_ref = []
            self._ep_ended = unobserved
        if not self._ep_ended:
            if len(self._ep_ref) < 2:
                self._ep_ref.append([b_meas, b_obs])
                return False
            ref = statistics.fmean(self._recomputed_b(v, o, mode_sign) for v, o in self._ep_ref)
            if b_meas >= ref * (1.0 - B_EPISODE_DROP_REL):
                return False
            self._ep_ended = True
        self.learn_skip_count += 1
        self.learn_last_reason = (
            "skip: b low late in passive period" if self._ep_ref else "skip: b passive period not observed"
        )
        self.diag_b_last_reason = self.learn_last_reason
        return True

    def resume_b_episode(self, bridged: bool) -> None:
        """Apply the restart decision to the open passive episode saved before the stop: it is kept when the restart
        is bridged (the next window tells whether the same cut goes on), otherwise the unobserved time ends it."""
        if not bridged:
            self._clear_episode()

    def _follow_a_episode(self, mode_sign: float) -> None:
        """The reference windows of the episode follow a change of a (as the b history)."""
        for pair in self._ep_ref:
            pair[0] = self._recomputed_b(pair[0], pair[1], mode_sign)

    def _follow_power_episode(self, power_of: Callable[[tuple[float, float]], float | None], mode_sign: float) -> None:
        """The reference windows of the episode follow a change of the response model (as replay_b_power)."""
        for pair in self._ep_ref:
            obs = pair[1]
            power = power_of(obs[4:6]) if obs is not None and len(obs) == 6 and obs[3] == mode_sign else None
            replayed = None if power is None else (self._a_for_b() * power - obs[0]) / obs[1]
            if replayed is not None and replayed > 0.0:
                pair[0] = replayed
                pair[1] = obs[:2] + (power,) + obs[3:]

    def _episode_state(self) -> dict | None:
        """The open passive episode as saved state (cut start in wall-clock time), None without one."""
        if self._ep_id is None:
            return None
        return {
            "start_wall": monotonic_to_wall_ts(self._ep_id),
            "ended": self._ep_ended,
            "ref": [
                [value, None if obs is None else _saved_b_observation(obs)] for value, obs in self._ep_ref
            ],
        }

    def _load_episode(self, value: object) -> None:
        """Restore the open passive episode of a saved state, ignoring what is malformed."""
        self._clear_episode()
        if not isinstance(value, dict):
            return
        start = wall_to_monotonic_ts(value.get("start_wall"))
        ended, saved = value.get("ended"), value.get("ref")
        if start is None or not isinstance(ended, bool) or not isinstance(saved, list) or len(saved) > 2:
            return
        ref: list[list] = []
        for item in saved:
            if not isinstance(item, (list, tuple)) or len(item) != 2:
                return
            try:
                measure = float(item[0])
            except (TypeError, ValueError):
                return
            if not math.isfinite(measure):
                return
            ref.append([measure, None if item[1] is None else _b_observation(item[1])])
        self._ep_id, self._ep_ref, self._ep_ended, self._ep_loaded = start, ref, ended, True

    def publish_collected_a(self, mode_sign: float) -> bool:
        """Publish a from the collected measurements once the model is resolved.

        The collection may hold the publication count when the delivered power
        model gets resolved: a is then published without waiting for the next
        measurement, so that a collected history always comes with a published
        a outside the waiting state.
        """
        if (
            not self.a_model_ready
            or self.learn_ok_count_a > 0
            or not (
                len(self.a_meas_hist) >= AB_MIN_SAMPLES_A or _consistent(list(self.a_meas_hist))
            )
            or (len(self.b_meas_hist) < AB_A_SOFT_GATE_MIN_B and not self.start.standing("b"))
        ):
            return False
        new_a, ab_diag = ab_publish(
            self.a_meas_hist,
            plateau_n=AB_WMED_PLATEAU_N,
            alpha=AB_WMED_ALPHA,
            r=AB_WMED_R,
        )
        self.diag_ab_mode_effective = ab_diag.get("ab_mode_effective", "weighted_median")
        a_before = self._a_for_b()
        self.a = mode_sign * clamp(abs(new_a), self.A_MIN, self.A_MAX)
        self._a_hat_hist.append(self.a)
        self.learn_ok_count += 1
        self.learn_ok_count_a += 1
        self.start.release("a")
        self._follow_a(a_before, mode_sign)
        self.learn_last_reason = f"learned a ({self.diag_ab_mode_effective}, collected)"
        self.diag_a_last_reason = self.learn_last_reason
        self._update_mad_diag("a", self.a_meas_hist)
        return True

    def replay_a_power(
        self,
        power_of: Callable[[tuple[float, float, float]], float | None],
        mode_sign: float,
        reason: str,
    ) -> bool:
        """Recompute the collected a measurements with a new delivered power.

        Used when the delivered power model changes during the bootstrap:
        power_of maps a window power geometry to its delivered power. A
        measurement without geometry, or whose recomputed value is not
        available or contradicts the HVAC sign, is discarded (it would reject
        the measurements of the new model as outliers). A published a is never
        changed here.
        """
        if self.learn_ok_count_a > 0 or not self.a_meas_hist:
            return False
        observations = list(self._a_obs_hist)[-len(self.a_meas_hist):]
        observations = [None] * (len(self.a_meas_hist) - len(observations)) + observations
        values, kept = [], []
        for obs in observations:
            if obs is None or _a_geometry(obs) is None:
                continue
            d_t_dt, delta, _ = obs[:3]
            geometry = _a_geometry(obs)
            u = power_of(geometry)
            if u is None or u <= 0.0:
                continue
            value = (d_t_dt + self.b * delta) / u
            if mode_sign * value <= 0.0:
                continue
            values.append(value)
            kept.append((d_t_dt, delta, u, geometry) + obs[4:])
        self.a_meas_hist = deque(values, maxlen=AB_HISTORY_SIZE)
        self._a_obs_hist = deque(kept, maxlen=AB_HISTORY_SIZE)
        clear_channel_state(self.a_drift)
        self.diag_a_last_reason = reason
        self._update_mad_diag("a", self.a_meas_hist)
        return True

    def _replay_a_measurements(self, mode_sign: float) -> None:
        """Recompute the kept a measurements with the current b.

        a = (dT/dt + b * (T_int - T_ext)) / u depends on the b known when the
        window was submitted. Each measurement is recomputed from its stored
        observation, then the published a (once published) is aggregated
        again. A measurement without observation, or whose recomputed value
        would contradict the HVAC sign, keeps its value.
        """
        if not self.a_meas_hist:
            return
        # Measurements added without observation are the oldest ones: align
        # the observations on the most recent measurements.
        observations = list(self._a_obs_hist)[-len(self.a_meas_hist):]
        observations = [None] * (len(self.a_meas_hist) - len(observations)) + observations
        self._a_obs_hist = deque(observations, maxlen=AB_HISTORY_SIZE)
        values = []
        for value, obs in zip(self.a_meas_hist, self._a_obs_hist):
            if obs is None:
                values.append(value)
                continue
            d_t_dt, delta, u = obs[:3]
            replayed = (d_t_dt + self.b * delta) / u
            values.append(replayed if mode_sign * replayed > 0 else value)
        self.a_meas_hist = deque(values, maxlen=AB_HISTORY_SIZE)
        if self.learn_ok_count_a > 0:
            new_a, _ = ab_publish(
                self.a_meas_hist,
                plateau_n=AB_WMED_PLATEAU_N,
                alpha=AB_WMED_ALPHA,
                r=AB_WMED_R,
            )
            self.a = mode_sign * clamp(abs(new_a), self.A_MIN, self.A_MAX)
        self._update_mad_diag("a", self.a_meas_hist)

    def _a_for_b(self) -> float:
        """a counted in the b measurements: the usable a (published or starting value), else 0 (not yet known)."""
        return self.a if self.usable_a else 0.0

    def _follow_a(self, a_before: float, mode_sign: float) -> None:
        """A published change of a (learned, starting value, correction) recomputes the b measurements once, when it
        exceeds AB_VAL_TOLERANCE. The b this gives does not recompute the a measurements in turn, and a change of b
        recomputes the a measurements without recomputing b: one replay per published change, no a <-> b loop."""
        if abs(self._a_for_b() - a_before) > AB_VAL_TOLERANCE:
            self._replay_b_measurements(mode_sign)

    def _replay_b_measurements(self, mode_sign: float) -> None:
        """Recompute the kept b measurements of the mode with the current a.

        b = (a p - dT/dt) / (T_int - T_ext) depends on the a known when the
        window was submitted (0 before a is usable). Each measurement of the
        mode with a residual power is recomputed from its stored observation,
        then the published b (once published, unless a starting value stands)
        is aggregated again. A measurement without observation, of the other
        mode, without residual power, or whose recomputed value is not
        positive, keeps its value.
        """
        if self.usable_a:
            self._follow_a_episode(mode_sign)
        if not self.b_meas_hist or not self.usable_a:
            return
        self._b_obs_hist = _aligned(self._b_obs_hist, self.b_meas_hist)
        values = []
        for value, obs in zip(self.b_meas_hist, self._b_obs_hist):
            if obs is None or obs[3] != mode_sign or obs[2] <= 0.0:
                values.append(value)
                continue
            d_t_dt, delta, power = obs[:3]
            replayed = (self.a * power - d_t_dt) / delta
            values.append(replayed if replayed > 0.0 else value)
        self._set_b_measurements(values)

    def replay_b_power(
        self,
        power_of: Callable[[tuple[float, float]], float | None],
        mode_sign: float,
    ) -> bool:
        """Recompute the b measurements of the mode with a new delivered power.

        Used when the response model of the mode changes: power_of maps the
        window of a measurement (start, end) to its delivered power, None when
        the command history no longer covers it. A recomputed measurement keeps
        its new power for later changes of a; as in _replay_b_measurements, one
        whose recomputed value is not positive keeps its value and its power.
        Like the other replays it starts none: the b it gives does not
        recompute the a measurements. Returns whether a measurement changed.
        """
        self._follow_power_episode(power_of, mode_sign)
        if not self.b_meas_hist:
            return False
        self._b_obs_hist = _aligned(self._b_obs_hist, self.b_meas_hist)
        values, observations = [], []
        for value, obs in zip(self.b_meas_hist, self._b_obs_hist):
            power = power_of(obs[4:6]) if obs is not None and len(obs) == 6 and obs[3] == mode_sign else None
            replayed = None if power is None else (self._a_for_b() * power - obs[0]) / obs[1]
            if replayed is None or replayed <= 0.0:
                values.append(value)
                observations.append(obs)
                continue
            values.append(replayed)
            observations.append(obs[:2] + (power,) + obs[3:])
        self._b_obs_hist = deque(observations, maxlen=AB_HISTORY_SIZE)
        return self._set_b_measurements(values)

    def _set_b_measurements(self, values: list[float]) -> bool:
        """Replace the b measurements by their recomputed values and aggregate the published b again (once published,
        unless a starting value stands). Returns whether a value changed."""
        if values == list(self.b_meas_hist):
            return False
        self.b_meas_hist = deque(values, maxlen=AB_HISTORY_SIZE)
        if self.learn_ok_count_b > 0 and not self.start.standing("b"):
            new_b, _ = ab_publish(
                self.b_meas_hist,
                plateau_n=AB_WMED_PLATEAU_N,
                alpha=AB_WMED_ALPHA,
                r=AB_WMED_R,
            )
            self.b = clamp(new_b, self.B_MIN, self.B_MAX)
        self._update_mad_diag("b", self.b_meas_hist)
        return True

    def tau_reliability(self) -> TauReliability:
        """
        Check if tau (1/b) is statistically stable and within bounds.
        """
        # A starting value of b stands for the time constant until the learning's own is reliable
        if self.start.standing("b"):
            return TauReliability(reliable=True, tau_min=1.0 / self.start.value("b"))
        return self._learned_tau()

    def _learned_tau(self) -> TauReliability:
        """Reliability of the time constant read on the learning's own b."""
        # Enough updates?
        if self.learn_ok_count_b < 5:
            return TauReliability(reliable=False, tau_min=9999.0)

        if len(self._b_hat_hist) < 5:
            return TauReliability(reliable=False, tau_min=9999.0)

        med_b = statistics.median(self._b_hat_hist)
        mad_b = robust_mad(list(self._b_hat_hist))

        if mad_b is None or med_b <= 0:
            return TauReliability(reliable=False, tau_min=9999.0)

        # Stability check: Relative dispersion of b estimates (0.60 threshold)
        if (mad_b / med_b) > B_STABILITY_MAD_RATIO_MAX:
            return TauReliability(reliable=False, tau_min=9999.0)

        # Value bounds check
        if med_b < self.B_MIN or med_b > self.B_MAX:
            return TauReliability(reliable=False, tau_min=9999.0)

        tau = 1.0 / med_b
        # tau bounds are implicitly enforced by B_MIN/B_MAX
        return TauReliability(reliable=True, tau_min=tau)

    def b_converged_for_a(self) -> bool:
        """
        Return True if b is stable enough to enable a learning.
        """
        if self.learn_ok_count_b < AB_B_CONVERGENCE_MIN_SAMPLES:
            return False

        if len(self._b_hat_hist) < AB_B_CONVERGENCE_MIN_BHIST:
            return False

        recent = list(self._b_hat_hist)
        med_b = statistics.median(recent)
        if med_b <= 0:
            return False

        mad_b = robust_mad(recent)
        if mad_b is None:
            return False

        if (mad_b / med_b) > AB_B_CONVERGENCE_MAD_RATIO:
            return False

        last_5 = recent[-5:] if len(recent) >= 5 else recent
        range_5 = max(last_5) - min(last_5)
        if (range_5 / med_b) > AB_B_CONVERGENCE_RANGE_RATIO:
            return False

        return True

    def save_state(self) -> dict:
        """Save state for persistence."""
        state = {
            "a": self.a,
            "b": self.b,
            "model_hvac_mode": self.model_hvac_mode,
            "learn_ok_count": self.learn_ok_count,
            "learn_ok_count_a": self.learn_ok_count_a,
            "learn_ok_count_b": self.learn_ok_count_b,
            "learn_skip_count": self.learn_skip_count,
            "a_meas_hist": list(self.a_meas_hist),
            "a_obs_hist": [None if obs is None else _saved_a_observation(obs) for obs in self._a_obs_hist],
            "b_meas_hist": list(self.b_meas_hist),
            "b_obs_hist": [
                None if obs is None else _saved_b_observation(obs)
                for obs in _aligned(self._b_obs_hist, self.b_meas_hist)
            ],
            "a_hat_hist": list(self._a_hat_hist),
            "b_hat_hist": list(self._b_hat_hist),
            "learn_seq_a": self._learn_seq_a,
            "learn_seq_b": self._learn_seq_b,
            "a_drift": serialize_channel_state(self.a_drift),
            "b_drift": serialize_channel_state(self.b_drift),
            "starting_values": self.start.save(),
        }
        if self._mode_stash:
            state["mode_stash"] = {mode: dict(snap) for mode, snap in self._mode_stash.items()}
        episode = self._episode_state()
        if episode is not None:
            state["b_episode"] = episode
        return state

    def load_state(self, state: dict) -> None:
        """Restore state."""
        if not state:
            return
        self._state_loaded = True
        self.a = _saved_number(state, "a", self.A_INIT)
        self.b = _saved_number(state, "b", self.B_INIT)
        persisted_mode = state.get("model_hvac_mode")
        self.model_hvac_mode = (
            str(persisted_mode)
            if persisted_mode in {
                str(VThermHvacMode_HEAT),
                str(VThermHvacMode_COOL),
            }
            else None
        )
        self.learn_ok_count = int(_saved_number(state, "learn_ok_count", 0))
        self.learn_ok_count_a = int(_saved_number(state, "learn_ok_count_a", 0))
        self.learn_ok_count_b = int(_saved_number(state, "learn_ok_count_b", 0))
        self.learn_skip_count = int(_saved_number(state, "learn_skip_count", 0))
        # Legacy states hold a single shared counter: use it for both channels
        legacy_seq = int(_saved_number(state, "learn_seq", 0))
        self._learn_seq_a = int(_saved_number(state, "learn_seq_a", legacy_seq))
        self._learn_seq_b = int(_saved_number(state, "learn_seq_b", legacy_seq))

        amh = state.get("a_meas_hist", [])
        self.a_meas_hist = deque(amh, maxlen=AB_HISTORY_SIZE)
        # States saved without observations restore unreplayable measurements.
        aoh = state.get("a_obs_hist")
        if not isinstance(aoh, list) or len(aoh) != len(self.a_meas_hist):
            aoh = [None] * len(self.a_meas_hist)
        self._a_obs_hist = deque((_a_observation(obs) for obs in aoh), maxlen=AB_HISTORY_SIZE)
        bmh = state.get("b_meas_hist", [])
        self.b_meas_hist = deque(bmh, maxlen=AB_HISTORY_SIZE)
        # States saved without observations restore b measurements that keep their value.
        boh = state.get("b_obs_hist")
        if not isinstance(boh, list) or len(boh) != len(self.b_meas_hist):
            boh = [None] * len(self.b_meas_hist)
        self._b_obs_hist = deque((_b_observation(obs) for obs in boh), maxlen=AB_HISTORY_SIZE)
        self._load_episode(state.get("b_episode"))
        # A published value saved malformed comes back from its own history rather than from the initial value.
        mode_sign = -1.0 if self.model_hvac_mode == str(VThermHvacMode_COOL) else 1.0
        if not math.isfinite(_saved_number(state, "a", math.nan)) and self.learn_ok_count_a > 0 and self.a_meas_hist:
            new_a, _ = ab_publish(self.a_meas_hist, plateau_n=AB_WMED_PLATEAU_N, alpha=AB_WMED_ALPHA, r=AB_WMED_R)
            self.a = mode_sign * clamp(abs(new_a), self.A_MIN, self.A_MAX)
        if not math.isfinite(_saved_number(state, "b", math.nan)) and self.learn_ok_count_b > 0 and self.b_meas_hist:
            new_b, _ = ab_publish(self.b_meas_hist, plateau_n=AB_WMED_PLATEAU_N, alpha=AB_WMED_ALPHA, r=AB_WMED_R)
            self.b = clamp(new_b, self.B_MIN, self.B_MAX)

        # Restore filtered histories for tau reliability
        a_hat = state.get("a_hat_hist", [])
        self._a_hat_hist = deque(a_hat, maxlen=20)
        b_hat = state.get("b_hat_hist", [])
        self._b_hat_hist = deque(b_hat, maxlen=20)
        self.a_drift = deserialize_channel_state(
            state.get("a_drift", {}),
            buffer_maxlen=AB_DRIFT_BUFFER_MAXLEN,
        )
        self.b_drift = deserialize_channel_state(
            state.get("b_drift", {}),
            buffer_maxlen=AB_DRIFT_BUFFER_MAXLEN,
        )
        self._update_mad_diag("a", self.a_meas_hist)
        self._update_mad_diag("b", self.b_meas_hist)
        stash = state.get("mode_stash")
        self._mode_stash = {
            mode: snap
            for mode, snap in (stash.items() if isinstance(stash, dict) else ())
            if mode in (str(VThermHvacMode_HEAT), str(VThermHvacMode_COOL))
            and mode != self.model_hvac_mode
            and isinstance(snap, dict)
        }
        self.start.load(state.get("starting_values"))
        self.start.own_b = self._learned_tau().reliable
        if self.start.own_b:
            self.start.release("b")
        if self.learn_ok_count_a > 0:
            self.start.release("a")
