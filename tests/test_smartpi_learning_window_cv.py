"""Tests for LearningWindowManager power CV guard (Welford-based stability gate)."""
import pytest
import math
from unittest.mock import MagicMock

from custom_components.vtherm_smartpi.smartpi.learning_window import LearningWindowManager
from custom_components.vtherm_smartpi.smartpi.const import (
    U_CV_MAX,
    U_CV_MIN_MEAN,
    GovernanceDecision,
    FreezeReason,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_estimator():
    """Return a minimal ABEstimator mock."""
    est = MagicMock()
    est.learn_skip_count = 0
    est.learn_last_reason = ""
    est.learn_ok_count = 0
    est.learn_ok_count_b = 0  # must be int, not MagicMock, for '<' comparison
    return est


def _make_dt_est(heat_reliable=True, cool_reliable=True, heat_s=30.0, cool_s=30.0):
    """Return a minimal DeadTimeEstimator mock."""
    dt = MagicMock()
    dt.deadtime_heat_reliable = heat_reliable
    dt.deadtime_heat_s = heat_s
    dt.deadtime_cool_reliable = cool_reliable
    dt.deadtime_cool_s = cool_s
    dt.tin_history = []
    return dt


def _make_governance(decision=GovernanceDecision.ADAPT_ON):
    """Return a minimal SmartPIGovernance mock that always allows learning."""
    gov = MagicMock()
    gov.decide_update.return_value = (decision, FreezeReason.NONE)
    return gov


def _call_update(win, dt_min, current_temp, ext_temp, u_active,
                 estimator=None, dt_est=None, governance=None,
                 now=None):
    """Convenience wrapper around LearningWindowManager.update()."""
    import time as _time
    if estimator is None:
        estimator = _make_estimator()
    if dt_est is None:
        dt_est = _make_dt_est()
    if governance is None:
        governance = _make_governance()
    if now is None:
        now = _time.monotonic()
    return win.update(
        dt_min=dt_min,
        current_temp=current_temp,
        ext_temp=ext_temp,
        u_active=u_active,
        estimator=estimator,
        governance=governance,
        now=now,
    )


# ---------------------------------------------------------------------------
# Welford accuracy
# ---------------------------------------------------------------------------

def test_welford_incremental_accuracy():
    """Welford algorithm should produce the correct variance on known data."""
    win = LearningWindowManager("test")

    samples = [0.30, 0.35, 0.32, 0.38, 0.31, 0.36, 0.33]
    for s in samples:
        win._update_u_stats(s)

    expected_mean = sum(samples) / len(samples)
    expected_std = math.sqrt(
        sum((x - expected_mean) ** 2 for x in samples) / (len(samples) - 1)
    )

    assert abs(win._u_mean - expected_mean) < 1e-9
    assert abs(win._u_std - expected_std) < 1e-9


# ---------------------------------------------------------------------------
# u_cv with low mean guard
# ---------------------------------------------------------------------------

def test_u_cv_low_mean_guard():
    """When mean(u) < U_CV_MIN_MEAN, CV must be forced to 0 (no division by ~0)."""
    win = LearningWindowManager("test")

    # mean stays well below U_CV_MIN_MEAN (0.05)
    for _ in range(5):
        win._update_u_stats(0.02)

    assert win._u_mean < U_CV_MIN_MEAN
    assert win._u_cv == 0.0


# ---------------------------------------------------------------------------
# Reset clears variance state
# ---------------------------------------------------------------------------

def test_u_stats_reset_on_window_reset():
    """After reset(), _u_count/_u_mean/_u_m2 must be zeroed."""
    win = LearningWindowManager("test")

    for v in [0.30, 0.40, 0.35]:
        win._update_u_stats(v)

    assert win._u_count == 3

    win.reset()

    assert win._u_count == 0
    assert win._u_mean == 0.0
    assert win._u_m2 == 0.0
    assert not win.active


# ---------------------------------------------------------------------------
# Scenario 1 — PI modulates between 30% and 40% → window survives
# ---------------------------------------------------------------------------

def test_learning_window_stable_pi_modulation():
    """PI modulating between 30-40%: CV ~0.09 << 0.30 → window must stay open."""
    import time as _time
    win = LearningWindowManager("test")
    est = _make_estimator()
    dt_est = _make_dt_est()
    gov = _make_governance()

    base_now = _time.monotonic()
    base_temp = 19.0

    powers = [0.30, 0.32, 0.35, 0.33, 0.38, 0.36, 0.31, 0.34, 0.37, 0.30]

    for i, u in enumerate(powers):
        now = base_now + i * 60.0
        temp = base_temp - i * 0.005  # slow heating
        win.update(
            dt_min=1.0,
            current_temp=temp,
            ext_temp=10.0,
            u_active=u,
            estimator=est,
            governance=gov,
            now=now,
        )
        # Window should remain active throughout all cycles
        if i >= 1:  # window starts on cycle 0
            assert win.active, f"Window closed at cycle {i} with u={u}"

    # CV should be well below threshold
    assert win._u_cv < U_CV_MAX


# ---------------------------------------------------------------------------
# Scenario 2 — Power jumps 0% → 80% → early submit or skip (CV >> 0.30)
# ---------------------------------------------------------------------------

def test_learning_window_regime_change_rejected():
    """Power jump in an ON window (u≈0.35 → 0.0): CV >> 0.30, window must close.

    The CV guard reads the running stats of the *previous* samples before adding
    the current sample. So after one anomalous sample is accumulated, the second
    anomalous sample triggers the guard (CV based on 1 anomaly + N normal samples).
    """
    import time as _time
    win = LearningWindowManager("test")
    est = _make_estimator()
    dt_est = _make_dt_est()
    gov = _make_governance()

    base_now = _time.monotonic()

    # Build an ON window: 5 cycles at u=0.35 (mean=0.35, std→0, CV→0)
    for i in range(5):
        now = base_now + i * 60.0
        temp = 19.0 + i * 0.05  # temperature rising slowly (heater ON)
        win.update(
            dt_min=1.0,
            current_temp=temp,
            ext_temp=10.0,
            u_active=0.35,
            estimator=est,
            governance=gov,
            now=now,
        )

    assert win.active, "Window should be active after 5 ON cycles"

    # Inject u=0.0: first injection accumulates (CV from 5×0.35 = 0 → no trigger yet)
    win.update(
        dt_min=1.0,
        current_temp=19.25,
        ext_temp=10.0,
        u_active=0.0,
        estimator=est,
        governance=gov,
        now=base_now + 5 * 60.0,
    )

    # Second injection: CV based on 5×0.35 + 1×0.0 samples → CV ≈ 0.49 >> 0.30 → TRIGGERS
    win.update(
        dt_min=1.0,
        current_temp=19.30,
        ext_temp=10.0,
        u_active=0.0,
        estimator=est,
        governance=gov,
        now=base_now + 6 * 60.0,
    )

    # Window should have closed (early submit or skip)
    assert not win.active, "Window should have closed after regime change detection"


# ---------------------------------------------------------------------------
# Scenario 3 — Constant power → CV = 0 (non-regression)
# ---------------------------------------------------------------------------

def test_learning_window_constant_power():
    """Constant power: CV must be 0 and window must stay open (non-regression)."""
    import time as _time
    win = LearningWindowManager("test")
    est = _make_estimator()
    dt_est = _make_dt_est()
    gov = _make_governance()

    base_now = _time.monotonic()

    for i in range(8):
        win.update(
            dt_min=1.0,
            current_temp=19.0 + i * 0.01,
            ext_temp=10.0,
            u_active=0.50,
            estimator=est,
            governance=gov,
            now=base_now + i * 60.0,
        )

    assert win.active, "Window must stay open with constant power"
    assert win._u_cv < 1e-6, f"CV should be ~0 for constant power, got {win._u_cv}"


# ---------------------------------------------------------------------------
# Scenario 4 — Wide PI modulation 20%→50% (CV ~0.28 < 0.30)
# ---------------------------------------------------------------------------

def test_learning_window_wide_modulation_limit():
    """PI modulation in [0.28, 0.42]: CV ~0.13 << 0.30, window must stay open.

    This range represents a typical PI regulation with moderate oscillation.
    The theoretical CV for a uniform [0.28, 0.42] distribution is ≈ 0.116.
    """
    import time as _time
    win = LearningWindowManager("test")
    est = _make_estimator()
    dt_est = _make_dt_est()
    gov = _make_governance()

    base_now = _time.monotonic()
    # Uniform sweep [0.28, 0.42] — CV ≈ 0.13 < 0.30
    # 9 cycles × 1 min; the window's temperature history is empty so robust_dTdt_per_min returns None,
    # the slope gate keeps the window open (extending) rather than submitting.
    powers = [0.28, 0.30, 0.32, 0.35, 0.38, 0.40, 0.42, 0.40, 0.37]

    for i, u in enumerate(powers):
        win.update(
            dt_min=1.0,
            current_temp=19.0 + i * 0.008,
            ext_temp=10.0,
            u_active=u,
            estimator=est,
            governance=gov,
            now=base_now + i * 60.0,
        )

    cv = win._u_cv
    assert cv < U_CV_MAX, f"CV={cv:.3f} should be < {U_CV_MAX} for 28-42% modulation"
    assert win.active, "Window should stay open"


# ---------------------------------------------------------------------------
# Scenario 5 — Extreme variation 5%→95% → CV >> 0.30, rejected
# ---------------------------------------------------------------------------

def test_learning_window_extreme_variation():
    """Power between 5% and 95%: CV >> 0.30, window must close."""
    import time as _time
    win = LearningWindowManager("test")
    est = _make_estimator()
    dt_est = _make_dt_est()
    gov = _make_governance()

    base_now = _time.monotonic()
    powers = [0.05, 0.95, 0.05, 0.95, 0.05, 0.95]

    closed = False
    for i, u in enumerate(powers):
        win.update(
            dt_min=1.0,
            current_temp=19.0 + i * 0.1,
            ext_temp=10.0,
            u_active=u,
            estimator=est,
            governance=gov,
            now=base_now + i * 60.0,
        )
        if not win.active and i >= 2:
            closed = True
            break

    assert closed, "Window should have closed due to extreme power variation (CV >> 0.30)"


# ---------------------------------------------------------------------------
# Delivery pauses (heating unavailable): checks on the command, a on the delivered power
# ---------------------------------------------------------------------------

def _paused_run(on_min: int, off_min: int, with_delivered: bool, minutes: int = 60):
    """Full command with the heat delivered on_min minutes out of every on_min + off_min; return the estimator and the
    reasons. ``with_delivered`` False feeds the delivered power as the command."""
    from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_HEAT
    from custom_components.vtherm_smartpi.smartpi.ab_estimator import ABEstimator
    from custom_components.vtherm_smartpi.smartpi.const import AB_A_SOFT_GATE_MIN_B

    est = ABEstimator()
    est.b = 3.0e-4
    est.b_meas_hist.extend([3.0e-4] * AB_A_SOFT_GATE_MIN_B)
    win = LearningWindowManager("t")
    raw = []
    win.temperatures.raw = raw
    reasons = []
    for k in range(minutes):
        now = 1000.0 + 60.0 * k
        temp = round(19.0 + 0.03 * k, 2)
        raw.append((now, temp))
        delivered = 1.0 if k % (on_min + off_min) < on_min else 0.0
        extra = {"u_delivered": delivered} if with_delivered else {}
        win.update(
            dt_min=1.0, current_temp=temp, ext_temp=5.0, u_active=1.0 if with_delivered else delivered,
            estimator=est, governance=_make_governance(), now=now, hvac_mode=VThermHvacMode_HEAT,
            target_temp=21.0, raw_temp=temp, min_active_window_min=10.0, **extra,
        )
        reasons.append(est.learn_last_reason)
    return est, reasons


def test_delivery_pauses_do_not_make_the_power_unstable_and_a_reads_the_delivered_average():
    est, reasons = _paused_run(3, 4, with_delivered=True)
    assert est.a_meas_hist, reasons
    assert not any("power instability" in r or "power step" in r for r in reasons)
    u = est._a_obs_hist[0][2]
    assert 0.3 < u < 0.8                               # the delivered share, not the full command
    # the same delivered power fed as the command breaks every window
    est_zero, reasons_zero = _paused_run(3, 4, with_delivered=False)
    assert not est_zero.a_meas_hist
    assert any("power instability" in r or "power step" in r or "shorter_than_cycle" in r for r in reasons_zero)


def test_a_window_with_the_heat_mostly_unavailable_is_skipped():
    est, reasons = _paused_run(1, 11, with_delivered=True)
    assert not est.a_meas_hist
    assert "skip: heating unavailable for most of the window" in reasons


def test_an_active_window_with_delivery_pauses_spans_a_full_cycle_of_the_heating_unavailable_entity():
    """Burner cycles longer than the switch cycle: an active window that saw a delivery pause is not submitted before it
    holds one full on/off cycle of the entity (three changes), so its delivered average covers a whole cycle."""
    from unittest.mock import patch

    windows = []
    real_learn = __import__(
        "custom_components.vtherm_smartpi.smartpi.ab_estimator", fromlist=["ABEstimator"]).ABEstimator.learn

    def spy(self, *args, **kwargs):
        start, end = kwargs["power_window"]
        windows.append(end - start)
        return real_learn(self, *args, **kwargs)

    with patch("custom_components.vtherm_smartpi.smartpi.ab_estimator.ABEstimator.learn", spy):
        _est, reasons = _paused_run(8, 10, with_delivered=True, minutes=180)
    assert windows and min(windows) >= 18 * 60.0, (windows, reasons)
    assert any("active_window_shorter_than_heating_cycle" in r for r in reasons)


def test_an_active_window_without_delivery_pause_keeps_the_switch_cycle_minimum_only():
    from custom_components.vtherm_smartpi.smartpi.learning_window import HEAT_CYCLE_CHANGES

    win = LearningWindowManager("t")
    assert HEAT_CYCLE_CHANGES == 3 and win._short_of_heat_cycle() is False   # no pause: no entity cycle rule
    win._paused_s, win._heat_changes = 60.0, 2
    assert win._short_of_heat_cycle() is True
    win._heat_changes = 3
    assert win._short_of_heat_cycle() is False
