"""Passive-episode consistency of the b windows: a window falling away from the first ones of its episode ends the b
learning of the episode, and the open episode survives a restart that is resumed."""
from __future__ import annotations

from unittest.mock import patch

import pytest

from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.ab_estimator import ABEstimator
from custom_components.vtherm_smartpi.smartpi.const import B_EPISODE_DROP_REL
from custom_components.vtherm_smartpi.smartpi.power_steps import PowerSteps

T_INT, T_EXT = 20.0, 5.0
DELTA = T_INT - T_EXT
MS = 1.0e-4          # unit of the b values below
LOW = "skip: b low late in passive period"
UNOBSERVED = "skip: b passive period not observed"
WALL_OFFSET = 1_700_000_000.0
MONO_SHIFT = -50_000.0     # the monotonic clock of the new session starts elsewhere


def _window(est, b, episode, *, power=0.0, k=0, t0=0.0, unobserved=False):
    """One passive window whose b measurement is b (a is the one of the estimator)."""
    slope = est._a_for_b() * power - b * DELTA
    est.learn(
        dT_int_per_min=slope,
        u=0.0,
        t_int=T_INT,
        t_ext=T_EXT,
        residual_power=power,
        power_window=(t0 + 1200.0 * k, t0 + 1200.0 * (k + 1)),
        episode=episode,
        episode_unobserved=unobserved,
    )


def _hist(est):
    return [round(v / MS, 3) for v in est.b_meas_hist]


def test_threshold_is_a_quarter_below_the_first_two_windows():
    assert B_EPISODE_DROP_REL == 0.25


def test_episode_ends_at_the_first_low_window_and_resumes_at_the_next_cut():
    est = ABEstimator()
    for k, b in enumerate([4, 4, 4, 2.5, 4, 4]):
        _window(est, b * MS, 100.0, k=k)
    assert _hist(est) == [4, 4, 4]
    assert est.learn_last_reason == LOW
    assert est.diag_b_last_reason == LOW
    _window(est, 4 * MS, 200.0)
    assert _hist(est) == [4, 4, 4, 4]


def test_threshold_and_high_side():
    est = ABEstimator()
    for k, b in enumerate([4, 4, 3.05, 8, 2.95]):      # 3.05 is 23.75 % under the reference, 2.95 is 26.25 % under
        _window(est, b * MS, 100.0, k=k)
    assert _hist(est) == [4, 4, 3.05, 8]
    assert est.learn_last_reason == LOW


def test_first_two_windows_set_the_reference_whatever_their_value():
    est = ABEstimator()
    for k, b in enumerate([2, 4, 3.2, 2.5]):           # reference 3, 3.2 passes, 2.5 is 16 % under: accepted
        _window(est, b * MS, 100.0, k=k)
    assert _hist(est) == [2, 4, 3.2, 2.5]


def test_windows_without_an_episode_are_not_filtered():
    est = ABEstimator()
    for b in [4, 4, 1, 1]:
        est.learn(dT_int_per_min=-b * MS * DELTA, u=0.0, t_int=T_INT, t_ext=T_EXT)
    assert _hist(est) == [4, 4, 1, 1]


def test_reference_follows_a_change_of_a():
    est = ABEstimator()
    est.a = 0.02
    est.learn_ok_count_a = 1                                  # a usable
    p = 0.5
    for k in range(2):
        _window(est, 4.0 * MS, 100.0, power=p, k=k)           # b = (a p - slope) / delta, with a = 0.02
    est.a = 0.03
    est._follow_a(0.02, 1.0)                                  # the replay of the b history when a changes
    shifted = 4.0 * MS + 0.01 * p / DELTA
    assert [pair[0] for pair in est._ep_ref] == pytest.approx([shifted] * 2)
    # A window 20 % under the new reference stays, one 30 % under ends the episode.
    _window(est, 0.8 * shifted, 100.0, k=2)
    assert est.learn_last_reason != LOW
    _window(est, 0.7 * shifted, 100.0, k=3)
    assert est.learn_last_reason == LOW


def test_reference_follows_the_response_model():
    est = ABEstimator()
    est.a = 0.02
    est.learn_ok_count_a = 1
    for k in range(2):
        _window(est, 4.0 * MS, 100.0, power=0.5, k=k)
    est.replay_b_power(lambda window: 0.25, 1.0)             # the delivered power halves
    assert [pair[0] for pair in est._ep_ref] == pytest.approx([4.0 * MS - 0.02 * 0.25 / DELTA] * 2)
    assert [pair[1][2] for pair in est._ep_ref] == [0.25] * 2


def test_reset_and_b_reset_forget_the_episode():
    est = ABEstimator()
    _window(est, 4 * MS, 100.0)
    est.reset()
    assert est._ep_id is None and not est._ep_ref


def test_unobserved_episode_takes_no_window_until_the_next_cut():
    est = ABEstimator()
    for k in range(3):
        _window(est, 4 * MS, 100.0, k=k, unobserved=True)
    assert _hist(est) == []
    assert est.learn_last_reason == UNOBSERVED
    _window(est, 4 * MS, 200.0)
    assert _hist(est) == [4]


# ---------- Persistence across a restart ----------

class _Clock:
    """Monotonic and wall clocks of the timestamp helpers."""

    def __init__(self) -> None:
        self.mono = 1000.0
        self.shift = 0.0

    def monotonic(self) -> float:
        return self.mono + self.shift

    def time(self) -> float:
        return self.mono + WALL_OFFSET


class _Room:
    """The estimator and the power steps of a thermostat, saved and restarted as the algorithm does."""

    def __init__(self) -> None:
        self.clock = _Clock()
        self.est = ABEstimator()
        self.steps = PowerSteps("t")
        self.k = 0

    def run(self, u: float, minutes: float) -> None:
        for _ in range(int(minutes * 6)):
            self.clock.mono += 10.0
            self.steps.observe(
                now=self.clock.monotonic(), dt_s=10.0, u=u, hvac_mode=VThermHvacMode_HEAT, model=None,
            )

    def window(self, b: float) -> None:
        self.k += 1
        _window(
            self.est, b * MS, self.steps.cut_start, k=self.k, t0=self.clock.monotonic(),
            unobserved=self.steps.cut_unobserved,
        )

    def restart(self, bridged: bool, *, state_of_est: dict | None = None) -> None:
        """Save, restart the host (new monotonic clock) after a short stop, load and apply the decision."""
        with patch("custom_components.vtherm_smartpi.smartpi.timestamp_utils.time", self.clock):
            est_state, steps_state = self.est.save_state(), self.steps.save_state()
            self.clock.mono += 60.0
            self.clock.shift = MONO_SHIFT
            self.est = ABEstimator()
            self.steps = PowerSteps("t")
            self.est.load_state(est_state if state_of_est is None else state_of_est)
            self.steps.load_state(steps_state)
        self.steps.resolve_restart(bridged)
        self.est.resume_b_episode(bridged)


def _cooling_room() -> _Room:
    room = _Room()
    room.run(1.0, 20.0)
    room.run(0.0, 30.0)                       # the cut
    room.window(4.0)
    room.window(4.0)
    return room


def test_resumed_restart_keeps_the_open_episode():
    room = _cooling_room()
    room.restart(True)
    room.run(0.0, 5.0)
    assert not room.steps.cut_unobserved
    room.window(2.5)                          # the same cut goes on: 37.5 % under the reference of before the stop
    assert _hist(room.est) == [4, 4]
    assert room.est.learn_last_reason == LOW


def test_resumed_restart_keeps_the_reference_before_the_threshold():
    room = _cooling_room()
    room.restart(True)
    room.run(0.0, 5.0)
    room.window(3.2)                          # 20 % under the reference of before the stop: accepted
    assert _hist(room.est) == [4, 4, 3.2]


def test_resumed_restart_keeps_an_episode_already_ended():
    room = _cooling_room()
    room.window(2.5)                          # ends the episode
    room.restart(True)
    room.run(0.0, 5.0)
    room.window(4.0)
    assert _hist(room.est) == [4, 4]
    assert room.est.learn_last_reason == LOW


def test_restart_that_is_not_resumed_ends_the_episode_until_the_next_cut():
    room = _cooling_room()
    room.restart(False)
    room.run(0.0, 40.0)
    assert room.steps.cut_unobserved
    room.window(4.0)
    room.window(4.0)
    assert _hist(room.est) == [4, 4]
    assert room.est.learn_last_reason == UNOBSERVED
    room.run(1.0, 20.0)
    room.run(0.0, 30.0)                       # a new cut, seen
    assert not room.steps.cut_unobserved
    room.window(4.0)
    assert _hist(room.est) == [4, 4, 4]


def test_resumed_restart_in_an_unobserved_period_keeps_it_unobserved():
    room = _cooling_room()
    room.restart(False)
    room.run(0.0, 10.0)
    room.restart(True)
    room.run(0.0, 10.0)
    assert room.steps.cut_unobserved
    room.window(4.0)
    assert _hist(room.est) == [4, 4]


def test_resumed_restart_with_another_cut_opens_a_new_episode():
    room = _cooling_room()
    room.restart(True)
    room.run(1.0, 20.0)                       # power starts, then a new cut
    room.run(0.0, 30.0)
    room.window(2.0)
    room.window(2.0)
    room.window(1.9)                          # reference of the new episode, not of the saved one
    assert _hist(room.est) == [4, 4, 2, 2, 1.9]


def test_state_saved_without_the_episode_loads_without_one():
    room = _cooling_room()
    with patch("custom_components.vtherm_smartpi.smartpi.timestamp_utils.time", room.clock):
        state = room.est.save_state()
    assert "b_episode" in state
    del state["b_episode"]
    est = ABEstimator()
    est.load_state(state)
    assert est._ep_id is None and not est._ep_ref and not est._ep_ended
    assert _hist(est) == [4, 4]
    _window(est, 4 * MS, 100.0)
    assert _hist(est) == [4, 4, 4]


@pytest.mark.parametrize(
    "episode",
    [
        "x",
        {"start_wall": None, "ended": False, "ref": []},
        {"start_wall": WALL_OFFSET, "ended": "no", "ref": []},
        {"start_wall": WALL_OFFSET, "ended": False, "ref": [[1.0, None], [1.0, None], [1.0, None]]},
        {"start_wall": WALL_OFFSET, "ended": False, "ref": [["x", None]]},
        {"start_wall": WALL_OFFSET, "ended": False, "ref": [1.0]},
    ],
)
def test_malformed_episode_is_ignored(episode):
    est = ABEstimator()
    est.load_state({"b_episode": episode, "b_meas_hist": [4 * MS]})
    assert est._ep_id is None and not est._ep_ref and not est._ep_ended


def test_unobserved_restart_flag_is_saved_with_the_restart_context_only_when_set():
    room = _cooling_room()
    with patch("custom_components.vtherm_smartpi.smartpi.timestamp_utils.time", room.clock):
        assert "cut_lost" not in room.steps.save_state()["restart"]
    room.restart(False)
    room.run(0.0, 5.0)
    with patch("custom_components.vtherm_smartpi.smartpi.timestamp_utils.time", room.clock):
        assert room.steps.save_state()["restart"]["cut_lost"] is True


@pytest.mark.parametrize("offset, continues", [(0.0, True), (0.5, True), (-0.5, True), (60.0, False)])
def test_saved_episode_is_matched_with_the_cut_within_a_tolerance(offset, continues):
    est = ABEstimator()
    for k in range(2):
        _window(est, 4 * MS, 100.0, k=k)
    clock = _Clock()
    with patch("custom_components.vtherm_smartpi.smartpi.timestamp_utils.time", clock):
        state = est.save_state()
        clock.shift = MONO_SHIFT
        loaded = ABEstimator()
        loaded.load_state(state)
        cut = loaded._ep_id
    _window(loaded, 2.5 * MS, cut + offset, k=3)       # 37.5 % under the saved reference
    assert (loaded.learn_last_reason == LOW) is continues
