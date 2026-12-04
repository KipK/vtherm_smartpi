"""Deadband-safe output shaping for SmartPI."""
from __future__ import annotations

import math


def deadband_proportional_share(deadband_integral_ratio: float) -> float:
    """Return the share of the proportional gain kept inside the deadband.

    It is the square root of the integral speed inside the deadband: with P and I
    scaled this way the integral-dominated loop inside the deadband keeps at least
    the damping of the full PI, so that a running deadband integral does not swing
    the room slowly from one edge to the other. 0 keeps P at 0 (frozen integral).
    """
    ratio = min(max(float(deadband_integral_ratio), 0.0), 1.0)
    return math.sqrt(ratio)


def deadband_proportional_error(
    *,
    error_p: float,
    deadband_c: float,
    freeze_deadband: bool,
    p_share: float = 0.0,
) -> tuple[float, str]:
    """Return the proportional error to use for PI output calculation and its mode.

    Inside the dead zone (|e| <= db) P acts on `p_share` of the error; in the
    core deadband on that share only. Outside the dead zone P acts on the
    excess beyond the deadband plus the share of the deadband itself, so that
    it is continuous at the edge. With `p_share` 0, P is 0 inside the deadband
    and resumes from 0 at the edge.
    """
    share = min(max(float(p_share), 0.0), 1.0)
    threshold = max(float(deadband_c), 0.0)
    inner = share * min(max(error_p, -threshold), threshold)

    if freeze_deadband:
        if share <= 0.0:
            return 0.0, "deadband_frozen"
        return inner, "deadband_reduced"

    abs_error = abs(error_p)
    if abs_error <= threshold:
        if share <= 0.0:
            return 0.0, "off"
        return inner, "deadzone_reduced"

    sign = 1.0 if error_p >= 0.0 else -1.0
    return sign * (abs_error - threshold) + inner, "deadzone_edge"
