"""a observations keep the time window of their measurement, saved in wall-clock time as for b."""
import json
import time
from collections import deque

import pytest

from custom_components.vtherm_smartpi.hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from custom_components.vtherm_smartpi.smartpi.ab_estimator import ABEstimator

HEAT, COOL = str(VThermHvacMode_HEAT), str(VThermHvacMode_COOL)
T_INT, T_EXT = 20.0, 5.0
DELTA = T_INT - T_EXT
SLOPE = 0.02
GEOMETRY = (1.0, 120.0, 900.0)


def _window(back_s: float = 600.0, length_s: float = 300.0) -> tuple[float, float]:
    end = time.monotonic() - back_s
    return end - length_s, end


def _learn_a(est, window, geometry=None, slope=SLOPE):
    est.learn(dT_int_per_min=slope, u=1.0, t_int=T_INT, t_ext=T_EXT, hvac_mode=VThermHvacMode_HEAT,
              power_geometry=geometry, power_window=window)


def _wall(window) -> tuple[float, float]:
    offset = time.time() - time.monotonic()
    return window[0] + offset, window[1] + offset


def test_a_observation_keeps_its_window():
    est = ABEstimator()
    window = _window()
    _learn_a(est, window)
    assert est._a_obs_hist[-1] == (SLOPE, DELTA, 1.0, None, *window)
    _learn_a(est, window, GEOMETRY)
    assert est._a_obs_hist[-1] == (SLOPE, DELTA, 1.0, GEOMETRY, *window)


def test_a_observation_without_window_is_unchanged():
    est = ABEstimator()
    _learn_a(est, None)
    assert est._a_obs_hist[-1] == (SLOPE, DELTA, 1.0)
    _learn_a(est, None, GEOMETRY)
    assert est._a_obs_hist[-1] == (SLOPE, DELTA, 1.0, GEOMETRY)
    assert [len(o) for o in est.save_state()["a_obs_hist"]] == [3, 3]


def test_saved_a_observation_carries_the_window_in_wall_time():
    est = ABEstimator()
    window = _window()
    _learn_a(est, window, GEOMETRY)
    saved = est.save_state()["a_obs_hist"][-1]
    assert len(saved) == 5 and saved[:3] == [SLOPE, DELTA, 1.0]
    assert saved[3:] == pytest.approx(_wall(window), abs=1e-3)
    assert saved[3] != window[0]
    json.dumps(saved)


def test_a_window_survives_save_and_load():
    est = ABEstimator()
    window = _window()
    _learn_a(est, window, GEOMETRY)
    est.a_meas_hist.appendleft(0.03)                # a measurement without observation
    est._a_obs_hist.appendleft(None)
    restored = ABEstimator()
    restored.load_state(json.loads(json.dumps(est.save_state())))
    assert restored._a_obs_hist[0] is None
    obs = restored._a_obs_hist[-1]
    assert obs[:3] == (SLOPE, DELTA, 1.0) and obs[3] is None        # the geometry is not saved
    assert obs[4:] == pytest.approx(window, abs=1e-3)
    assert list(restored.a_meas_hist) == list(est.a_meas_hist)
    # saved again, the same wall-clock window
    assert restored.save_state()["a_obs_hist"][-1][3:] == pytest.approx(est.save_state()["a_obs_hist"][-1][3:], abs=1e-3)


def test_state_saved_with_three_value_a_observations_loads_unchanged():
    est = ABEstimator()
    _learn_a(est, None)
    state = est.save_state()
    state["a_obs_hist"] = [[SLOPE, DELTA, 1.0]]
    restored = ABEstimator()
    restored.load_state(state)
    assert list(restored._a_obs_hist) == [(SLOPE, DELTA, 1.0)]
    state["a_obs_hist"] = [None]
    restored = ABEstimator()
    restored.load_state(state)
    assert list(restored._a_obs_hist) == [None]


@pytest.mark.parametrize("tail", [[None, None], ["x", 1.0], [float("nan"), 5.0], [-1.0, 5.0], [1e12, 1e11]])
def test_malformed_a_window_is_dropped_and_the_observation_kept(tail):
    est = ABEstimator()
    _learn_a(est, None)
    state = est.save_state()
    state["a_obs_hist"] = [[SLOPE, DELTA, 1.0, *tail]]
    restored = ABEstimator()
    restored.load_state(state)
    assert list(restored._a_obs_hist) == [(SLOPE, DELTA, 1.0)]
    assert restored.a_meas_hist == est.a_meas_hist


def test_a_observation_of_another_length_is_dropped():
    est = ABEstimator()
    _learn_a(est, None)
    state = est.save_state()
    state["a_obs_hist"] = [[SLOPE, DELTA, 1.0, 1.0]]
    restored = ABEstimator()
    restored.load_state(state)
    assert list(restored._a_obs_hist) == [None]


def test_window_does_not_change_the_replay_of_a_measurements():
    est = ABEstimator()
    window = _window()
    _learn_a(est, window)
    est.b = 2 * est.b
    est._replay_a_measurements(1.0)
    assert est.a_meas_hist[-1] == pytest.approx((SLOPE + est.b * DELTA) / 1.0)
    assert est._a_obs_hist[-1][4:] == window


def test_replay_of_the_power_keeps_the_window():
    est = ABEstimator()
    window = _window()
    _learn_a(est, window, GEOMETRY)
    _learn_a(est, window)                           # no geometry: discarded as before
    assert est.replay_a_power(lambda geometry: 0.5, 1.0, "test") is True
    assert list(est._a_obs_hist) == [(SLOPE, DELTA, 0.5, GEOMETRY, *window)]
    assert list(est.a_meas_hist) == pytest.approx([(SLOPE + est.b * DELTA) / 0.5])


def test_power_unit_scaling_keeps_the_window():
    est = ABEstimator()
    est.model_hvac_mode = HEAT
    window = _window()
    _learn_a(est, window, GEOMETRY)
    _learn_a(est, window)
    est.scale_a_channel(2.0, HEAT)
    first, second = est._a_obs_hist
    assert first[:3] == pytest.approx((SLOPE, DELTA, 0.5)) and first[3] == pytest.approx((0.5, 120.0, 900.0))
    assert first[4:] == window
    assert second[:3] == pytest.approx((SLOPE, DELTA, 0.5)) and second[3] is None and second[4:] == window


def test_mode_snapshot_round_trip_keeps_the_window():
    est = ABEstimator()
    est.ensure_hvac_mode(VThermHvacMode_HEAT)
    window = _window()
    _learn_a(est, window, GEOMETRY)
    _learn_a(est, None)
    est.a_meas_hist.appendleft(0.03)
    est._a_obs_hist.appendleft(None)
    est.ensure_hvac_mode(VThermHvacMode_COOL)
    saved = json.loads(json.dumps(est.save_state()["mode_stash"][HEAT]["a_obs_hist"]))
    assert saved[0] is None and saved[2] == [SLOPE, DELTA, 1.0]
    assert saved[1][3:] == pytest.approx(_wall(window), abs=1e-3)

    restored = ABEstimator()
    restored.load_state(json.loads(json.dumps(est.save_state())))
    restored.ensure_hvac_mode(VThermHvacMode_HEAT)
    assert restored._a_obs_hist[0] is None
    assert restored._a_obs_hist[1][:3] == (SLOPE, DELTA, 1.0) and restored._a_obs_hist[1][4:] == pytest.approx(window, abs=1e-3)
    assert restored._a_obs_hist[2] == (SLOPE, DELTA, 1.0)
    assert len(restored.a_meas_hist) == 3


def test_mode_snapshot_with_a_malformed_window_restores_without_it():
    est = ABEstimator()
    est.ensure_hvac_mode(VThermHvacMode_HEAT)
    _learn_a(est, _window())
    est.ensure_hvac_mode(VThermHvacMode_COOL)
    est._mode_stash[HEAT]["a_obs_hist"] = [[SLOPE, DELTA, 1.0, "x", None]]
    est.ensure_hvac_mode(VThermHvacMode_HEAT)
    assert list(est._a_obs_hist) == [(SLOPE, DELTA, 1.0)]


def test_power_unit_scaling_of_a_set_aside_channel_keeps_the_window():
    est = ABEstimator()
    est.ensure_hvac_mode(VThermHvacMode_HEAT)
    window = _window()
    _learn_a(est, window)
    est.ensure_hvac_mode(VThermHvacMode_COOL)
    before = est._mode_stash[HEAT]["a_obs_hist"][0]
    est.scale_a_channel(2.0, HEAT)
    after = est._mode_stash[HEAT]["a_obs_hist"][0]
    assert after[2] == pytest.approx(before[2] / 2.0) and after[3:] == before[3:] and len(after) == 5
