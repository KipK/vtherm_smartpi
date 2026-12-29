"""Learning block: every learning stops while the regulation goes on unchanged.

Three causes block the learning, each on its own:

- the pause of the ``set_smartpi_learning`` service (``paused``, saved with the state);
- the optional disturbance entity (``disturbance``): an unmeasured heat gain or loss (guests, fireplace, sun,
  auxiliary heater). The integral stays free: it is what compensates the disturbance;
- the water-temperature sensor of a hot-water emitter has no value (``water temperature missing``,
  smartpi/water_curve.py): while the sensor gives no number. The integral stays free.

Before the first heat output factor of a hot-water emitter, while its sensor gives a number, the published reason is
``waiting for water sample``, but only the learning of ``a`` waits (smartpi/water_curve.py ``A_SKIP_WAITING``): the
command is still in actuator units then, so ``b``, the dead time, the emitter lag, the measurement events and the
learning stage go on, and what they learned of ``a`` is converted with the rest once the factor is known
(smartpi/water_transition.py). It is not a block: none of the effects below apply.

The optional heating-unavailable entity does not block the learning, though its reason is published first (``heating
unavailable``) while it is on: the driven emitter does not produce (boiler off, hot-water priority, heat-pump defrost,
tariff cut-off, circulator stopped), in HEAT and COOL alike, and the learning sees zero delivered power (``delivered``);
while it is off, a hot-water emitter with a sensor delivers the command times the factor of its present supply
temperature over the factor in force (the supply warms up after the return of the heat: ``learning_ratio``,
smartpi/water_curve.py). The delivered power feeds the power steps and the a of the a/b windows (a window keeps its
classes and power checks on the command, as for the on/off cycles of a switch, and refers a to the delivered power
averaged over it, over one full on/off cycle of the entity at least; smartpi/learning_window.py) and the records of the
measurement events (a switch's noted cycles are forgotten at each change of the entity). The dead-time estimator sees no
power while the heating is unavailable and the command otherwise (its start of a measurement wants a near-full command),
and the arming of a measurement pulse waits for the heat. The integral is held
(``INTEGRAL_HOLD_SOURCE_HEATING_UNAVAILABLE``); back to off, the integral stays held for the effective dead time of the
emitter through the resume hold (smartpi/resume_hold.py), counted from that instant. When the command is divided by the
water factor (a hot-water emitter with its sensor, smartpi/water_curve.py) it is also divided by the share of the time
with heat over the short pauses of the boiler (smartpi/heat_share.py): the integral then answers to the mean power over
these cycles, so it is not held in the first ``SHORT_PAUSE_MAX_S`` of a pause nor after a shorter one. The room
history and the room model, which record the command and not the delivered power, exclude its ticks
(``exclusion_for``).

An entity is a ``binary_sensor`` or an ``input_boolean``; only the state ``on`` counts as on: ``off``, ``unavailable``,
``unknown`` and an absent entity count as off. The states are read at the start of every calculation, the first one
after a restart included. The entities never change the saved pause.

While the learning is blocked: the a/b windows, the emitter lag, the measurement events and
their readings (start values and response model) are not fed, and no fit runs; the dead-time detection is suspended
but the temperature history that the anticipation and the pulses read is fed as usual; the records of the
measurement events are fed so that they stay continuous; the room history and the room model record each tick with
the block as exclusion reason; no measurement pulse starts and no starting value is handed to the estimator. When the
learning becomes blocked, the pulse in progress ends and the readings in progress end without result. The pause of the
service refuses a calibration request and cancels a calibration in progress; a block by an entity postpones it: a
request starts it, a calibration in progress waits, and both go on with their pulses once the block ends
(smartpi/calibration.py). At each change of the block the learning window
and the dead-time detection in progress restart; the learning resumes with the waiting rules already in place.
"""
from __future__ import annotations

import logging
import time
from typing import Any, Mapping

from ..const import CONF_SMART_PI_DISTURBANCE_ENTITY, CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY
from .heat_share import SHORT_PAUSE_MAX_S
from .resume_hold import ResumeHoldSource
from .room_model.const import RM_EXCLUDED_WINDOW

_LOGGER = logging.getLogger(__name__)

# Published block reasons (live.learning.block_reason), plain words.
BLOCK_PAUSED = "paused"
BLOCK_DISTURBANCE = "disturbance"
BLOCK_HEATING_UNAVAILABLE = "heating unavailable"
BLOCK_WATER_MISSING = "water temperature missing"
BLOCK_WATER_WAITING = "waiting for water sample"

# Integral hold source while the heating is unavailable (live.temperature.integral_hold_source).
INTEGRAL_HOLD_SOURCE_HEATING_UNAVAILABLE = "heating_unavailable"

# Exclusion reason given to the learning components (room history, room model, readings) for each block reason.
_EXCLUSION = {
    BLOCK_PAUSED: "learning paused",
    BLOCK_DISTURBANCE: "disturbance",
    BLOCK_HEATING_UNAVAILABLE: "heating unavailable",
    BLOCK_WATER_MISSING: "water temperature missing",
}


def entity_on(hass: Any, entity_id: str | None) -> bool:
    """True only when the entity exists and its state is ``on`` (unavailable, unknown and absent count as off)."""
    if not entity_id or hass is None:
        return False
    try:
        state = hass.states.get(entity_id)
    except Exception:  # noqa: BLE001 - reading an entity must never disturb the regulation
        return False
    return getattr(state, "state", None) == "on"


class LearningBlock:
    """Whether the learning is blocked, and why; applies the effects of its changes on the owning ``SmartPI``."""

    def __init__(self, owner: Any) -> None:
        self._owner = owner
        self.paused = False
        self.disturbance = False
        self.heating_unavailable = False
        self.water_missing = False
        self.water_waiting = False
        self._hass: Any = None
        self._disturbance_entity: str | None = None
        self._heating_unavailable_entity: str | None = None
        self._applied = False   # the block whose effects were applied
        self._pause_start: float | None = None   # monotonic time the heating-unavailable entity was first read on
        self.heat_back_at: float | None = None   # monotonic time of the last return of the heat

    def configure(self, hass: Any, config: Mapping[str, Any]) -> None:
        """The entities of the SmartPI configuration (none when not set)."""
        self._hass = hass
        self._disturbance_entity = config.get(CONF_SMART_PI_DISTURBANCE_ENTITY) or None
        self._heating_unavailable_entity = config.get(CONF_SMART_PI_HEATING_UNAVAILABLE_ENTITY) or None

    @property
    def _block_reason(self) -> str | None:
        """The cause that blocks every learning, None when none does (the disturbance first)."""
        if self.disturbance:
            return BLOCK_DISTURBANCE
        if self.paused:
            return BLOCK_PAUSED
        return BLOCK_WATER_MISSING if self.water_missing else None

    @property
    def reason(self) -> str | None:
        """The published reason: the heating unavailable (the learning sees zero delivered power), else the block, else
        the wait for a first water sample (only ``a`` waits), else None."""
        if self.heating_unavailable:
            return BLOCK_HEATING_UNAVAILABLE
        reason = self._block_reason
        if reason is None and self.water_waiting:
            return BLOCK_WATER_WAITING
        return reason

    @property
    def blocked(self) -> bool:
        return self._block_reason is not None

    @property
    def delivered(self) -> float:
        """Share of the applied power the emitter delivers, which the learning feeds multiply: 0 while the
        heating-unavailable entity is on, else the water ratio of a hot-water emitter (1 without the entity)."""
        if self.heating_unavailable:
            return 0.0
        return 1.0 if self._heating_unavailable_entity is None else self._owner.water.learning_ratio

    @property
    def _heat_on(self) -> float:
        """0 while the heating-unavailable entity is on, else 1."""
        return 0.0 if self.heating_unavailable else 1.0

    @property
    def exclusion(self) -> str | None:
        """Exclusion reason for the learning components, None when the learning is not blocked."""
        reason = self._block_reason
        return None if reason is None else _EXCLUSION[reason]

    def exclusion_for(self, excluded: str | None, safety: bool) -> str | None:
        """Why the room history or the room model must not learn from this tick: the heating unavailable (they record
        the command, not the delivered power) or the block, except an open window (the room model follows the air
        through it), else the reason given, else the safety mode."""
        if self.heating_unavailable and excluded != RM_EXCLUDED_WINDOW:
            return _EXCLUSION[BLOCK_HEATING_UNAVAILABLE]
        if self.blocked and excluded != RM_EXCLUDED_WINDOW:
            return self.exclusion
        if excluded is None and safety:
            return "safety mode"
        return excluded

    # -- changes -------------------------------------------------------------------------------------------------
    def set_paused(self, paused: bool) -> None:
        """The pause of the service (saved); applied at once. It cancels a calibration in progress, also one that
        waits for the end of another block."""
        self.paused = bool(paused)
        self._apply(time.monotonic())
        if self.paused:
            self._owner._start.cancel_calibration()

    def read(self, now: float) -> None:
        """Start of a calculation: the states of the entities, then the effects of a change."""
        was_unavailable = self.heating_unavailable
        self.disturbance = entity_on(self._hass, self._disturbance_entity)
        self.heating_unavailable = entity_on(self._hass, self._heating_unavailable_entity)
        self.water_missing = self._owner.water.missing
        self.water_waiting = self._owner.water.waiting
        if self._heating_unavailable_entity is not None:
            self._owner._start.cuts.note(time.time(), self.heating_unavailable)   # when calibration pulses may start
        if self.heating_unavailable and not was_unavailable:
            self._pause_start = now
        self._apply(now)
        if was_unavailable != self.heating_unavailable:
            self._owner._start.forget_cycles()   # the noted cycles hold the power of the other state
        if was_unavailable and not self.heating_unavailable:
            self._heating_back(now)

    def holds_integral(self, now: float) -> bool:
        """The heating is unavailable, and has been for ``SHORT_PAUSE_MAX_S`` or more when the command is divided by the
        share of the time with heat (smartpi/water_curve.py)."""
        return self.heating_unavailable and not self._short_pause(now)

    def _short_pause(self, now: float) -> bool:
        return (self._owner.water.dividing and self._pause_start is not None
                and now - self._pause_start < SHORT_PAUSE_MAX_S)

    def heat_off(self) -> bool:
        """The heating-unavailable entity is on now (read before the water temperature, smartpi/water_curve.py)."""
        return entity_on(self._hass, self._heating_unavailable_entity)

    def _apply(self, now: float) -> None:
        blocked = self.blocked
        if blocked == self._applied:
            return
        self._applied = blocked
        owner = self._owner
        if blocked:
            owner._start.block(now, self.exclusion, cancel=self.paused)
        owner.learn_win.reset()
        owner.dt_est.reset_observation(owner._committed_on_percent * self._heat_on, keep_history=True)
        _LOGGER.info("%s - SmartPI learning %s", getattr(owner, "_name", ""),
                     f"blocked ({self._block_reason})" if blocked else "resumed")

    def _heating_back(self, now: float) -> None:
        """The emitter produces again: the anticipation reads the slope from now on and, except after a short pause that
        the command accounts for, the effective dead time counts from now and the integral is held over it."""
        owner = self._owner
        self.heat_back_at = now
        if self._short_pause(now):
            owner._anticipation.restart(now)
            return
        if owner._t_heat_episode_start is not None:
            owner._t_heat_episode_start = now
        if owner._t_cool_episode_start is not None:
            owner._t_cool_episode_start = now
        owner.resume_hold.start(ResumeHoldSource.HEATING_UNAVAILABLE_RESUME)
        owner._anticipation.restart(now)

    # -- what the learning sees --------------------------------------------------------------------------------
    def feed_deadtime(self, now: float, tin: float, tin_raw: float | None, u_applied: float, hvac_mode: Any) -> None:
        """Feed the dead-time estimator with the command while the heat is available, no power while it is not; while
        the learning is blocked only its temperature history is fed."""
        dt_est = self._owner.dt_est
        if self.blocked:
            dt_est.history.append(now, tin, tin_raw)
            return
        # the dead-time thresholds are shares of the full command (smartpi/water_curve.py)
        dt_est.update(now=now, tin=tin, tin_raw=tin_raw, u_applied=self._owner.water.share(u_applied) * self._heat_on,
                      hvac_mode=hvac_mode)

    def records_only(self, now: float, dt_min: float, u: float, ext: float | None) -> bool:
        """While the learning is blocked, feed only the records of the measurement events (they stay continuous) and
        return True: the learning update is skipped."""
        if not self.blocked:
            return False
        owner = self._owner
        if dt_min > 0.0:
            history = owner.learn_win.temperatures.raw
            for record in (owner._start.record, owner._start.model_reading.record):
                record.feed(now, dt_min * 60.0, max(0.0, min(1.0, u)), ext, history)
        return True
