"""Tests for the valve output sequencer (hold and dither of the valve command)."""

from __future__ import annotations

import random
import sys
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, PropertyMock, patch

import pytest

from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.const import (
    DEFAULT_OPTIONS,
    CONF_SMART_PI_VALVE_SEQUENCING,
    CONF_SMART_PI_VALVE_SEQUENCING_RECOMPUTE,
    VALVE_RECOMPUTE_STEP,
    VALVE_RECOMPUTE_STRICT,
    VALVE_SEQUENCING_DITHER,
    VALVE_SEQUENCING_HOLD,
    VALVE_SEQUENCING_OFF,
    VALVE_SEQUENCING_PWM,
)
from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.const import SmartPIPhase
from custom_components.vtherm_smartpi.smartpi.valve_curve import TwoSlopeValveCurve, ValveCurveParams
from custom_components.vtherm_smartpi.smartpi import valve_sequencer as vs
from custom_components.vtherm_smartpi.smartpi.valve_sequencer import (
    OpeningChain,
    ValveSequencer,
    build_step_table,
    physical_opening,
)
from custom_components.vtherm_smartpi.valve_config_check import read_opening_chains
from helpers import make_receipt

_VT_COMPONENTS = Path(__file__).resolve().parents[2] / "versatile_thermostat" / "custom_components"
if _VT_COMPONENTS.exists() and str(_VT_COMPONENTS) not in sys.path:
    sys.path.append(str(_VT_COMPONENTS))
OpeningClosingDegreeCalculation = pytest.importorskip(
    "versatile_thermostat.opening_degree_algorithm"
).OpeningClosingDegreeCalculation
UnderlyingValve = pytest.importorskip("versatile_thermostat.underlyings").UnderlyingValve

CURVE = TwoSlopeValveCurve(ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0))
HEAT = "heat"


def identity(value: float) -> float:
    return value


def make_seq(mode: str = VALVE_SEQUENCING_DITHER, chains=None) -> ValveSequencer:
    seq = ValveSequencer(mode)
    if chains is not None:
        seq.set_chains(chains)
    return seq


class Clock:
    """Monotonic clock patched into the sequencer module."""

    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float = 600.0) -> None:
        self.now += seconds


@pytest.fixture
def clock():
    clk = Clock()
    with patch.object(vs.time, "monotonic", clk):
        yield clk


def step(seq, linear, to_linear=identity, *, power=None, active=True, hvac_mode=HEAT, new_cycle=False, clock=None):
    """One calculation of a sequencer fed with a linear demand; returns the command read by the thermostat."""
    if new_cycle:
        if clock is not None:
            clock.advance()
        seq.note_cycle_start()
    actuator = linear if power is None else power
    seq.update(actuator, linear, to_linear, active=active, hvac_mode=hvac_mode)
    return seq.output(actuator)


# -- step table ---------------------------------------------------------------------------------------------------

def test_table_is_the_identity_without_chains() -> None:
    table = build_step_table(None)
    assert table.reps == tuple(range(101))
    assert table.level_of == tuple(range(101))
    assert build_step_table((OpeningChain(),)).reps == tuple(range(101))


REMAP_CHAINS = [
    OpeningChain(min_opening_degree=20, max_opening_degree=100, max_closing_degree=100, opening_threshold=10),
    OpeningChain(min_opening_degree=15, max_opening_degree=80, max_closing_degree=90, opening_threshold=5),
    OpeningChain(min_opening_degree=0, max_opening_degree=60, max_closing_degree=100, opening_threshold=0),
    OpeningChain(min_opening_degree=30, max_opening_degree=30, max_closing_degree=100, opening_threshold=12),
    OpeningChain(min_opening_degree=10, max_opening_degree=100, max_closing_degree=100, opening_threshold=100),
]


@pytest.mark.parametrize("chain", REMAP_CHAINS)
def test_physical_opening_matches_the_opening_degree_of_vt(chain: OpeningChain) -> None:
    for command in range(101):
        expected, _ = OpeningClosingDegreeCalculation.calculate_opening_closing_degree(
            brut_valve_open_percent=command,
            min_opening_degree=chain.min_opening_degree,
            max_closing_degree=chain.max_closing_degree,
            max_opening_degree=chain.max_opening_degree,
            opening_threshold=chain.opening_threshold,
        )
        assert physical_opening(command, chain) == expected


def _vt_valve(**kwargs):
    """A stand-in carrying the attributes of a VT underlying valve for its own conversion methods."""
    under = SimpleNamespace(is_initialized=True, _min_open=0, _max_open=100, **kwargs)
    under.clamp_sent_value = lambda value: UnderlyingValve.clamp_sent_value(under, value)
    return under


@pytest.mark.parametrize("chain", REMAP_CHAINS)
def test_physical_opening_matches_the_underlying_valve_remap_and_clamp(chain: OpeningChain) -> None:
    for max_open in (100, 80):
        under = _vt_valve(
            _min_opening_degree=chain.min_opening_degree,
            _max_opening_degree=chain.max_opening_degree,
            _max_closing_degree=chain.max_closing_degree,
            _opening_threshold=chain.opening_threshold,
        )
        under._max_open = max_open
        for command in range(101):
            expected = UnderlyingValve._get_controlled_percent(under, command)
            assert physical_opening(command, _with_clamp(chain, 0.0, float(max_open))) == expected


def _with_clamp(chain: OpeningChain, low: float, high: float) -> OpeningChain:
    return OpeningChain(
        chain.min_opening_degree, chain.max_opening_degree, chain.max_closing_degree, chain.opening_threshold, low, high
    )


@pytest.mark.parametrize("max_open", [100, 255, 80])
def test_physical_opening_without_remap_matches_the_scaling_of_the_valve_entity(max_open: int) -> None:
    under = _vt_valve(_min_opening_degree=None, _max_opening_degree=None)
    under._max_open = max_open
    chain = OpeningChain(clamp_min=0.0, clamp_max=float(max_open))
    for command in range(101):
        assert physical_opening(command, chain) == UnderlyingValve._get_controlled_percent(under, command)


def test_remap_table_has_fewer_levels_and_levels_rise() -> None:
    chain = OpeningChain(min_opening_degree=20, max_opening_degree=100, max_closing_degree=100, opening_threshold=10)
    table = build_step_table((chain,))
    assert len(table.reps) < 101
    assert list(table.openings) == sorted(set(table.openings))
    assert table.reps[0] == 0
    for command in range(101):
        assert physical_opening(table.reps[table.level_of[command]], chain) == physical_opening(command, chain)
    # Commands below the threshold all give the closed valve.
    assert {table.level_of[c] for c in range(10)} == {0}


def test_several_valves_use_the_coarsest() -> None:
    coarse = OpeningChain(min_opening_degree=0, max_opening_degree=20, max_closing_degree=100, opening_threshold=0)
    fine = OpeningChain()
    table_coarse = build_step_table((coarse,))
    assert len(table_coarse.reps) <= 21
    assert build_step_table((fine, coarse)).reps == table_coarse.reps
    assert build_step_table((coarse, fine)).reps == table_coarse.reps


# -- hold ---------------------------------------------------------------------------------------------------------

def test_hold_returns_the_rounded_command_and_keeps_it_during_the_cycle(clock) -> None:
    seq = make_seq(VALVE_SEQUENCING_HOLD)
    assert step(seq, 0.296) == pytest.approx(0.30)
    for linear in (0.2999, 0.295, 0.3042):
        assert step(seq, linear) == pytest.approx(0.30)
    # The next cycle takes the demand of the moment.
    assert step(seq, 0.2951, new_cycle=True, clock=clock) == pytest.approx(0.30)
    assert step(seq, 0.2749, new_cycle=True, clock=clock) == pytest.approx(0.27)


def test_hold_maps_a_command_to_the_command_of_its_physical_opening() -> None:
    chain = OpeningChain(min_opening_degree=20, max_opening_degree=100, max_closing_degree=100, opening_threshold=10)
    seq = make_seq(VALVE_SEQUENCING_HOLD, (chain,))
    out = step(seq, 0.04)
    assert out == 0.0
    out = step(seq, 0.5, new_cycle=False)  # held: no bypass needed to see the same level count
    assert seq.holding
    assert physical_opening(round(out * 100), chain) == physical_opening(50, chain)


# -- dither -------------------------------------------------------------------------------------------------------

def test_dither_average_converges_to_the_fraction(clock) -> None:
    seq = make_seq()
    demand = 0.0734
    outs = [step(seq, demand, new_cycle=True, clock=clock) for _ in range(2000)]
    assert set(outs) <= {0.07, 0.08}
    assert sum(outs) / len(outs) == pytest.approx(demand, abs=2e-4)
    assert abs(seq.diagnostics()["residual"]) <= 0.5


def test_dither_converges_in_linear_space_on_a_steep_curve(clock) -> None:
    seq = make_seq()
    demand = 0.37
    levels = []
    for _ in range(3000):
        out = step(seq, demand, CURVE.invert, power=CURVE.apply(demand), new_cycle=True, clock=clock)
        levels.append(CURVE.invert(out))
        assert abs(seq.diagnostics()["residual"]) <= 0.5
    # Two adjacent whole-percent openings, about 11 demand points apart.
    assert len({round(CURVE.apply(v) * 100) for v in levels}) == 2
    assert sum(levels) / len(levels) == pytest.approx(demand, abs=2e-3)


def test_dither_with_identity_curve_alternates_neighbours(clock) -> None:
    seq = make_seq()
    outs = [step(seq, 0.405, new_cycle=True, clock=clock) for _ in range(8)]
    assert set(outs) == {0.40, 0.41}
    assert outs.count(0.41) == 4


def test_dither_on_a_level_is_stable(clock) -> None:
    seq = make_seq()
    assert [step(seq, 0.40, new_cycle=True, clock=clock) for _ in range(5)] == [0.40] * 5


def test_dither_holds_the_choice_within_the_cycle(clock) -> None:
    seq = make_seq()
    first = step(seq, 0.405, new_cycle=True, clock=clock)
    for linear in (0.4051, 0.4049, 0.4062, 0.4038):
        assert step(seq, linear) == first


def test_dither_residual_reset_when_the_pair_jumps_more_than_one_level(clock) -> None:
    seq = make_seq()
    step(seq, 0.405, new_cycle=True, clock=clock)
    assert seq.diagnostics()["residual"] != 0.0
    step(seq, 0.605, new_cycle=True, clock=clock)  # far away: pair moved by many levels
    first_fraction = seq.diagnostics()["fraction"]
    assert first_fraction == pytest.approx(0.5, abs=1e-6)
    assert seq.diagnostics()["residual"] in (-0.5, 0.5, 0.0)
    # From a zero residual, a fraction of 0.5 takes the high level.
    assert seq.diagnostics()["held_command"] == 61


def test_dither_residual_reset_when_inactive(clock) -> None:
    seq = make_seq()
    step(seq, 0.405, new_cycle=True, clock=clock)
    assert seq.diagnostics()["residual"] != 0.0
    step(seq, 0.405, active=False)
    assert not seq.holding
    assert seq.diagnostics()["residual"] == 0.0


def test_hvac_mode_change_starts_from_a_zero_residual(clock) -> None:
    seq = make_seq()
    step(seq, 0.314, new_cycle=True, clock=clock)
    step(seq, 0.314, new_cycle=True, clock=clock)
    assert seq.diagnostics()["residual"] == pytest.approx(-0.2)
    step(seq, 0.314, hvac_mode="cool")
    # A fresh choice from a zero residual: fraction 0.4 -> low level, residual 0.4.
    assert seq.diagnostics()["residual"] == pytest.approx(0.4)


def test_dither_with_remap_alternates_distinct_physical_openings(clock) -> None:
    chain = OpeningChain(min_opening_degree=20, max_opening_degree=100, max_closing_degree=100, opening_threshold=10)
    seq = make_seq(chains=(chain,))
    table = seq.table
    outs = [step(seq, 0.5, new_cycle=True, clock=clock) for _ in range(40)]
    openings = {physical_opening(round(o * 100), chain) for o in outs}
    assert len(openings) <= 2
    assert all(round(o * 100) in table.reps for o in outs)


# -- bypass -------------------------------------------------------------------------------------------------------

def test_bypass_on_a_demand_move_larger_than_one_step(clock) -> None:
    seq = make_seq(VALVE_SEQUENCING_HOLD)
    assert step(seq, 0.30) == pytest.approx(0.30)
    assert step(seq, 0.3099) == pytest.approx(0.30)  # within one step (0.01)
    assert step(seq, 0.3201) == pytest.approx(0.32)  # more than one step: recomputed at once


def test_bypass_step_follows_the_curve_at_the_current_point() -> None:
    seq = make_seq(VALVE_SEQUENCING_HOLD)
    demand = 0.30
    first = step(seq, demand, CURVE.invert, power=CURVE.apply(demand))
    # About 11 demand points per percent of opening on the steep part: 5 points do not bypass.
    again = step(seq, demand + 0.05, CURVE.invert, power=CURVE.apply(demand + 0.05))
    assert again == first
    far = step(seq, demand + 0.13, CURVE.invert, power=CURVE.apply(demand + 0.13))
    assert far != first


def test_bypass_on_a_setpoint_change(clock) -> None:
    seq = make_seq(VALVE_SEQUENCING_HOLD)
    assert step(seq, 0.300) == pytest.approx(0.30)
    seq.note_setpoint_change()
    assert step(seq, 0.304) == pytest.approx(0.30)
    seq.note_setpoint_change()
    assert step(seq, 0.3071) == pytest.approx(0.31)


def test_cycle_start_echo_of_a_choice_does_not_open_a_new_cycle(clock) -> None:
    seq = make_seq(VALVE_SEQUENCING_HOLD)
    assert step(seq, 0.300) == pytest.approx(0.30)
    seq.note_setpoint_change()
    step(seq, 0.3071)
    seq.note_cycle_start()  # the restart that follows the forced recalculation
    assert step(seq, 0.3071 + 0.004) == pytest.approx(0.31)
    clock.advance(600)
    seq.note_cycle_start()
    assert step(seq, 0.3151) == pytest.approx(0.32)


# -- pass-through -------------------------------------------------------------------------------------------------

def test_pass_through_when_off_or_inactive(clock) -> None:
    for mode, active in ((VALVE_SEQUENCING_OFF, True), (VALVE_SEQUENCING_DITHER, False), (VALVE_SEQUENCING_HOLD, False)):
        seq = make_seq(mode)
        power = 0.3047
        seq.note_cycle_start()
        seq.note_setpoint_change()
        seq.update(power, power, identity, active=active, hvac_mode=HEAT)
        assert seq.output(power) is power
        assert not seq.holding


def test_unknown_mode_is_off() -> None:
    assert not ValveSequencer("sideways").enabled


def test_a_single_level_table_is_a_pass_through() -> None:
    chain = OpeningChain(min_opening_degree=50, max_opening_degree=50, max_closing_degree=0, opening_threshold=0)
    seq = make_seq(chains=(chain,))
    assert len(seq.table.reps) == 1
    seq.update(0.3, 0.3, identity, active=True, hvac_mode=HEAT)
    assert seq.output(0.3) == 0.3


# -- SmartPI wiring -----------------------------------------------------------------------------------------------

def make_algo(mode: str = VALVE_SEQUENCING_OFF, *, linearization: bool = True) -> SmartPI:
    algo = SmartPI(
        hass=MagicMock(),
        cycle_min=10,
        minimal_activation_delay=0,
        minimal_deactivation_delay=0,
        name="Seq",
        max_on_percent=1.0,
        deadband_c=0.05,
        enable_valve_linearization=linearization,
        valve_curve_params=ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0),
        valve_sequencing=mode,
    )
    algo.configure_valve_linearization(
        linearization, ValveCurveParams(min_valve=7.0, knee_valve=15.0, max_valve=100.0), valve_mode=True
    )
    return algo


def test_default_option_is_off() -> None:
    assert DEFAULT_OPTIONS[CONF_SMART_PI_VALVE_SEQUENCING] == VALVE_SEQUENCING_OFF


def run_algo(algo: SmartPI, temps, phase=SmartPIPhase.STABLE):
    """Drive calculate() with a scripted room temperature; return the command read after each tick."""
    outputs = []
    with patch.object(type(algo), "phase", new_callable=PropertyMock, return_value=phase):
        for index, temp in enumerate(temps):
            with patch("custom_components.vtherm_smartpi.algo.time.monotonic", return_value=1000.0 + 30.0 * index):
                algo.calculate(
                    target_temp=20.0, current_temp=temp, ext_current_temp=5.0, slope=0.0, hvac_mode=VThermHvacMode_HEAT
                )
            outputs.append((algo.on_percent, algo.calculated_on_percent, algo.linear_on_percent, algo.ctl.integral))
    return outputs


def test_off_leaves_the_outputs_unchanged() -> None:
    temps = [19.0 + 0.01 * (i % 40) for i in range(120)]
    reference = run_algo(make_algo(VALVE_SEQUENCING_OFF), temps)
    # The sequencer never answers in off mode: same outputs, same PI state, on_percent is the calculated one.
    assert [r[0] for r in reference] == [r[1] for r in reference]
    default = run_algo(make_algo(), temps)
    assert default == reference


@pytest.mark.parametrize("mode", [VALVE_SEQUENCING_HOLD, VALVE_SEQUENCING_DITHER])
def test_the_pi_keeps_its_own_output_whatever_the_sequencer_does(mode: str) -> None:
    temps = [19.0 + 0.01 * (i % 40) for i in range(120)]
    reference = run_algo(make_algo(VALVE_SEQUENCING_OFF), temps)
    algo = make_algo(mode)
    sequenced = run_algo(algo, temps)
    # The continuous output, the integral and the calculated command are the same as without the sequencer.
    assert [r[1:] for r in sequenced] == [r[1:] for r in reference]
    assert algo.valve_seq.holding


def test_phase_not_stable_is_a_pass_through() -> None:
    temps = [19.0 + 0.01 * (i % 40) for i in range(20)]
    for phase in (SmartPIPhase.HYSTERESIS, SmartPIPhase.CALIBRATION):
        algo = make_algo(VALVE_SEQUENCING_DITHER)
        outputs = run_algo(algo, temps, phase=phase)
        assert all(o[0] == o[1] for o in outputs)
        assert not algo.valve_seq.holding


def test_not_valve_mode_is_a_pass_through() -> None:
    algo = make_algo(VALVE_SEQUENCING_DITHER, linearization=False)
    algo.configure_valve_linearization(False, None, valve_mode=False)
    outputs = run_algo(algo, [19.0] * 5)
    assert all(o[0] == o[1] for o in outputs)
    assert not algo.valve_seq.holding


def test_off_hvac_resets_the_sequencer() -> None:
    algo = make_algo(VALVE_SEQUENCING_DITHER)
    run_algo(algo, [19.0] * 3)
    assert algo.valve_seq.holding
    from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_OFF
    with patch.object(type(algo), "phase", new_callable=PropertyMock, return_value=SmartPIPhase.STABLE):
        algo.calculate(target_temp=20.0, current_temp=19.0, ext_current_temp=5.0, slope=0.0, hvac_mode=VThermHvacMode_OFF)
    assert not algo.valve_seq.holding
    assert algo.on_percent == 0.0


def test_hvac_mode_change_resets_the_residual() -> None:
    algo = make_algo(VALVE_SEQUENCING_DITHER)
    run_algo(algo, [19.0] * 3)
    algo.valve_seq._acc = 0.3
    with patch.object(type(algo), "phase", new_callable=PropertyMock, return_value=SmartPIPhase.STABLE):
        algo.calculate(target_temp=20.0, current_temp=19.0, ext_current_temp=5.0, slope=0.0, hvac_mode=VThermHvacMode_COOL)
    assert algo.valve_seq._acc != 0.3


@pytest.mark.asyncio
async def test_applied_dithered_value_is_committed_for_learning_and_never_feeds_the_pi() -> None:
    algo = make_algo(VALVE_SEQUENCING_DITHER)
    run_algo(algo, [19.0 + 0.01 * (i % 7) for i in range(10)])
    pi_before = (algo.ctl.integral, algo._last_u_limited, algo.linear_on_percent)
    held = algo.on_percent
    await algo.on_command_receipt(make_receipt(held))
    # Learning and the dead time read the committed (applied) value ...
    assert algo.committed_on_percent == pytest.approx(held)
    # ... and the PI state and its continuous output are untouched by the receipt.
    assert (algo.ctl.integral, algo._last_u_limited, algo.linear_on_percent) == pi_before
    # A cycle start receipt asks the sequencer for a new choice.
    algo.valve_seq.note_cycle_start()
    assert algo.valve_seq._new_cycle or algo.valve_seq._last_choice_ts is not None


def test_read_opening_chains_reads_the_underlying_settings() -> None:
    remap = SimpleNamespace(
        _min_opening_degree=20, _max_opening_degree=100, _max_closing_degree=100, _opening_threshold=10, _min_open=0, _max_open=100
    )
    plain = SimpleNamespace(_min_opening_degree=None, _max_opening_degree=None, _min_open=0, _max_open=100)
    thermostat = SimpleNamespace(_underlyings=[remap, plain])
    chains = read_opening_chains(thermostat)
    assert chains[0].min_opening_degree == 20.0 and chains[0].clamp_max == 100.0
    assert chains[1].min_opening_degree is None
    regulated = SimpleNamespace(_underlyings_valve_regulation=[remap], _underlyings=[plain])
    chains = read_opening_chains(regulated)
    assert len(chains) == 1 and chains[0].clamp_min is None
    assert read_opening_chains(MagicMock()) == ()


# -- recompute rule -----------------------------------------------------------------------------------------------

@pytest.mark.parametrize("mode", [VALVE_SEQUENCING_HOLD, VALVE_SEQUENCING_DITHER, VALVE_SEQUENCING_PWM])
def test_step_rule_recomputes_after_more_than_one_step(mode: str, clock) -> None:
    seq = ValveSequencer(mode, VALVE_RECOMPUTE_STEP)
    first = step(seq, 0.30)
    assert step(seq, 0.305) == first  # within one step (0.01)
    assert step(seq, 0.32) != first  # more than one step from the anchor: recomputed


@pytest.mark.parametrize("mode", [VALVE_SEQUENCING_HOLD, VALVE_SEQUENCING_DITHER, VALVE_SEQUENCING_PWM])
def test_strict_rule_recomputes_after_more_than_a_tenth_of_demand(mode: str, clock) -> None:
    seq = ValveSequencer(mode, VALVE_RECOMPUTE_STRICT)
    first = step(seq, 0.30)
    assert step(seq, 0.32) == first
    assert step(seq, 0.399) == first  # 0.099 from the anchor
    assert step(seq, 0.401) != first  # more than 0.10
    seq.note_setpoint_change()  # a setpoint change still recomputes at once
    anchor = seq.diagnostics()["held_command"]
    assert step(seq, 0.6) != anchor


def test_strict_rule_uses_the_physical_step_when_it_is_wider_than_a_tenth(clock) -> None:
    # A coarse remap: the widest physical step is 0.20 of demand, wider than the strict minimum.
    coarse = OpeningChain(clamp_min=0, clamp_max=5)  # 0..5 percent scaling: levels 20 command points apart
    seq = ValveSequencer(VALVE_SEQUENCING_HOLD, VALVE_RECOMPUTE_STRICT)
    seq.set_chains((coarse,))
    assert len(seq.table.reps) == 6
    first = step(seq, 0.50)
    assert step(seq, 0.65) == first  # 0.15 > 0.10 but within one (0.20) physical step
    assert step(seq, 0.75) != first


def test_unknown_recompute_rule_is_step() -> None:
    assert ValveSequencer(VALVE_SEQUENCING_HOLD, "sideways").recompute == VALVE_RECOMPUTE_STEP
    assert ValveSequencer(VALVE_SEQUENCING_HOLD).recompute == VALVE_RECOMPUTE_STEP


def test_default_recompute_option_is_step() -> None:
    assert DEFAULT_OPTIONS[CONF_SMART_PI_VALVE_SEQUENCING_RECOMPUTE] == VALVE_RECOMPUTE_STEP


# -- pwm ----------------------------------------------------------------------------------------------------------

CYCLE_S = 600.0


def drive(seq, clock, linear, *, cycles, calc_gaps=None, start=None, to_linear=identity, power=None):
    """Run calculations against the patched clock; return samples (time, output, cycle index).

    ``calc_gaps`` is an iterator of seconds between two calculations (default 60 s); the cycle
    start of the thermostat is notified at the first calculation at or after each cycle boundary.
    """
    t = clock.now if start is None else start
    origin = t
    boundary = origin + CYCLE_S
    index = 0
    samples = []
    gaps = calc_gaps if calc_gaps is not None else iter(lambda: 60.0, None)
    while t < origin + cycles * CYCLE_S:
        clock.now = t
        if t >= boundary:
            seq.note_cycle_start()
            boundary += CYCLE_S
            index += 1
        demand = linear(t) if callable(linear) else linear
        seq.update(demand if power is None else power, demand, to_linear, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
        samples.append((t, seq.output(demand), index))
        t += next(gaps, cycles * CYCLE_S)
    clock.now = t
    return samples


def time_average(samples) -> float:
    total = sum(out * (samples[i + 1][0] - samples[i][0]) for i, (_, out, _) in enumerate(samples[:-1]))
    return total / (samples[-1][0] - samples[0][0])


def moves_per_cycle(samples) -> dict[int, int]:
    moves: dict[int, int] = {}
    for previous, current in zip(samples, samples[1:]):
        moves.setdefault(current[2], 0)
        if current[1] != previous[1]:
            moves[current[2]] += 1
    return moves


def make_pwm(**kwargs) -> ValveSequencer:
    return ValveSequencer(VALVE_SEQUENCING_PWM, **kwargs)


@pytest.mark.parametrize("demand", [0.4037, 0.405, 0.4083, 0.4012, 0.4096])
def test_pwm_average_equals_the_demand_with_calculations_every_minute(demand: float, clock) -> None:
    seq = make_pwm()
    samples = drive(seq, clock, demand, cycles=300)
    assert {out for _, out, _ in samples} <= {0.40, 0.41}
    assert time_average(samples) == pytest.approx(demand, abs=3e-4)
    assert abs(seq.diagnostics()["carry"]) <= CYCLE_S


@pytest.mark.parametrize("demand", [0.4037, 0.4083])
def test_pwm_average_equals_the_demand_with_irregular_calculations(demand: float, clock) -> None:
    rng = random.Random(7)
    gaps = iter(lambda: rng.uniform(15.0, 140.0), None)
    seq = make_pwm()
    samples = drive(seq, clock, demand, cycles=300, calc_gaps=gaps)
    assert time_average(samples) == pytest.approx(demand, abs=5e-4)
    assert abs(seq.diagnostics()["carry"]) <= CYCLE_S


def test_pwm_average_follows_the_demand_on_a_steep_curve(clock) -> None:
    seq = make_pwm()
    demand = 0.37
    samples = drive(seq, clock, demand, cycles=300, to_linear=CURVE.invert, power=CURVE.apply(demand))
    average = sum(
        CURVE.invert(out) * (samples[i + 1][0] - samples[i][0]) for i, (_, out, _) in enumerate(samples[:-1])
    ) / (samples[-1][0] - samples[0][0])
    assert average == pytest.approx(demand, abs=2e-3)


def test_pwm_moves_at_most_once_per_cycle_and_the_order_alternates(clock) -> None:
    seq = make_pwm()
    samples = drive(seq, clock, 0.4037, cycles=40)
    moves = moves_per_cycle(samples)
    assert all(count <= 1 for index, count in moves.items() if index >= 1)
    # The share is 0.37 of a cycle: both openings are used in every cycle, the order alternates.
    firsts = []
    for index in range(40):
        outs = [out for _, out, i in samples if i == index]
        assert set(outs) == {0.40, 0.41}
        firsts.append(outs[0])
    assert all(first != following for first, following in zip(firsts, firsts[1:]))


def test_pwm_switches_at_the_first_calculation_after_the_planned_time(clock) -> None:
    seq = make_pwm()
    samples = drive(seq, clock, 0.4049, cycles=1)  # 294 s at the high opening first
    # The first cycle takes the high opening first and switches at 300 s (the first calculation after 294 s).
    assert [out for _, out, _ in samples[:5]] == [0.41] * 5
    assert samples[5][1] == 0.40 and samples[5][0] - samples[0][0] == 300.0
    seq = make_pwm()
    clock.now = 5000.0
    gaps = iter([100.0] * 20)
    samples = drive(seq, clock, 0.4037, cycles=1, calc_gaps=gaps)  # high 222 s first: switch at 300 s
    switch = next(t for t, out, _ in samples if out == 0.40)
    assert switch - samples[0][0] == 300.0


@pytest.mark.parametrize("demand,level", [(0.4001, 0.40), (0.4099, 0.41)])
def test_pwm_holds_one_opening_when_the_share_is_near_0_or_1(demand: float, level: float, clock) -> None:
    seq = make_pwm()
    samples = drive(seq, clock, demand, cycles=3)
    assert {out for _, out, _ in samples} == {level}
    # The carry keeps the average over many cycles.
    seq = make_pwm()
    clock.now = 9000.0
    samples = drive(seq, clock, demand, cycles=300)
    assert time_average(samples) == pytest.approx(demand, abs=3e-4)
    assert all(count <= 1 for count in moves_per_cycle(samples).values())


def test_pwm_carry_is_bounded(clock) -> None:
    seq = make_pwm()
    for now in (1000.0, 1060.0):
        clock.now = now
        seq.update(0.405, 0.405, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.output(0.405) == 0.41  # the high opening comes first, 300 s planned
    # The next calculation comes 3000 s later, inside the same cycle for the sequencer: the switch is
    # 2760 s late. At the next choice the plan owes 0.5 x 3120 s and delivered 3060 s at the high opening:
    # the carry is bounded to one cycle.
    clock.now = 4060.0
    seq.update(0.405, 0.405, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.output(0.405) == 0.40
    clock.now = 4120.0
    seq.note_cycle_start()
    seq.update(0.405, 0.405, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.diagnostics()["carry"] == -CYCLE_S
    assert seq.output(0.405) == 0.40  # the debt keeps the low opening for the whole cycle


def _pending_carry(seq: ValveSequencer, clock) -> float:
    """Run hold cycles at a tiny share (the low opening is held): the share of the held cycles is owed."""
    drive(seq, clock, 0.4001, cycles=4)
    return seq.diagnostics()["carry"]


def test_pwm_carry_grows_over_held_cycles_and_resets(clock) -> None:
    seq = make_pwm()
    owed = _pending_carry(seq, clock)
    assert owed == pytest.approx(3 * 0.01 * CYCLE_S)  # the share (6 s) of each of the three ended plans
    # Inactive: dropped.
    seq.update(0.4001, 0.4001, identity, active=False, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.diagnostics()["carry"] == 0.0 and seq.diagnostics()["planned_high_s"] == 0.0
    # HVAC mode change: dropped.
    seq = make_pwm()
    _pending_carry(seq, clock)
    seq.note_cycle_start()
    clock.advance(CYCLE_S)
    seq.update(0.4001, 0.4001, identity, active=True, hvac_mode="cool", cycle_s=CYCLE_S)
    assert seq.diagnostics()["planned_high_s"] == pytest.approx(0.01 * CYCLE_S)
    # Reset (learning reset): dropped.
    seq = make_pwm()
    _pending_carry(seq, clock)
    seq.reset()
    assert seq.diagnostics()["carry"] == 0.0 and not seq.holding
    # Bracket jump of more than one level: dropped.
    seq = make_pwm()
    _pending_carry(seq, clock)
    seq.note_cycle_start()
    clock.advance(CYCLE_S)
    seq.update(0.605, 0.605, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.diagnostics()["planned_high_s"] == pytest.approx(0.5 * CYCLE_S)
    # Bracket move of one level: kept.
    seq = make_pwm()
    owed = _pending_carry(seq, clock)
    seq.note_cycle_start()
    clock.advance(CYCLE_S)
    seq.update(0.4101, 0.4101, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.diagnostics()["planned_high_s"] > 0.01 * CYCLE_S + owed * 0.5


def test_pwm_recompute_restarts_the_plan_for_the_rest_of_the_cycle(clock) -> None:
    seq = make_pwm()
    drive(seq, clock, 0.4037, cycles=1, calc_gaps=iter([60.0] * 3))  # three calculations: 0, 60, 120 s
    start = 1000.0
    assert seq._cycle_end == start + CYCLE_S
    # The demand moves by more than one step at 180 s: the plan restarts on the 420 s that are left.
    clock.now = start + 180.0
    seq.update(0.4537, 0.4537, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq._cycle_end == start + CYCLE_S
    assert seq.diagnostics()["low_command"] == 45 and seq.diagnostics()["high_command"] == 46
    assert seq.diagnostics()["held_command"] in (45, 46)
    assert seq.diagnostics()["planned_high_s"] == pytest.approx(0.37 * 420.0, abs=1.0)
    assert seq._switch_at <= start + CYCLE_S
    # The restarted plan ends the cycle at the other opening, which the next cycle starts with.
    for offset in (240.0, 300.0, 360.0, 420.0, 480.0, 540.0):
        clock.now = start + offset
        seq.update(0.4537, 0.4537, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    last = seq.output(0.4537)
    clock.now = start + CYCLE_S
    seq.note_cycle_start()
    seq.update(0.4537, 0.4537, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq.output(0.4537) == last


@pytest.mark.parametrize("every", [2, 3, 4])
def test_pwm_average_holds_with_setpoint_changes_inside_the_cycles(every: int, clock) -> None:
    # A plan cut by a recompute owes nothing for the time it did not reach: the average stays the demand.
    seq = make_pwm()
    demand = 0.4037
    samples = []
    for index in range(1500):
        clock.now = 1000.0 + 60.0 * index
        if index % every == 0:
            seq.note_setpoint_change()
        seq.update(demand, demand, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
        samples.append((clock.now, seq.output(demand), 0))
    assert time_average(samples) == pytest.approx(demand, abs=5e-4)


def test_pwm_average_follows_a_demand_that_moves_one_step_inside_the_cycles(clock) -> None:
    # The demand alternates between two neighbouring brackets every 3 minutes: each move recomputes the plan.
    seq = make_pwm()

    def demand(t: float) -> float:
        return 0.4037 if int((t - 1000.0) // 180.0) % 2 == 0 else 0.4157

    samples = drive(seq, clock, demand, cycles=300)
    expected = sum(demand(t) * (samples[i + 1][0] - t) for i, (t, _, _) in enumerate(samples[:-1]))
    expected /= samples[-1][0] - samples[0][0]
    assert time_average(samples) == pytest.approx(expected, abs=1e-3)


def test_pwm_recompute_without_a_move_keeps_the_plan(clock) -> None:
    seq = make_pwm()
    drive(seq, clock, 0.4037, cycles=1, calc_gaps=iter([60.0] * 3))
    switch_at, planned = seq._switch_at, seq.diagnostics()["planned_high_s"]
    clock.now = 1180.0
    seq.update(0.4052, 0.4052, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert (seq._switch_at, seq.diagnostics()["planned_high_s"]) == (switch_at, planned)


def test_pwm_setpoint_change_plans_a_whole_cycle_from_now(clock) -> None:
    seq = make_pwm()
    drive(seq, clock, 0.4037, cycles=1, calc_gaps=iter([60.0] * 3))
    clock.now = 1200.0
    seq.note_setpoint_change()
    seq.update(0.4037, 0.4037, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq._cycle_end == 1200.0 + CYCLE_S


def test_pwm_cycle_start_echo_of_a_choice_does_not_open_a_new_cycle(clock) -> None:
    seq = make_pwm()
    seq.update(0.4037, 0.4037, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    cycle_end = seq._cycle_end
    seq.note_cycle_start()
    clock.advance(2.0)
    seq.update(0.4037, 0.4037, identity, active=True, hvac_mode=HEAT, cycle_s=CYCLE_S)
    assert seq._cycle_end == cycle_end


def test_pwm_pass_through_outside_the_bracket_range(clock) -> None:
    seq = make_pwm()
    samples = drive(seq, clock, 1.0, cycles=3)
    assert {out for _, out, _ in samples} == {1.0}
    samples = drive(seq, clock, 0.0, cycles=3)
    assert {out for _, out, _ in samples} == {0.0}


def test_pwm_in_the_algo_keeps_the_pi_output_and_the_option_is_wired() -> None:
    temps = [19.0 + 0.01 * (i % 40) for i in range(120)]
    reference = run_algo(make_algo(VALVE_SEQUENCING_OFF), temps)
    algo = make_algo(VALVE_SEQUENCING_PWM)
    algo.valve_seq.recompute = VALVE_RECOMPUTE_STRICT
    sequenced = run_algo(algo, temps)
    assert [r[1:] for r in sequenced] == [r[1:] for r in reference]
    assert algo.valve_seq.holding
    assert algo.valve_seq.mode == VALVE_SEQUENCING_PWM
