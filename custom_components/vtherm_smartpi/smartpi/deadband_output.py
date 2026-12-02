"""Deadband-safe output shaping for SmartPI."""
from __future__ import annotations


def deadband_proportional_error(
    *,
    error_p: float,
    deadband_c: float,
    freeze_deadband: bool,
) -> tuple[float, str]:
    """Return the proportional error to use for PI output calculation and its mode.

    In the core deadband P is 0. Outside it, P acts on the part of the error
    beyond the deadband, so that it resumes continuously from 0 at the edge.
    """
    if freeze_deadband:
        return 0.0, "deadband_frozen"

    threshold = max(float(deadband_c), 0.0)
    abs_error = abs(error_p)
    if abs_error <= threshold:
        return 0.0, "off"

    sign = 1.0 if error_p >= 0.0 else -1.0
    return sign * (abs_error - threshold), "deadzone_edge"
