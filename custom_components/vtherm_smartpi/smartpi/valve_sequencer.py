"""Valve output sequencer: hold and dither of the valve command in the stable phase.

Versatile Thermostat rounds the valve command to a whole percent, applies it at
once on every recalculation (also inside a running cycle) and, when the opening
settings of the valve are active, remaps it and rounds it again. The physical
opening therefore moves in steps that can be much coarser than one percent
(a steep thermostatic valve, a remap with a minimum opening), and a regulation
settled between two adjacent openings hunts between them.

The sequencer works on the command only:

- ``hold``: the opening chosen at the start of a cycle is the one the thermostat
  reads for every recalculation of the cycle, until a bypass fires;
- ``dither``: as ``hold``, but the choice at the start of a cycle is made between
  the two adjacent physical openings that bracket the demand, by a first-order
  sigma-delta (error diffusion) whose fraction is computed in the linear demand
  space of the regulation, so that the time average of the opening follows the
  demand;
- ``pwm``: the same two adjacent openings and fraction as ``dither``, but the
  cycle is split in two parts, one at each opening, the time at the high opening
  being the fraction of the cycle plus a carry (see ``ValveSequencer``).

A held command is recomputed inside the cycle on a setpoint change and when the
demand moved by more than a threshold from the demand of the choice: one physical
step (``step`` rule) or at least ``STRICT_RECOMPUTE_DEMAND`` (``strict`` rule).

Only the command read by the thermostat changes. The regulation (PI, rate limit,
anticipation, learning) keeps its own continuous output and reads the command the
scheduler applied. The sequencer is a pass-through outside valve mode, outside the
stable phase and for any on/off command.
"""

from __future__ import annotations

import logging
import time
from bisect import bisect_right
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any

from ..const import (
    VALVE_RECOMPUTE_MODES,
    VALVE_RECOMPUTE_STEP,
    VALVE_RECOMPUTE_STRICT,
    VALVE_SEQUENCING_DITHER,
    VALVE_SEQUENCING_HOLD,
    VALVE_SEQUENCING_MODES,
    VALVE_SEQUENCING_OFF,
    VALVE_SEQUENCING_PWM,
)

_LOGGER = logging.getLogger(__name__)

# Whole-percent commands of the thermostat.
COMMAND_LEVELS = 101
# Bound of the sigma-delta residual, in fractions of one physical step.
ACCUMULATOR_LIMIT = 0.5
# A cycle start notified this soon after a choice is the echo of the restart that
# followed that choice (setpoint change, forced restart): it does not open a new cycle.
CYCLE_START_ECHO_S = 5.0
# Smallest width of a physical step in linear demand that is used as a divisor.
_MIN_STEP = 1e-9
# Smallest demand move (linear demand) that recomputes a held command under the strict rule.
STRICT_RECOMPUTE_DEMAND = 0.10
# Cycle duration used by the pwm mode when the caller does not give one.
DEFAULT_CYCLE_S = 600.0
# A pwm share of the cycle within this time of 0 or of the whole cycle keeps one opening all the cycle.
PWM_HOLD_S = 30.0


@dataclass(frozen=True, slots=True)
class OpeningChain:
    """Settings of one underlying valve that shape the physical opening.

    ``min_opening_degree`` and ``max_opening_degree`` both set select the opening
    remap of the thermostat; otherwise the command is only scaled to the range of
    the valve entity. ``clamp_min`` / ``clamp_max`` is the range the thermostat
    clamps the opening to (None: no clamp; the scaling range defaults to 0..100).
    """

    min_opening_degree: float | None = None
    max_opening_degree: float | None = None
    max_closing_degree: float = 100.0
    opening_threshold: float = 0.0
    clamp_min: float | None = None
    clamp_max: float | None = None


def remap_opening(
    command: float,
    min_opening_degree: float,
    max_closing_degree: float,
    max_opening_degree: float,
    opening_threshold: float,
) -> int:
    """Return the opening degree the thermostat computes for a whole-percent command.

    Same formula as the opening/closing degree calculation of Versatile
    Thermostat; the unit tests pin it against that function.
    """
    if min_opening_degree >= max_opening_degree:
        min_opening_degree = opening_threshold
    value = max(0.0, min(100.0, float(command)))
    bvop = value / 100.0
    min_od = min_opening_degree / 100.0
    max_cd = max_closing_degree / 100.0
    max_od = max_opening_degree / 100.0
    threshold = opening_threshold / 100.0
    if bvop >= threshold and bvop > 0:
        if threshold >= 1:
            degree = max_od
        else:
            degree = min_od + (max_od - min_od) / (1 - threshold) * (bvop - threshold)
    else:
        degree = 1 - max_cd
    degree = max(degree, 1 - max_cd)
    return round(degree * 100)


def physical_opening(command: int, chain: OpeningChain) -> int:
    """Return the opening the valve receives for a whole-percent command of the thermostat."""
    if chain.min_opening_degree is not None and chain.max_opening_degree is not None:
        degree = remap_opening(
            command,
            chain.min_opening_degree,
            chain.max_closing_degree,
            chain.max_opening_degree,
            chain.opening_threshold,
        )
        if chain.clamp_min is None or chain.clamp_max is None:
            return degree
        return round(max(chain.clamp_min, min(degree, chain.clamp_max)))
    low = 0.0 if chain.clamp_min is None else chain.clamp_min
    high = 100.0 if chain.clamp_max is None else chain.clamp_max
    return round(max(low, min(command / 100 * high, high)))


@dataclass(frozen=True, slots=True)
class StepTable:
    """The distinct physical openings of the whole-percent commands.

    ``reps[k]`` is the command of level ``k`` (levels rise with the opening): the
    first command of the lowest level, the lower median command of the others, so
    that a level stands for the middle of the commands that give the same opening.
    ``level_of[c]`` is the level of the command ``c``.
    """

    reps: tuple[int, ...]
    level_of: tuple[int, ...]
    openings: tuple[int, ...]


def _table_of(chain: OpeningChain) -> StepTable:
    """Build the step table of one valve."""
    openings: list[int] = []
    runs: list[list[int]] = []
    level_of: list[int] = []
    for command in range(COMMAND_LEVELS):
        opening = physical_opening(command, chain)
        if not openings or openings[-1] != opening:
            openings.append(opening)
            runs.append([])
        runs[-1].append(command)
        level_of.append(len(runs) - 1)
    reps = tuple(run[0] if index == 0 else run[(len(run) - 1) // 2] for index, run in enumerate(runs))
    return StepTable(reps=reps, level_of=tuple(level_of), openings=tuple(openings))


def build_step_table(chains: Sequence[OpeningChain] | None) -> StepTable:
    """Return the step table of the coarsest valve (the fewest distinct openings).

    Without any chain the table is the identity: 101 levels, one per command.
    """
    if not chains:
        chains = (OpeningChain(),)
    return min((_table_of(chain) for chain in chains), key=lambda table: len(table.reps))


@dataclass(slots=True)
class _Segment:
    """Part of a pwm cycle held at one opening.

    ``planned_high_s`` is the time at the high opening that the plan assigns to the
    part (reported only); ``start`` is the monotonic time at which the part took effect.
    """

    high: bool
    planned_high_s: float
    start: float = 0.0


class ValveSequencer:
    """Choose the valve command of a cycle (hold), dither or split the cycle between adjacent openings.

    In ``pwm`` mode the cycle (duration ``cycle_s``) is split between the low and
    the high opening of the bracket. The time at the high opening is the fraction
    times the cycle plus a carry, bounded to the cycle. The order of the two parts
    alternates from one cycle to the next (high then low, low then high, ...) so
    that the opening at a cycle boundary is shared and a cycle with an unchanged
    bracket holds one move. The switch happens at the first calculation at or after
    the planned time, since the command can only change after a calculation. The
    carry is the time at the high opening that the openings owe to the fractions:
    when a plan ends (the next choice) it grows by the fraction of that plan times
    its duration minus the time actually spent at the high opening, measured with the
    monotonic clock. Only time that elapsed counts, so a plan cut by a recompute owes
    nothing for the part of the cycle it did not reach (the next plan covers it). A
    fraction that leaves less than ``PWM_HOLD_S`` at either opening keeps one opening
    for the whole cycle, the carry keeping the average. A recompute inside a cycle
    restarts the plan from that time: for the rest of the cycle after a demand move,
    for a whole cycle after a setpoint change (the cycle restarts).

    A plan starts with the opening currently applied when that is one of the two of
    the bracket: with an unchanged bracket the order then alternates from one cycle
    to the next (the second part of a cycle is the first of the next one) and a cycle
    boundary costs no move, also when a part was dropped (a switch planned after the
    last calculation of its cycle) or when the cycle was held at one opening. When
    the applied opening is not one of the two (the bracket moved, first plan) the
    order of the previous plan, ``_hi_first`` (True: high opening first), is
    toggled at a new cycle.
    """

    def __init__(self, mode: str = VALVE_SEQUENCING_OFF, recompute: str = VALVE_RECOMPUTE_STEP) -> None:
        if mode not in VALVE_SEQUENCING_MODES:
            _LOGGER.warning("Unknown valve sequencing mode %r: off", mode)
            mode = VALVE_SEQUENCING_OFF
        if recompute not in VALVE_RECOMPUTE_MODES:
            _LOGGER.warning("Unknown valve recompute rule %r: step", recompute)
            recompute = VALVE_RECOMPUTE_STEP
        self.mode = mode
        self.recompute = recompute
        self._chains: tuple[OpeningChain, ...] | None = None
        self._table = build_step_table(None)
        self._new_cycle = False
        self._setpoint_changed = False
        self._last_choice_ts: float | None = None
        self._clear_hold()

    # -- state ---------------------------------------------------------------------------------------------------
    @property
    def enabled(self) -> bool:
        """True when the mode is hold, dither or pwm."""
        return self.mode != VALVE_SEQUENCING_OFF

    @property
    def table(self) -> StepTable:
        """The step table in use."""
        return self._table

    @property
    def holding(self) -> bool:
        """True while a command is held."""
        return self._held is not None

    def _clear_hold(self) -> None:
        self._held: int | None = None
        self._anchor: float | None = None
        self._acc = 0.0
        self._lo: int | None = None
        self._hvac_mode: Any = None
        self._fraction = 0.0
        self._levels: tuple[int, int] | None = None
        # pwm: carry (seconds at the high opening), order of the plan, parts of the cycle, cycle end.
        self._carry = 0.0
        # pwm: fraction and start of the plan in force, time spent at the high opening since its start.
        self._plan_fraction = 0.0
        self._plan_start: float | None = None
        self._realised_high_s = 0.0
        self._hi_first = False
        self._open: _Segment | None = None
        self._pending: _Segment | None = None
        self._switch_at = 0.0
        self._cycle_end = 0.0
        self._cycle_len = DEFAULT_CYCLE_S

    def reset(self) -> None:
        """Drop the held command, the residual and the pending events."""
        self._clear_hold()
        self._new_cycle = False
        self._setpoint_changed = False
        self._last_choice_ts = None

    def set_chains(self, chains: Sequence[OpeningChain]) -> None:
        """Rebuild the step table when the valve settings changed."""
        chains = tuple(chains)
        if chains == self._chains:
            return
        self._chains = chains
        self._table = build_step_table(chains)
        self.reset()

    # -- events --------------------------------------------------------------------------------------------------
    def note_cycle_start(self) -> None:
        """A cycle started: the next update chooses the command of the new cycle."""
        if not self.enabled:
            return
        if self._last_choice_ts is not None and time.monotonic() - self._last_choice_ts < CYCLE_START_ECHO_S:
            return
        self._new_cycle = True

    def note_setpoint_change(self) -> None:
        """The setpoint changed: the held command is recomputed at once."""
        if self.enabled:
            self._setpoint_changed = True

    # -- per calculation -----------------------------------------------------------------------------------------
    def output(self, power: float) -> float:
        """Return the command the thermostat reads: the held one, else ``power`` unchanged."""
        if self._held is None:
            return power
        return self._held / 100.0

    def update(
        self,
        power: float,
        linear: float,
        to_linear: Callable[[float], float],
        *,
        active: bool,
        hvac_mode: Any,
        chains: Sequence[OpeningChain] | None = None,
        cycle_s: float = DEFAULT_CYCLE_S,
    ) -> None:
        """Choose the held command after a calculation.

        ``power`` is the demanded actuator command in [0, 1] and ``linear`` the same
        demand in the linear space of the regulation; ``to_linear`` converts an
        actuator command in [0, 1] to that space. ``active`` is False outside valve
        mode, the stable phase and for any on/off command. ``cycle_s`` is the cycle
        duration in seconds (pwm mode).
        """
        if not self.enabled:
            return
        if chains is not None:
            self.set_chains(chains)
        if not active or len(self._table.reps) < 2:
            self.reset()
            return
        if hvac_mode != self._hvac_mode:
            self.reset()
            self._hvac_mode = hvac_mode
        if self._held is None or self._new_cycle or self._setpoint_changed or self._demand_moved(linear, to_linear):
            new_cycle = self._new_cycle or self._held is None
            setpoint_changed = self._setpoint_changed
            self._new_cycle = False
            self._setpoint_changed = False
            if self.mode == VALVE_SEQUENCING_PWM:
                self._cycle_len = max(float(cycle_s), 1.0)
                self._choose_pwm(linear, to_linear, new_cycle, setpoint_changed)
            else:
                self._choose(power, linear, to_linear)
        elif self._pending is not None and time.monotonic() >= self._switch_at:
            self._switch()

    # -- choice --------------------------------------------------------------------------------------------------
    def _lin(self, to_linear: Callable[[float], float], level: int) -> float:
        """Linear demand of the command of a level."""
        return to_linear(self._table.reps[level] / 100.0)

    def _bracket(self, linear: float, to_linear: Callable[[float], float]) -> tuple[int, int, int]:
        """Return the number of levels at or below ``linear`` and the pair (k, k + 1) of its step."""
        count = len(self._table.reps)
        below = bisect_right(range(count), linear, key=lambda level: self._lin(to_linear, level))
        return below, min(max(below - 1, 0), count - 2), count

    def _step_linear(self, linear: float, to_linear: Callable[[float], float]) -> float:
        """Width in linear demand of the physical step at ``linear``."""
        _, pair, _ = self._bracket(linear, to_linear)
        return max(self._lin(to_linear, pair + 1) - self._lin(to_linear, pair), _MIN_STEP)

    def _demand_moved(self, linear: float, to_linear: Callable[[float], float]) -> bool:
        """True when the demand left the anchor of the choice by more than the recompute threshold.

        The threshold is one physical step (``step`` rule) or at least
        ``STRICT_RECOMPUTE_DEMAND`` (``strict`` rule). The held opening is at most one
        step away from the demand by construction (the choice is one of the two
        bracketing openings): a larger move puts it beyond the neighbouring opening,
        and the held command no longer stands for the demand.
        """
        if self._anchor is None:
            return True
        threshold = self._step_linear(linear, to_linear)
        if self.recompute == VALVE_RECOMPUTE_STRICT:
            threshold = max(threshold, STRICT_RECOMPUTE_DEMAND)
        return abs(linear - self._anchor) > threshold

    def _choose(self, power: float, linear: float, to_linear: Callable[[float], float]) -> None:
        """Choose the command of the cycle at the current demand."""
        table = self._table
        self._last_choice_ts = time.monotonic()
        self._anchor = linear
        if self.mode == VALVE_SEQUENCING_HOLD:
            command = round(max(0.0, min(float(power), 1.0)) * 100)
            level = table.level_of[command]
            self._held = table.reps[level]
            self._levels = (level, level)
            return
        below, pair, count = self._bracket(linear, to_linear)
        if below == 0 or below == count:
            level = 0 if below == 0 else count - 1
            lo = hi = level
            self._acc = 0.0
            self._fraction = 0.0
            take_hi = False
        else:
            lo, hi = pair, pair + 1
            lin_lo = self._lin(to_linear, lo)
            width = self._lin(to_linear, hi) - lin_lo
            fraction = min(max((linear - lin_lo) / width, 0.0), 1.0) if width > _MIN_STEP else 0.0
            if self._lo is not None and abs(lo - self._lo) > 1:
                self._acc = 0.0
            value = self._acc + fraction
            take_hi = value >= 0.5
            self._acc = min(max(value - (1.0 if take_hi else 0.0), -ACCUMULATOR_LIMIT), ACCUMULATOR_LIMIT)
            self._fraction = fraction
        self._lo = lo
        level = hi if take_hi or lo == hi else lo
        self._held = table.reps[level]
        self._levels = (lo, hi)

    # -- pwm -----------------------------------------------------------------------------------------------------
    def _close_open(self, now: float) -> None:
        """Count the time the open part spent at the high opening."""
        part = self._open
        if part is not None and part.high:
            self._realised_high_s += max(now - part.start, 0.0)

    def _settle(self, now: float) -> None:
        """End the plan in force: the carry grows by its share of the elapsed time minus the time spent high.

        A part that never started delivered nothing and owes nothing: the time it
        would have covered is still ahead and the next plan covers it.
        """
        self._close_open(now)
        if self._plan_start is not None:
            self._carry += self._plan_fraction * max(now - self._plan_start, 0.0) - self._realised_high_s
            self._carry = min(max(self._carry, -self._cycle_len), self._cycle_len)
        self._plan_start = None
        self._realised_high_s = 0.0
        self._open = None
        self._pending = None

    def _switch(self) -> None:
        """Start the second part of the plan (first calculation at or after the planned time)."""
        now = time.monotonic()
        self._close_open(now)
        self._open = self._pending
        self._pending = None
        if self._open is not None and self._levels is not None:
            self._open.start = now
            self._held = self._table.reps[self._levels[1] if self._open.high else self._levels[0]]

    def _choose_pwm(
        self,
        linear: float,
        to_linear: Callable[[float], float],
        new_cycle: bool,
        setpoint_changed: bool,
    ) -> None:
        """Plan the cycle (or the rest of it after a recompute) at the current demand."""
        table = self._table
        now = time.monotonic()
        cycle_s = self._cycle_len
        applied = self._held
        self._settle(now)
        self._last_choice_ts = now
        self._anchor = linear
        if new_cycle or setpoint_changed:
            self._cycle_end = now + cycle_s
        below, pair, count = self._bracket(linear, to_linear)
        if below == 0 or below == count:
            level = 0 if below == 0 else count - 1
            self._carry = 0.0
            self._fraction = 0.0
            self._lo = level
            self._levels = (level, level)
            self._held = table.reps[level]
            self._plan_fraction = 0.0
            self._plan_start = now
            return
        lo, hi = pair, pair + 1
        lin_lo = self._lin(to_linear, lo)
        width = self._lin(to_linear, hi) - lin_lo
        fraction = min(max((linear - lin_lo) / width, 0.0), 1.0) if width > _MIN_STEP else 0.0
        if self._lo is not None and abs(lo - self._lo) > 1:
            self._carry = 0.0
        self._lo = lo
        self._fraction = fraction
        self._levels = (lo, hi)
        # The plan starts with the opening currently applied when it is one of the two of the bracket (a
        # cycle boundary or a recompute then costs no move); otherwise the order alternates.
        if applied == table.reps[hi]:
            self._hi_first = True
        elif applied == table.reps[lo]:
            self._hi_first = False
        elif new_cycle:
            self._hi_first = not self._hi_first
        remaining = max(self._cycle_end - now, 0.0)
        # Time at the high opening: the share plus the carry, bounded to the part of the cycle left.
        high_s = min(max(fraction * remaining + self._carry, 0.0), remaining)
        if high_s < PWM_HOLD_S or remaining - high_s < PWM_HOLD_S:
            if high_s < PWM_HOLD_S and remaining - high_s < PWM_HOLD_S:
                high = fraction >= 0.5  # too little of the cycle left to split it
            else:
                high = remaining - high_s < PWM_HOLD_S
            self._open = _Segment(high=high, planned_high_s=high_s, start=now)
            # The order that makes the next cycle start with the opening this one ends at.
            self._hi_first = not high
        else:
            if self._hi_first:
                self._open = _Segment(high=True, planned_high_s=high_s, start=now)
                self._pending = _Segment(high=False, planned_high_s=0.0)
                self._switch_at = now + high_s
            else:
                self._open = _Segment(high=False, planned_high_s=0.0, start=now)
                self._pending = _Segment(high=True, planned_high_s=high_s)
                self._switch_at = now + remaining - high_s
        self._held = table.reps[hi if self._open.high else lo]
        self._carry = min(max(self._carry, -cycle_s), cycle_s)
        self._plan_fraction = fraction
        self._plan_start = now

    # -- diagnostics ---------------------------------------------------------------------------------------------
    def diagnostics(self) -> dict[str, Any]:
        """Return the state of the sequencer (not published)."""
        reps = self._table.reps
        levels = self._levels
        return {
            "mode": self.mode,
            "levels": len(reps),
            "held_command": self._held,
            "low_command": None if levels is None else reps[levels[0]],
            "high_command": None if levels is None else reps[levels[1]],
            "fraction": self._fraction,
            "residual": self._acc,
            "carry": self._carry,
            "planned_high_s": sum(part.planned_high_s for part in (self._open, self._pending) if part is not None),
        }
