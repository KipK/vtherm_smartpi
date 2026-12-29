"""Hot-water heating with a heating curve: the command in power at a reference water temperature.

On a hot-water emitter the supply temperature follows the outdoor temperature (heating curve), so the power the emitter
delivers at a given command changes with it. The factor ``phi`` (heat output factor) is the share of the reference power
that the emitter delivers at the present water temperature:

    phi = clamp((excess / (T_ref - HALF_DROP - T_REF_ROOM)) ** N, PHI_FLOOR, 1)
    excess = T_water - T_room - HALF_DROP x (excess / (T_ref - HALF_DROP - T_REF_ROOM)) ** N

``excess`` is the excess of the mean water of the emitter over the room. The water cools down across the emitter by the
heat it gives, so the half drop between the supply and the mean water is ``HALF_DROP`` at the reference power and
shrinks with the power delivered (the flow at its full rate); the second line is solved by a few fixed-point steps.

``T_water`` is the supply temperature read from the water-temperature sensor. The regulation works in power at the
reference water temperature; only the conversion to the actuator command divides by ``phi`` (and the conversion of the
applied command back to power multiplies by it). The power limit of the PI is ``phi`` (times the maximum output when one
is set): the emitter cannot deliver more than ``phi`` of the reference power.

Modes (set by the configuration):

- ``off``: nothing changes; the conversions call the valve curve exactly as without the option.
- ``with sensor``: the division is active once a first valid water temperature is known. The sensor is read from
  ``hass.states`` at the start of every calculation (``unavailable``, ``unknown`` and a non-numeric state count as no
  value). The water temperature is sampled only while the emitter has been commanded on continuously for the start
  grace (a cold supply at the start of a cycle says nothing about the emitter; the grace is at most half of the on
  period, so short on times are sampled in their second half), then filtered by a first-order filter. While the
  heating-unavailable entity is on (smartpi/learning_block.py) the supply water stands: no sample is taken and the
  factor in force is held. When the heat comes back the flow is restored and the sensor reads the supply as it ramps
  up: it is sampled at once (the start grace counts from the opening of the valve or the cycle only) and the first
  sample after the return restarts the filter and the samples of the start grace that follows are taken unfiltered,
  so the factor follows the ramp.
  The learning counts the power the emitter delivers now, not the one the factor in force converts: the factor of the
  present reading (``phi_now``: the same law on the unfiltered supply temperature, with the heat available, once the
  emitter has been commanded on for the start grace, held over the off part of a switch cycle) over the factor in
  force is ``learning_ratio`` (smartpi/learning_block.py), 1 without such a reading. Bounded by the clamp of
  ``phi_now`` to [PHI_FLOOR, 1], the delivered power never exceeds the reference power.
  One ``phi`` is used per commit: a switch adopts a new value at the calculation that opens a new cycle and holds it
  over that cycle, so the command of the cycle and its conversion back to power use the same value; a valve adopts a
  new value per calculation when it moves by more than the deadband. While the value is missing the last ``phi`` is
  held and the learning is blocked (smartpi/learning_block.py).
  The first ``phi`` waits for ``HEATING_SAMPLES`` heating samples taken at least ``HEATING_SAMPLE_SPACING_S`` apart
  (one sample of the water can be standing water cooling down while the boiler is stopped); until then the division is
  inactive and the learning of ``a`` is skipped (``b`` keeps learning). The median of the last heating samples
  (``heating_factor``) is the factor at which the learned state changes its unit (smartpi/water_transition.py). The
  samples of the ramp after the return of the heat (the unfiltered ones) are not heating samples, and the first ``phi``
  is not adopted from them.
- ``without sensor``: the outdoor feed-forward is off (the emitter power is unknown), the division is inactive.

A boiler that stops for short pauses gives heat for a part of the time only. With the heating-unavailable entity the
conversions divide by ``phi`` times the share of the time with heat (smartpi/heat_share.py), so that the mean power over
the cycles of the boiler is the one asked for; the power limit follows. ``phi`` below and above stands for that product
wherever a command is converted. The share is adopted as the factor is (at a new cycle for a switch, beyond the deadband
for a valve), saved with it, and 1 without the entity. ``learning_ratio`` divides by it: the learning counts the power
delivered now, and zero in the pauses, so ``a`` and ``b`` keep their meaning.

Thresholds that mean a share of the actuator (start of a dead-time measurement, start of a pulse, full and zero
command of the on/off control, saturation, classes of the learning windows, the floor of Kp) read the share of the full
command (``share``) or are multiplied by ``phi``; the event record of a switch gives its on edges the power ``phi``.

The option does nothing in cooling. The learning of ``a`` is skipped while the water is too cold (its excess over the
room is small, so the emitter delivers little and noisily), while ``phi`` is clamped (the power is then not the one
the model assumes) and before the first ``phi`` (its unit is about to change); ``b`` keeps learning.
"""
from __future__ import annotations

import logging
import math
from typing import Any, Mapping

from ..const import (
    CONF_SMART_PI_WATER_CURVE,
    CONF_SMART_PI_WATER_EMITTER,
    CONF_SMART_PI_WATER_SENSOR,
    CONF_SMART_PI_WATER_USE_SENSOR,
    DEFAULT_WATER_EMITTER,
    WATER_EMITTER_FLOOR,
    WATER_EMITTER_RADIATOR,
    WATER_EMITTERS,
)
from ..hvac_mode import VThermHvacMode_COOL
from .const import clamp
from .feedforward import FFResult
from .heat_share import HeatShare

_LOGGER = logging.getLogger(__name__)

# Drop of the water between the supply sensor and the mean water temperature of the emitter at the reference power, in
# kelvin; it scales with the power delivered.
HALF_DROP_K = 2.5
# Fixed-point steps of the half drop (each one divides the error by about 8 on a floor, 18 on a radiator).
DROP_STEPS = 8
# Supply temperature at which the emitter delivers its reference power, by emitter type, in degrees Celsius.
T_REF = {WATER_EMITTER_RADIATOR: 75.0, WATER_EMITTER_FLOOR: 45.0}
# Room temperature of the reference power, in degrees Celsius.
T_REF_ROOM = 20.0
# Exponent of the emitter power against the water-minus-room excess.
EXPONENT = 1.2
# Lowest divisor: the factor never goes under it, so the actuator command never exceeds 1 / PHI_FLOOR times the power.
PHI_FLOOR = 0.05
# Time constant of the first-order filter of the water temperature, in seconds.
FILTER_TAU_S = 300.0
# The emitter must have been commanded on this long before its water temperature is sampled, in seconds; at most half
# of the on period, so that the short on times of a switch are sampled too.
START_GRACE_S = 300.0
# Two consecutive on periods closer than this are one continuous period, and a calculation this close to the end of a
# switch cycle opens the next one, in seconds.
CONTIGUITY_S = 10.0
# Water too cold for the learning of a: excess of the mean water over the room, entry and exit of the state, in kelvin.
TOO_COLD_ENTER_K = 4.0
TOO_COLD_CLEAR_K = 5.0
# A valve adopts a new factor when it moves by more than this share of the factor in force.
VALVE_DEADBAND = 0.02
# Heating samples: the factor of a water sample is kept at most once per spacing, the last ones are kept and their
# median is the heating factor; the first factor waits for that many of them.
HEATING_SAMPLES = 3
HEATING_SAMPLE_SPACING_S = 3600.0

# Published modes (live.water.mode), plain words.
MODE_OFF = "off"
MODE_WITH_SENSOR = "with sensor"
MODE_WITHOUT_SENSOR = "without sensor"

# Published reason of the holding power without a water sensor (live.analysis.feedforward.reason).
FF_REASON_NO_SENSOR = "no water sensor"

# Reasons for skipping the learning of a (learning window diagnostics).
A_SKIP_TOO_COLD = "skip: water too cold"
A_SKIP_LIMITED = "skip: water output limited"
A_SKIP_WAITING = "skip: waiting for water sample"

STATE_KEY = "water_state"


def mean_excess(supply_excess: float, reference: float) -> float:
    """Excess of the mean water of the emitter over the room, from the excess of the supply: the half drop is
    ``HALF_DROP_K`` times the share of the reference power delivered (``reference`` is the mean excess at that power)."""
    excess = supply_excess
    for _ in range(DROP_STEPS):
        share = (excess / reference) ** EXPONENT if excess > 0.0 else 0.0
        excess = supply_excess - HALF_DROP_K * share
    return excess


def water_value(hass: Any, entity_id: str | None) -> float | None:
    """The numeric state of the entity; ``unavailable``, ``unknown``, a non-numeric state and an absent entity give
    None."""
    if not entity_id or hass is None:
        return None
    try:
        state = hass.states.get(entity_id)
        value = float(getattr(state, "state", None))
    except Exception:  # noqa: BLE001 - reading an entity must never disturb the regulation
        return None
    return value if math.isfinite(value) else None


class WaterCurve:
    """Heat output factor of a hot-water emitter and the power conversion built on it (``SmartPI.water``)."""

    def __init__(self) -> None:
        self._hass: Any = None
        self.mode = MODE_OFF
        self.emitter = DEFAULT_WATER_EMITTER
        self._sensor: str | None = None
        self._active = False            # the option applies to this calculation (not off, not cooling)
        self._phi: float | None = None  # factor in force; None until a first one is adopted
        self._share_meter = HeatShare()   # share of the time with heat over the short pauses of the boiler
        self._share = 1.0                 # share in force: the command is divided by phi x share
        self._phi_before: float | None = None  # divisor in force before the last adoption
        self._candidate: float | None = None  # factor of the last calculation
        self._t_w: float | None = None  # filtered water temperature
        self._t_w_ts: float | None = None
        self._value_missing = False     # the sensor gave no number at the last calculation
        self._too_cold = False
        self._limited = False           # the factor is clamped (floor or above the reference power)
        self._on_since: float | None = None
        self._on_until: float | None = None   # end of the on period (infinite for an open valve)
        self._heat_off = False          # the heating was unavailable at the last calculation
        self._restart_filter = False    # the heat came back: the next sample restarts the filter
        self._raw_until: float | None = None  # the heat came back: samples are taken unfiltered until then
        self._phi_now: float | None = None  # factor of the present reading (unfiltered), None without one
        self._cycle_end: float | None = None  # end of the committed cycle of a switch
        self._heating: list[float] = []  # factors of the last heating samples, oldest first
        self._heating_ts: float | None = None  # time of the last heating sample (not saved)

    # -- configuration ---------------------------------------------------------------------------------------
    def configure(self, hass: Any, config: Mapping[str, Any]) -> None:
        """The option, the emitter type and the sensor of the SmartPI configuration (off when not set)."""
        self._hass = hass
        emitter = config.get(CONF_SMART_PI_WATER_EMITTER)
        self.emitter = emitter if emitter in WATER_EMITTERS else DEFAULT_WATER_EMITTER
        self._sensor = config.get(CONF_SMART_PI_WATER_SENSOR) or None
        if not config.get(CONF_SMART_PI_WATER_CURVE):
            self.mode = MODE_OFF
        elif config.get(CONF_SMART_PI_WATER_USE_SENSOR) and self._sensor:
            self.mode = MODE_WITH_SENSOR
        else:
            self.mode = MODE_WITHOUT_SENSOR
        self._active = self.mode != MODE_OFF   # until the first calculation says whether the room is cooled

    # -- state of the option ---------------------------------------------------------------------------------
    @property
    def dividing(self) -> bool:
        """The conversions divide by the factor: with a sensor, not cooling, and a first factor known."""
        return self._active and self.mode == MODE_WITH_SENSOR and self._phi is not None

    @property
    def phi(self) -> float:
        """The divisor in force: the factor times the share of the time with heat (1 when the conversions do not
        divide)."""
        return self._phi * self._share if self.dividing else 1.0

    @property
    def missing(self) -> bool:
        """The water temperature is missing: the sensor gives no number now."""
        return self._active and self.mode == MODE_WITH_SENSOR and self._value_missing

    @property
    def waiting(self) -> bool:
        """The sensor gives a number but no factor is known yet: the first factor waits for ``HEATING_SAMPLES`` heating
        samples (each one taken once the emitter has been commanded on for the start grace)."""
        return self._active and self.mode == MODE_WITH_SENSOR and not self._value_missing and self._phi is None

    @property
    def no_sensor(self) -> bool:
        """The option is on without a sensor and the room is heated."""
        return self._active and self.mode == MODE_WITHOUT_SENSOR

    @property
    def a_learning_block_reason(self) -> str | None:
        """Why the learning of a is skipped (b goes on), None when it is not."""
        if self.waiting:
            return A_SKIP_WAITING
        if not self.dividing:
            return None
        if self._too_cold:
            return A_SKIP_TOO_COLD
        return A_SKIP_LIMITED if self._limited else None

    @property
    def learning_ratio(self) -> float:
        """Power the emitter delivers now over the power the divisor in force converts: the factor of the present
        reading (the factor in force without one) over the divisor, 1 when the conversions do not divide."""
        if not self.dividing:
            return 1.0
        return (self._phi if self._phi_now is None else self._phi_now) / self.phi

    @property
    def too_cold(self) -> bool:
        return self.dividing and self._too_cold

    # -- power conversion (curve: the valve curve of the SmartPI) ------------------------------------------------
    def apply(self, curve: Any, power: float) -> float:
        """Actuator command of a power: the valve curve of the share of the available power."""
        if not self.dividing:
            return curve.apply(power)
        return curve.apply(min(1.0, power / self.phi))

    def invert(self, curve: Any, actuator: float) -> float:
        """Power of an actuator command."""
        if not self.dividing:
            return curve.invert(actuator)
        return curve.invert(actuator) * self.phi

    def limit(self, curve: Any, max_on: float | None) -> float | None:
        """Largest power: the maximum output (an actuator limit) in power, bounded by the factor. None without a bound."""
        if not self.dividing:
            return curve.invert(max_on) if max_on is not None and curve.params else max_on
        return self.phi if max_on is None else self.phi * curve.invert(max_on)

    @property
    def ceiling(self) -> float:
        """Largest power the emitter delivers at full command."""
        return self.phi

    # -- thresholds that mean a share of the actuator -------------------------------------------------------------
    def share(self, power: float) -> float:
        """Share of the full actuator command that a power takes, at most 1 (the power itself when the conversions do
        not divide). A threshold that means "this share of what the emitter can do" compares it, not the power."""
        return min(1.0, power / self.phi) if self.dividing else power

    def level(self, power: float) -> float | None:
        """On/off level of a stored command: 0 (zero command), 1 (full command) or None (a modulated command). When the
        conversions divide, a full command stored at the previous factor is still full (the on/off control asserts it
        again at each calculation, so it is never more than one adoption old)."""
        if not self.dividing:
            return power if power in (0.0, 1.0) else None
        if power <= 0.0:
            return 0.0
        full = min(self.phi, self._phi_before or self.phi)
        return 1.0 if power >= full * (1.0 - 1e-9) else None

    def cap(self, power: float) -> float:
        """A remembered power bounded by the power available now (unchanged when the conversions do not divide)."""
        return min(power, self.phi) if self.dividing else power

    def feedforward(self, result: FFResult, step: Any) -> FFResult:
        """Without a sensor the holding power is 0 with its reason, and the calibration step of the learned holding
        power has nothing to transfer; otherwise the result as it is."""
        if not self.no_sensor:
            return result
        step.reset()
        return FFResult(u_ff1=0.0, ff_reason=FF_REASON_NO_SENSOR, warmup_scale=result.warmup_scale)

    # -- start of a calculation ------------------------------------------------------------------------------
    def read(
        self, now: float, hvac_mode: Any, room_temp: float | None, valve_mode: bool, heat_available: bool = True,
    ) -> None:
        """Read the sensor, sample and filter the water temperature when the emitter is established, and derive the
        factor and its flags. ``heat_available`` False (the heating-unavailable entity is on): no sample, the factor in
        force is held; the first sample after the heat is back restarts the filter."""
        self._active = self.mode != MODE_OFF and hvac_mode != VThermHvacMode_COOL
        if not self._active or self.mode != MODE_WITH_SENSOR:
            return
        before = self.phi if self.dividing else None
        share = self._share_meter.update(now, heat_available)
        if share != self._share and (
            abs(share - self._share) > VALVE_DEADBAND * self._share if valve_mode
            else self._cycle_end is None or now >= self._cycle_end - CONTIGUITY_S
        ):
            self._phi_before, self._share = before, share
        if heat_available and self._heat_off:
            self._restart_filter = True
            self._raw_until = now + START_GRACE_S
        self._heat_off = not heat_available
        value = water_value(self._hass, self._sensor)
        self._value_missing = value is None
        if not heat_available or value is None or room_temp is None or self._on_since is None:
            self._phi_now = None
        elif self._flow_valid(now):
            # a just-opened valve reads its cold pipe: the opening grace applies
            self._phi_now = clamp(self._factor(value, room_temp)[1], PHI_FLOOR, 1.0)
        if not heat_available:
            return
        sampled = value is not None and self._flow_valid(now)
        # the supply ramps up after the return of the heat: its samples are not heating samples
        ramp = self._restart_filter or (self._raw_until is not None and now <= self._raw_until)
        if sampled:
            self._filter(now, value)
        if self._t_w is None or room_temp is None:
            return
        excess, raw = self._factor(self._t_w, room_temp)
        if excess < TOO_COLD_ENTER_K:
            self._too_cold = True
        elif excess > TOO_COLD_CLEAR_K:
            self._too_cold = False
        self._limited = raw <= PHI_FLOOR or raw > 1.0
        self._candidate = clamp(raw, PHI_FLOOR, 1.0)
        if sampled and not ramp and (self._heating_ts is None or now - self._heating_ts >= HEATING_SAMPLE_SPACING_S):
            self._heating = [*self._heating, self._candidate][-HEATING_SAMPLES:]
            self._heating_ts = now
        if self._phi is None and (self.heating_factor is None or ramp):
            return
        if valve_mode:
            adopt = self._phi is None or abs(self._candidate - self._phi) > VALVE_DEADBAND * self._phi
        else:  # a switch: at the first value and at the calculation that opens a new cycle
            adopt = self._phi is None or self._cycle_end is None or now >= self._cycle_end - CONTIGUITY_S
        if adopt and self._candidate != self._phi:
            self._phi_before, self._phi = before, self._candidate

    def _factor(self, t_water: float, room_temp: float) -> tuple[float, float]:
        """Excess of the mean water over the room and the unclamped factor at a supply temperature."""
        reference = T_REF[self.emitter] - HALF_DROP_K - T_REF_ROOM
        excess = mean_excess(t_water - room_temp, reference)
        return excess, (excess / reference) ** EXPONENT if excess > 0.0 else 0.0

    def _filter(self, now: float, value: float) -> None:
        """First-order filter of the sampled water temperature (the first sample, one after a restart, or the first one
        after the heat is back, is taken as it is)."""
        raw = self._raw_until is not None and now <= self._raw_until
        if self._t_w is None or self._t_w_ts is None or self._restart_filter or raw:
            self._t_w = value
            self._restart_filter = False
        else:
            self._t_w += (1.0 - math.exp(-max(now - self._t_w_ts, 0.0) / FILTER_TAU_S)) * (value - self._t_w)
        self._t_w_ts = now

    def _flow_valid(self, now: float) -> bool:
        """The emitter has been commanded on continuously for the start grace (at most half of the on period) and
        still is."""
        if self._on_since is None or self._on_until is None:
            return False
        grace = min(START_GRACE_S, 0.5 * (self._on_until - self._on_since))
        return now - self._on_since >= grace and now <= self._on_until

    # -- commits ---------------------------------------------------------------------------------------------
    def track(self, now: float, actuator: float, valve_mode: bool, cycle_s: float) -> None:
        """An actuator command is applied: the period the emitter is on (a valve: while it is open; a switch: the on
        time of the cycle)."""
        if actuator <= 0.0:
            self._on_since = self._on_until = None
            return
        if self._on_since is None or self._on_until is None or now > self._on_until + CONTIGUITY_S:
            self._on_since = now
            self._phi_now = None   # a new on period: no present reading until its grace
        self._on_until = math.inf if valve_mode else now + min(actuator, 1.0) * cycle_s

    def commit(self, now: float, actuator: float, valve_mode: bool, cycle_s: float) -> None:
        """A command is committed: a switch starts a cycle, over which the factor in force is held."""
        self.track(now, actuator, valve_mode, cycle_s)
        self._cycle_end = None if valve_mode else now + cycle_s

    @property
    def heating_factor(self) -> float | None:
        """Median of the last heating samples, None while fewer than ``HEATING_SAMPLES`` were taken."""
        if len(self._heating) < HEATING_SAMPLES:
            return None
        return sorted(self._heating)[len(self._heating) // 2]

    # -- persistence -------------------------------------------------------------------------------------------
    @property
    def last_phi(self) -> float | None:
        """The last factor known, restored or sampled (None before any); it is not the one in force when the conversions
        do not divide."""
        return self._phi

    @property
    def last_divisor(self) -> float | None:
        """The last factor known times the last share of the time with heat (None before any factor)."""
        return None if self._phi is None else self._phi * self._share

    def save_state(self) -> dict:
        """The last factor, filtered water temperature, heating samples and boiler cycles with a sensor; empty
        while none was known and in the other modes (a later start with a sensor then waits for first samples)."""
        if self.mode != MODE_WITH_SENSOR or (self._phi is None and self._t_w is None and not self._heating):
            return {}
        saved = {"phi": self._phi, "water_temperature": self._t_w, "heating_factors": list(self._heating)}
        if cycles := self._share_meter.save():
            saved["boiler_cycles"] = cycles
        return {STATE_KEY: saved}

    def load_state(self, state: Mapping[str, Any] | None) -> None:
        """Restore the saved values; a state without them leaves the option as at a first start."""
        saved = state.get(STATE_KEY) if isinstance(state, Mapping) else None
        if not isinstance(saved, Mapping):
            return
        phi, t_w = saved.get("phi"), saved.get("water_temperature")
        if isinstance(phi, (int, float)) and math.isfinite(phi) and PHI_FLOOR <= phi <= 1.0:
            self._phi = float(phi)
        if isinstance(t_w, (int, float)) and math.isfinite(t_w):
            self._t_w = float(t_w)
        heating = saved.get("heating_factors")
        if isinstance(heating, list):
            self._heating = [float(f) for f in heating if isinstance(f, (int, float)) and not isinstance(f, bool)
                             and math.isfinite(f) and PHI_FLOOR <= f <= 1.0][-HEATING_SAMPLES:]
        self._share_meter.load(saved.get("boiler_cycles"))
        self._share = self._share_meter.value

    # -- diagnostics -------------------------------------------------------------------------------------------
    def public(self) -> dict:
        """live.water: the mode, the emitter type, the filtered water temperature, the factor and the share of the time
        with heat in force (1 when the power is not divided) and the too-cold state."""
        on = self.mode != MODE_OFF
        return {
            "mode": self.mode,
            "emitter": self.emitter if on else None,
            "water_temperature": round(self._t_w, 1) if on and self._t_w is not None else None,
            "heat_output_factor": round(self._phi if self.dividing else 1.0, 3),
            "heat_time_share": round(self._share if self.dividing else 1.0, 3),
            "water_too_cold": self.too_cold,
        }
