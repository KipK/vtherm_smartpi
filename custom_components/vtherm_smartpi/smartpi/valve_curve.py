"""Static valve actuator linearization for SmartPI."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Protocol


def clamp_unit(value: float) -> float:
    """Clamp one value to [0, 1]."""
    return min(max(float(value), 0.0), 1.0)


@dataclass(slots=True, frozen=True)
class ValveCurveParams:
    """Parameters of the two-slope valve characteristic in percent units."""

    min_valve: float
    knee_valve: float
    max_valve: float

    def __post_init__(self) -> None:
        """Reject parameters that would make the curve ambiguous."""
        if not (0.0 <= self.min_valve < self.knee_valve < self.max_valve <= 100.0):
            raise ValueError("invalid valve curve valve breakpoints")


# Demand (in percent) above which the valve opening rises from knee_valve to
# max_valve. Fixed: it is not a user setting.
VALVE_KNEE_DEMAND = 90.0

# Versatile Thermostat applies valve positions in whole percents
# (round(on_percent * 100) before the dpercent and period filters).
VALVE_POSITION_STEP = 0.01

VALVE_CURVE_DEFAULTS = ValveCurveParams(
    min_valve=7.0,
    knee_valve=15.0,
    max_valve=100.0,
)


class ValveCurveProtocol(Protocol):
    """Common interface for actuator linearization curves."""

    @property
    def params(self) -> ValveCurveParams | None:
        """Return curve parameters when the actuator needs linearization."""

    def apply(self, demand_unit: float) -> float:
        """Convert linear demand in [0, 1] to actuator command in [0, 1]."""

    def invert(self, actuator_unit: float) -> float:
        """Convert actuator feedback in [0, 1] to linear demand in [0, 1]."""


class IdentityValveCurve:
    """Identity mapping for linear actuators."""

    params = None

    def apply(self, demand_unit: float) -> float:
        """Return the demand unchanged."""
        return clamp_unit(demand_unit)

    def invert(self, actuator_unit: float) -> float:
        """Return the actuator value unchanged."""
        return clamp_unit(actuator_unit)


class TwoSlopeValveCurve:
    """Two-slope static nonlinearity for TRV-like actuators."""

    def __init__(self, params: ValveCurveParams = VALVE_CURVE_DEFAULTS) -> None:
        """Initialize the curve with validated parameters."""
        self._params = params

    @property
    def params(self) -> ValveCurveParams:
        """Return current curve parameters."""
        return self._params

    def apply(self, demand_unit: float) -> float:
        """Map linear model demand to valve position."""
        demand = clamp_unit(demand_unit) * 100.0
        p = self._params
        if demand <= 0.0:
            return 0.0
        if demand <= VALVE_KNEE_DEMAND:
            valve = p.min_valve + (demand / VALVE_KNEE_DEMAND) * (
                p.knee_valve - p.min_valve
            )
        else:
            valve = p.knee_valve + (
                (demand - VALVE_KNEE_DEMAND) / (100.0 - VALVE_KNEE_DEMAND)
            ) * (p.max_valve - p.knee_valve)
        return clamp_unit(valve / 100.0)

    def invert(self, actuator_unit: float) -> float:
        """Map valve position to equivalent linear model demand."""
        valve = clamp_unit(actuator_unit) * 100.0
        p = self._params
        if valve < p.min_valve:
            return 0.0
        if valve <= p.knee_valve:
            demand = (valve - p.min_valve) * VALVE_KNEE_DEMAND / (
                p.knee_valve - p.min_valve
            )
        else:
            demand = VALVE_KNEE_DEMAND + (valve - p.knee_valve) * (
                100.0 - VALVE_KNEE_DEMAND
            ) / (p.max_valve - p.knee_valve)
        return clamp_unit(demand / 100.0)


def applied_output_deviates(
    curve: ValveCurveProtocol,
    valve_mode: bool,
    requested: float,
    applied: float,
    epsilon: float,
) -> bool:
    """Return True when the applied linear output is not the rendering of the request.

    A switch output must match the request within epsilon. A valve position is
    the actuator request rounded to VALVE_POSITION_STEP, so the request renders
    to the applied position whenever its actuator image lies within half a step
    of it, i.e. inside the linear image of that half-step interval (the curve is
    monotonic), widened by epsilon.
    """
    if not valve_mode:
        return abs(requested - applied) > epsilon
    position = curve.apply(applied)
    half_step = 0.5 * VALVE_POSITION_STEP
    low = curve.invert(position - half_step) - epsilon
    high = curve.invert(position + half_step) + epsilon
    return not low <= requested <= high


@dataclass(slots=True, frozen=True)
class OpeningRemap:
    """Opening remap Versatile Thermostat applies to the valve command, in percent.

    A command below the threshold closes the valve; from the threshold up, the
    command range [threshold, 100] maps linearly onto [min_opening, max_opening].
    """

    threshold: float
    min_opening: float
    max_opening: float

    def __post_init__(self) -> None:
        """Reject a remap that cannot be inverted."""
        if not (0.0 <= self.threshold < 100.0):
            raise ValueError("invalid opening threshold")
        if not (0.0 <= self.min_opening < self.max_opening <= 100.0):
            raise ValueError("invalid opening range")

    @property
    def is_identity(self) -> bool:
        """Return True when the remap leaves every whole-percent command unchanged."""
        return self.threshold <= 0.5 and self.min_opening == 0.0 and self.max_opening == 100.0

    @property
    def _lowest_command(self) -> float:
        """Smallest whole-percent command that opens the valve."""
        return max(1.0, float(math.ceil(self.threshold)))

    def opening(self, command: float) -> float:
        """Valve opening (percent) for a command (percent)."""
        if command <= 0.0 or command < self.threshold:
            return 0.0
        span = (self.max_opening - self.min_opening) / (100.0 - self.threshold)
        return min(self.max_opening, self.min_opening + span * (command - self.threshold))

    def command(self, opening: float) -> float:
        """Command (percent) that makes the remap give an opening (percent)."""
        if opening <= 0.0:
            return 0.0
        span = (100.0 - self.threshold) / (self.max_opening - self.min_opening)
        command = self.threshold + span * (opening - self.min_opening)
        return min(100.0, max(self._lowest_command, command))


class RemapCompensatedValveCurve:
    """Valve curve followed by the inverse of the Versatile Thermostat opening remap.

    The curve gives the physical valve opening; the command sent to Versatile
    Thermostat is the one its remap turns into that opening.
    """

    def __init__(self, curve: ValveCurveProtocol, remap: OpeningRemap) -> None:
        """Wrap a curve with the inverse of one remap."""
        self._curve = curve
        self._remap = remap

    @property
    def params(self) -> ValveCurveParams | None:
        """Return the parameters of the wrapped curve."""
        return self._curve.params

    @property
    def remap(self) -> OpeningRemap:
        """Return the compensated remap."""
        return self._remap

    def apply(self, demand_unit: float) -> float:
        """Map linear demand to the command sent to Versatile Thermostat."""
        opening = self._curve.apply(demand_unit) * 100.0
        return clamp_unit(self._remap.command(opening) / 100.0)

    def invert(self, actuator_unit: float) -> float:
        """Map a Versatile Thermostat command to linear demand."""
        opening = self._remap.opening(clamp_unit(actuator_unit) * 100.0)
        return self._curve.invert(opening / 100.0)


def build_valve_curve(
    enabled: bool,
    params: ValveCurveParams | None = None,
    remap: OpeningRemap | None = None,
) -> ValveCurveProtocol:
    """Build the static actuator linearization curve.

    With linearization, a Versatile Thermostat opening remap is compensated so
    that the curve breakpoints stay physical valve openings.
    """
    if not enabled:
        return IdentityValveCurve()
    curve = TwoSlopeValveCurve(params or VALVE_CURVE_DEFAULTS)
    if remap is None or remap.is_identity:
        return curve
    return RemapCompensatedValveCurve(curve, remap)
