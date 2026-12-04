"""Tests for SmartPI deadband output shaping and the integral speed inside the deadband."""

import pytest

from custom_components.vtherm_smartpi.smartpi.controller import SmartPIController
from custom_components.vtherm_smartpi.smartpi.deadband_output import (
    deadband_proportional_error,
    deadband_proportional_share,
)


def test_core_deadband_zeroes_p():
    error_p_db, mode = deadband_proportional_error(error_p=0.07, deadband_c=0.10, freeze_deadband=True)

    assert error_p_db == 0.0
    assert mode == "deadband_frozen"


@pytest.mark.parametrize(
    ("error_p", "expected_error", "expected_mode"),
    [
        (0.07, 0.0, "off"),
        (0.10, 0.0, "off"),
        (0.12, 0.02, "deadzone_edge"),
        (-0.07, 0.0, "off"),
        (-0.10, 0.0, "off"),
        (-0.12, -0.02, "deadzone_edge"),
    ],
)
def test_outside_core_p_acts_on_the_excess_over_the_deadband(error_p, expected_error, expected_mode):
    error_p_db, mode = deadband_proportional_error(error_p=error_p, deadband_c=0.10, freeze_deadband=False)

    assert error_p_db == pytest.approx(expected_error)
    assert mode == expected_mode


@pytest.mark.parametrize("sign", [1.0, -1.0])
def test_p_resumes_continuously_at_the_core_boundary(sign):
    deadband_c = 0.10
    epsilon = 1e-6

    inside, inside_mode = deadband_proportional_error(
        error_p=sign * (deadband_c - epsilon), deadband_c=deadband_c, freeze_deadband=True
    )
    boundary, boundary_mode = deadband_proportional_error(
        error_p=sign * deadband_c, deadband_c=deadband_c, freeze_deadband=False
    )
    outside, outside_mode = deadband_proportional_error(
        error_p=sign * (deadband_c + epsilon), deadband_c=deadband_c, freeze_deadband=False
    )

    assert inside == 0.0
    assert boundary == 0.0
    assert outside == pytest.approx(sign * epsilon)
    assert (inside_mode, boundary_mode, outside_mode) == ("deadband_frozen", "off", "deadzone_edge")


@pytest.mark.parametrize("error_p", [0.12, -0.12])
def test_zero_deadband_preserves_raw_proportional_error(error_p):
    error_p_db, mode = deadband_proportional_error(error_p=error_p, deadband_c=0.0, freeze_deadband=False)

    assert error_p_db == pytest.approx(error_p)
    assert mode == "deadzone_edge"


# --- Integral speed inside the deadband ---------------------------------------------------------------------------

KP = 1.0
KI = 0.01
U_FF = 0.30
DT = 10.0
DB = 0.05


def _tick(ctl, error, *, ratio, in_deadband=True, core=True, hold=False, proportional=False):
    return ctl.compute_pwm(
        error=error,
        error_p=error,
        kp=KP,
        ki=KI,
        u_ff=U_FF,
        dt_min=DT,
        in_deadband=in_deadband,
        integrator_hold=hold,
        deadband_c=DB,
        core_deadband=core,
        deadband_integral_ratio=ratio,
        deadband_proportional=proportional,
    )


def _ctl(integral=-5.0):
    ctl = SmartPIController("deadband_integral")
    ctl.integral = integral
    return ctl


def test_ratio_zero_freezes_the_integral_in_the_core():
    ctl = _ctl()

    u = _tick(ctl, -0.03, ratio=0.0)

    assert ctl.integral == pytest.approx(-5.0)
    assert ctl.last_i_mode == "I:FREEZE(deadband)"
    assert ctl.deadband_power_source == "ff_plus_pi"
    assert u == pytest.approx(U_FF + KI * -5.0)


@pytest.mark.parametrize("error", [-0.03, 0.03])
def test_core_integral_runs_at_the_ratio_in_both_directions(error):
    """A positive error below the overshoot clamp threshold still raises the integral inside the deadband."""
    ctl = _ctl()

    u = _tick(ctl, error, ratio=0.25)

    assert ctl.integral == pytest.approx(-5.0 + 0.25 * error * DT)
    assert ctl.last_i_mode == "I:RUN(deadband)"
    assert ctl.last_error_p_db == 0.0
    assert ctl.deadband_p_mode == "deadband_frozen"
    assert ctl.deadband_power_source == "none"
    assert u == pytest.approx(U_FF + KI * ctl.integral)


@pytest.mark.parametrize("error", [-0.03, 0.03])
def test_core_p_acts_on_its_deadband_share_with_the_option(error):
    ctl = _ctl()

    u = _tick(ctl, error, ratio=0.25, proportional=True)

    assert ctl.integral == pytest.approx(-5.0 + 0.25 * error * DT)
    assert ctl.last_error_p_db == pytest.approx(0.5 * error)
    assert ctl.deadband_p_mode == "deadband_reduced"
    assert u == pytest.approx(U_FF + KP * 0.5 * error + KI * ctl.integral)


def test_full_ratio_integrates_at_the_normal_speed():
    ctl = _ctl()

    _tick(ctl, -0.03, ratio=1.0)

    assert ctl.integral == pytest.approx(-5.0 - 0.03 * DT)
    assert ctl.last_i_mode == "I:RUN(deadband)"


def test_shell_integral_runs_at_the_ratio_with_p_on_the_excess():
    ctl = _ctl()

    u = _tick(ctl, -0.06, ratio=0.25, in_deadband=True, core=False)

    assert ctl.integral == pytest.approx(-5.0 + 0.25 * -0.06 * DT)
    assert ctl.last_i_mode == "I:RUN(deadband)"
    assert ctl.last_error_p_db == pytest.approx(-0.01)
    assert u == pytest.approx(U_FF + KP * -0.01 + KI * ctl.integral)


def test_shell_p_adds_its_deadband_share_with_the_option():
    ctl = _ctl()

    u = _tick(ctl, -0.06, ratio=0.25, in_deadband=True, core=False, proportional=True)

    assert ctl.last_error_p_db == pytest.approx(-0.01 - 0.5 * DB)
    assert u == pytest.approx(U_FF + KP * (-0.01 - 0.5 * DB) + KI * ctl.integral)


def test_ratio_zero_keeps_p_at_zero_in_the_core_with_the_option():
    ctl = _ctl()

    _tick(ctl, -0.03, ratio=0.0, proportional=True)

    assert ctl.last_error_p_db == 0.0
    assert ctl.deadband_p_mode == "deadband_frozen"


def test_outside_the_deadband_the_ratio_does_not_apply():
    ctl = _ctl()

    _tick(ctl, 0.03, ratio=0.25, in_deadband=False, core=False)

    # Normal integral with the overshoot clamp: a positive step below 0.04 C is blocked.
    assert ctl.integral == pytest.approx(-5.0)
    assert ctl.last_i_mode == "I:CLAMP(near_ovr)"


def test_another_hold_keeps_the_core_integral_frozen():
    ctl = _ctl()

    _tick(ctl, -0.03, ratio=0.25, hold=True)

    assert ctl.integral == pytest.approx(-5.0)
    assert ctl.last_i_mode == "I:FREEZE(deadband)"


def test_an_active_integral_hold_freezes_the_core_for_the_tick_that_clears_it():
    ctl = _ctl()
    ctl.start_integral_hold("window_resume")

    _tick(ctl, -0.03, ratio=0.25)

    assert ctl.integral == pytest.approx(-5.0)
    assert ctl.last_i_mode == "I:FREEZE(deadband)"
    assert not ctl.integral_hold_active

    _tick(ctl, -0.03, ratio=0.25)

    assert ctl.last_i_mode == "I:RUN(deadband)"


def test_a_shell_hold_from_the_caller_holds_the_integral():
    ctl = _ctl()

    _tick(ctl, -0.06, ratio=0.25, in_deadband=True, core=False, hold=True)

    assert ctl.integral == pytest.approx(-5.0)
    assert ctl.last_i_mode == "I:HOLD"


def test_saturation_against_the_error_still_blocks_the_slow_integral():
    ctl = _ctl(integral=-40.0)  # u_ff + ki * I = 0.30 - 0.40 < 0: SAT_LO

    _tick(ctl, -0.03, ratio=0.25)

    assert ctl.integral == pytest.approx(-40.0)
    assert ctl.last_i_mode == "I:SKIP(SAT_LO)"


# --- Proportional share inside the deadband ----------------------------------------------------------------------


@pytest.mark.parametrize(("ratio", "share"), [(0.0, 0.0), (0.25, 0.5), (0.5, 0.5 ** 0.5), (1.0, 1.0), (2.0, 1.0)])
def test_the_p_share_is_the_square_root_of_the_integral_speed(ratio, share):
    assert deadband_proportional_share(ratio) == pytest.approx(share)


@pytest.mark.parametrize(
    ("error_p", "freeze", "expected_error", "expected_mode"),
    [
        (0.03, True, 0.015, "deadband_reduced"),
        (-0.03, True, -0.015, "deadband_reduced"),
        (0.07, True, 0.025, "deadband_reduced"),
        (0.03, False, 0.015, "deadzone_reduced"),
        (-0.05, False, -0.025, "deadzone_reduced"),
        (0.08, False, 0.055, "deadzone_edge"),
        (-0.08, False, -0.055, "deadzone_edge"),
    ],
)
def test_reduced_p_inside_and_excess_plus_share_outside(error_p, freeze, expected_error, expected_mode):
    error_p_db, mode = deadband_proportional_error(error_p=error_p, deadband_c=0.05, freeze_deadband=freeze, p_share=0.5)

    assert error_p_db == pytest.approx(expected_error)
    assert mode == expected_mode


@pytest.mark.parametrize("share", [0.3, 0.5, 1.0])
@pytest.mark.parametrize("sign", [1.0, -1.0])
def test_reduced_p_is_continuous_at_the_edge(share, sign):
    deadband_c = 0.05
    epsilon = 1e-9
    inside, _ = deadband_proportional_error(
        error_p=sign * (deadband_c - epsilon), deadband_c=deadband_c, freeze_deadband=True, p_share=share
    )
    outside, _ = deadband_proportional_error(
        error_p=sign * (deadband_c + epsilon), deadband_c=deadband_c, freeze_deadband=False, p_share=share
    )

    assert outside == pytest.approx(inside, abs=1e-8)


def test_a_full_share_is_the_plain_proportional_error():
    for error_p in (-0.2, -0.05, -0.01, 0.0, 0.02, 0.05, 0.3):
        error_p_db, _ = deadband_proportional_error(error_p=error_p, deadband_c=0.05, freeze_deadband=False, p_share=1.0)
        assert error_p_db == pytest.approx(error_p)
