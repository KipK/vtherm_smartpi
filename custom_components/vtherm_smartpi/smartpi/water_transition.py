"""Change of the hot-water heating curve option: the learned state follows the unit the command is expressed in.

With a water sensor the regulation works in power at the reference water temperature (smartpi/water_curve.py), in
which the heating rate ``a`` is ``a_actuator / phi`` and a command of the actuator share ``s`` is the power
``phi s``. Without it, and with the option off, the command is the actuator share itself. A state saved in one unit and
loaded (or, when the first factor is only known later, run) in the other is converted once:

- the heating rate of the heating mode wherever it lives (the active channel or the one set aside while cooling is
  active), its measurements, history, drift state, starting value and observations, the heating rates read by the
  calibration and the readings of the events (``ABEstimator.scale_a_channel``, ``LearningStart.scale_a``), at the
  heating factor (``WaterCurve.heating_factor``, the median of heating samples taken at least an hour apart): what
  was learned over many heating periods is converted at a factor corroborated by several samples, never at one
  reading of the water, which can be standing water cooling down while the boiler is stopped. A state saved before
  the heating samples existed is converted at the last factor in force;
- the state of the PI and the previous commands, at the factor in force, so that the power of the command does not
  jump (the integral term is kept bumpless by the gains recalculated at the next calculation);
- what holds the power of the command for a short time is forgotten (windows, balance pools, command history, phase of
  the event detector, record of the events); the room model, which identified its parameters on that power, starts
  again.

A state whose marker is absent is one saved in actuator units. Cooling, in which the option does nothing, is never
converted. Passing from "with sensor" to "without sensor" moves the holding power, which the regulation no longer adds,
into the integral; the other way round it takes it out of it. Passing to and from "off" keeps it as it is.
"""
from __future__ import annotations

import logging
from typing import TYPE_CHECKING, Any, Mapping

from ..hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from .feedforward import FFResult
from .water_curve import MODE_WITH_SENSOR, MODE_WITHOUT_SENSOR

if TYPE_CHECKING:
    from ..algo import SmartPI

_LOGGER = logging.getLogger(__name__)

STATE_KEY = "water_unit"
# What the holding power does at the first calculation after a change (see ``feedforward_step``).
_INTO_INTEGRAL = "into the integral"
_OUT_OF_INTEGRAL = "out of the integral"


class WaterTransition:
    """The unit the saved state is expressed in, and the conversion when it changes (``SmartPI.water_transition``)."""

    def __init__(self) -> None:
        self.power_unit = False       # the state is expressed in power (a sensor and a first factor were known)
        self.holding_power_off = False  # the holding power was not added (without sensor) when the state was saved
        self._move: str | None = None

    # -- persistence -------------------------------------------------------------------------------------------
    def save(self, algo: SmartPI) -> dict:
        """The marker; nothing while the state is in actuator units and the holding power was added."""
        water = algo.water
        # While a first factor is awaited the state still is the one that was loaded
        off = self.holding_power_off if water.mode == MODE_WITH_SENSOR and not self.power_unit else water.no_sensor
        if not self.power_unit and not off:
            return {}
        return {STATE_KEY: {"power_unit": self.power_unit, "holding_power_off": off}}

    def load(self, state: Mapping[str, Any], algo: SmartPI) -> None:
        """Read the marker; a state saved in power and loaded without a sensor is converted at once, with the last factor
        it saved. With a sensor and no marker the conversion waits for the first factor (``activate``)."""
        saved = state.get(STATE_KEY)
        saved = saved if isinstance(saved, Mapping) else {}
        self.power_unit = saved.get("power_unit") is True
        self.holding_power_off = saved.get("holding_power_off") is True
        self._move = None
        water = algo.water
        if not self.power_unit or water.mode == MODE_WITH_SENSOR:
            return
        phi = water.last_phi
        self.power_unit = False
        if phi is None:
            return
        self._convert(algo, water.heating_factor or phi, water.last_divisor, to_power=False, loaded=True)
        if water.mode == MODE_WITHOUT_SENSOR:
            self._move = _INTO_INTEGRAL

    # -- the first factor ----------------------------------------------------------------------------------------
    def activate(self, algo: SmartPI) -> None:
        """At a calculation: the first factor of a state saved in actuator units is known (it waits for the heating
        samples, smartpi/water_curve.py), the state is converted."""
        water = algo.water
        if self.power_unit or not water.dividing:
            return
        self._convert(algo, water.heating_factor or water.last_phi, water.phi, to_power=True, loaded=False)
        self.power_unit = True
        if self.holding_power_off:
            self.holding_power_off = False
            self._move = _OUT_OF_INTEGRAL

    # -- holding power -------------------------------------------------------------------------------------------
    def feedforward_step(self, learned: FFResult, applied: FFResult) -> float:
        """Step of the holding power to move into the integral at this calculation (see ``LearnedStepTransfer``): the
        learned holding power no longer added (``learned`` -> ``applied``), or the one that is added again."""
        move, self._move = self._move, None
        if move == _INTO_INTEGRAL:
            return applied.u_ff1 - learned.u_ff1
        if move == _OUT_OF_INTEGRAL:
            return applied.u_ff1
        return 0.0

    # -- conversion --------------------------------------------------------------------------------------------
    def _convert(self, algo: SmartPI, learned_phi: float, command_phi: float, *, to_power: bool, loaded: bool) -> None:
        """Express the heating state in power (``to_power``) or in actuator share: what was learned at the factor
        ``learned_phi``, the commands at ``command_phi``."""
        heat = str(VThermHvacMode_HEAT)
        rate = 1.0 / learned_phi if to_power else learned_phi
        power = command_phi if to_power else 1.0 / command_phi
        clamped = algo.est.scale_a_channel(rate, heat)
        algo._start.scale_a(rate, heat)
        algo.learn_win.clear_power_stores()
        if algo.room_model is not None:
            if loaded:   # its saved state is loaded after the algorithm's
                algo.room_model.discard_next_load()
            else:
                algo.room_model.reset()
        # The PI belongs to the mode that was active: cooling keeps its own, in actuator units
        if not loaded or algo.est.model_hvac_mode != str(VThermHvacMode_COOL):
            algo.scale_power_state(power)
        algo.restart.scale_committed(power, heat)
        _LOGGER.info(
            "%s - Hot-water curve: the learned heating state is expressed in %s (heating factor %.2f, factor in force "
            "%.2f)%s", algo._name, "power at the reference water temperature" if to_power else "share of the actuator",
            learned_phi, command_phi,
            "; a learned heating rate reached its bound" if clamped else "")
