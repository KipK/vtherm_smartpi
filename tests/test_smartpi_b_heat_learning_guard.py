"""Tests for heat-mode B learning guards."""
from unittest.mock import ANY, MagicMock, patch

from custom_components.vtherm_smartpi.hvac_mode import (
    VThermHvacMode_COOL,
    VThermHvacMode_HEAT,
)
from custom_components.vtherm_smartpi.smartpi.const import (
    FreezeReason,
    GovernanceDecision,
)
from custom_components.vtherm_smartpi.smartpi.learning_window import LearningWindowManager


def _make_estimator():
    est = MagicMock()
    est.learn_skip_count = 0
    est.learn_last_reason = ""
    est.learn_ok_count_b = 0
    return est


def _make_dt_est():
    dt = MagicMock()
    dt.deadtime_heat_reliable = False
    dt.deadtime_heat_s = None
    dt.deadtime_cool_reliable = False
    dt.deadtime_cool_s = None
    dt.tin_history = [(0.0, 20.0), (60.0, 19.9), (120.0, 19.8)]
    return dt


def _make_governance():
    gov = MagicMock()
    gov.decide_update.return_value = (GovernanceDecision.ADAPT_ON, FreezeReason.NONE)
    return gov


def _update_once(
    win,
    est,
    *,
    current_temp,
    ext_temp,
    target_temp,
    hvac_mode=VThermHvacMode_HEAT,
    slope=-0.1,
):
    win.temperatures.raw = _make_dt_est().tin_history
    with patch(
        "custom_components.vtherm_smartpi.smartpi.ab_estimator.ABEstimator.robust_dTdt_per_min",
        return_value=(slope, "test_slope", 3),
    ):
        win.update(
            dt_min=1.0,
            current_temp=current_temp,
            ext_temp=ext_temp,
            u_active=0.0,
            estimator=est,
            governance=_make_governance(),
            now=120.0,
            hvac_mode=hvac_mode,
            target_temp=target_temp,
        )


def test_b_learning_skipped_when_outdoor_is_too_warm_in_heat():
    """B learning must not run when heat loss gradient is not present."""
    win = LearningWindowManager("test")
    est = _make_estimator()

    _update_once(
        win,
        est,
        current_temp=20.0,
        ext_temp=21.0,
        target_temp=19.0,
    )

    assert est.learn_ok_count_b == 0
    assert est.learn_last_reason == (
        "skip: b heat mode - insufficient heat-loss gradient"
    )
    est.learn.assert_not_called()


def test_b_learning_skipped_when_outdoor_is_close_to_target_in_heat():
    """B learning must not run when outdoor temperature is too close to target."""
    win = LearningWindowManager("test")
    est = _make_estimator()

    _update_once(
        win,
        est,
        current_temp=21.0,
        ext_temp=18.8,
        target_temp=20.0,
    )

    assert est.learn_ok_count_b == 0
    assert est.learn_last_reason == "skip: b heat mode - outdoor too close to target"
    est.learn.assert_not_called()


def test_b_learning_allowed_when_real_heat_loss_gradient_exists():
    """B learning remains eligible when the heat-loss context is valid."""
    win = LearningWindowManager("test")
    est = _make_estimator()

    _update_once(
        win,
        est,
        current_temp=21.0,
        ext_temp=8.0,
        target_temp=20.0,
    )

    est.learn.assert_called_once_with(
        dT_int_per_min=-0.1,
        u=0.0,
        residual_power=0.0,
        power_window=ANY,
        episode=ANY,
        episode_unobserved=ANY,
        t_int=21.0,
        t_ext=8.0,
        hvac_mode=VThermHvacMode_HEAT,
        power_scale=1.0,
    )
    assert est.learn_last_reason not in {
        "skip: b heat mode - insufficient heat-loss gradient",
        "skip: b heat mode - outdoor too close to target",
    }


def test_b_learning_skipped_without_passive_heat_gain_in_cool():
    """COOL B learning requires outdoor heat gain, symmetric to HEAT loss."""
    win = LearningWindowManager("test")
    est = _make_estimator()

    _update_once(
        win,
        est,
        current_temp=20.0,
        ext_temp=18.0,
        target_temp=21.0,
        hvac_mode=VThermHvacMode_COOL,
        slope=0.1,
    )

    est.learn.assert_not_called()
    assert est.learn_last_reason == (
        "skip: b cool mode - insufficient heat-gain gradient"
    )


def test_b_learning_allowed_with_passive_heat_gain_in_cool():
    """COOL OFF windows publish positive B from a rising room temperature."""
    win = LearningWindowManager("test")
    est = _make_estimator()

    _update_once(
        win,
        est,
        current_temp=20.0,
        ext_temp=30.0,
        target_temp=21.0,
        hvac_mode=VThermHvacMode_COOL,
        slope=0.1,
    )

    est.learn.assert_called_once_with(
        dT_int_per_min=0.1,
        u=0.0,
        residual_power=0.0,
        power_window=ANY,
        episode=ANY,
        episode_unobserved=ANY,
        t_int=20.0,
        t_ext=30.0,
        hvac_mode=VThermHvacMode_COOL,
        power_scale=1.0,
    )


def test_a_and_b_windows_are_passed_with_the_same_definition():
    """The a window carries its start and end as the b window does (data end - window length, data end)."""
    windows = {}
    for name, u_active in (("b", 0.0), ("a", 1.0)):
        win = LearningWindowManager("test")
        est = _make_estimator()
        win.temperatures.raw = _make_dt_est().tin_history
        with patch(
            "custom_components.vtherm_smartpi.smartpi.ab_estimator.ABEstimator.robust_dTdt_per_min",
            return_value=(-0.1 if name == "b" else 0.1, "test_slope", 3),
        ):
            win.update(
                dt_min=1.0,
                current_temp=21.0,
                ext_temp=8.0,
                u_active=u_active,
                estimator=est,
                governance=_make_governance(),
                now=120.0,
                hvac_mode=VThermHvacMode_HEAT,
                target_temp=20.0,
            )
        est.learn.assert_called_once()
        windows[name] = est.learn.call_args.kwargs["power_window"]
    assert windows["a"] == windows["b"]
    assert windows["a"][1] > windows["a"][0]
