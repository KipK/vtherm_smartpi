"""Plain summary of the published diagnostics (``live.summary``)."""
from __future__ import annotations

import copy

import pytest

from custom_components.vtherm_smartpi.smartpi.diagnostic_summary import build_summary


def _tree(**overrides) -> dict:
    """A published tree of a thermostat in the learning stage, regulating toward its setpoint."""
    tree = {
        "control": {
            "phase": "Stable",
            "mode": "smartpi",
            "saturation_state": "NO_SAT",
            "in_deadband": False,
            "in_near_band": False,
        },
        "temperature": {"integral_mode": "I:RUN", "outdoor": 5.0},
        "calibration": {"state": "idle"},
        "learning": {
            "stage": "learning",
            "block_reason": None,
            "bootstrap_progress_percent": None,
            "emea_samples_a": 5,
            "emea_samples_b": 5,
            "bootstrap_target_a": 5,
            "bootstrap_target_b": 5,
            "history_target": 31,
            "accepted_updates_a": 10,
            "accepted_updates_b": 21,
            "start": {"pulse": "none", "values_kept": False},
        },
        "analysis": {
            "learning": {
                "window_outcomes_24h": {"a": [["learned a", 2]], "b": [["learned b", 1]]},
                "response_model": {"events": 3, "last_reason": None},
            }
        },
    }
    for path, value in overrides.items():
        node = tree
        keys = path.split("__")
        for key in keys[:-1]:
            node = node[key]
        node[keys[-1]] = value
    return tree


def test_learning_step_progress_counts_both_parameters_against_the_target():
    summary = build_summary(_tree())
    assert summary["step"] == "learning"
    assert summary["step_progress_percent"] == int(100 * (10 + 21) / 62)
    assert summary["activity"] == "approaching setpoint"
    assert summary["waiting_for"] is None


@pytest.mark.parametrize(
    ("stage", "step"),
    [("bootstrap", "discovery"), ("measurement pulses", "discovery"), ("learning", "learning"),
     ("monitoring", "ready"), ("degraded", "to confirm")],
)
def test_step_follows_the_published_stage(stage, step):
    assert build_summary(_tree(learning__stage=stage))["step"] == step


def test_discovery_progress_is_the_bootstrap_progress_and_none_for_pulses():
    assert build_summary(_tree(learning__stage="bootstrap", learning__bootstrap_progress_percent=40))[
        "step_progress_percent"] == 40
    assert build_summary(_tree(learning__stage="measurement pulses"))["step_progress_percent"] is None
    assert build_summary(_tree(learning__stage="monitoring"))["step_progress_percent"] is None


@pytest.mark.parametrize(
    ("overrides", "activity"),
    [
        ({"temperature__integral_mode": "I:FREEZE(hvac_off)"}, "off"),
        ({"temperature__integral_mode": "I:FREEZE(missing_sensor)"}, "waiting for the room temperature"),
        ({"calibration__state": "full power"}, "calibration pulse"),
        ({"calibration__state": "waiting"}, "approaching setpoint"),
        ({"learning__start": {"pulse": "rest"}}, "measurement pulse"),
        ({"control__phase": "Hysteresis"}, "discovery cycle"),
        ({"control__mode": "heating cut above the setpoint"}, "power cut"),
        ({"control__saturation_state": "SAT_HI"}, "full power"),
        ({"control__in_near_band": True}, "at setpoint"),
        ({"control__in_deadband": True}, "at setpoint"),
    ],
)
def test_activity(overrides, activity):
    assert build_summary(_tree(**overrides))["activity"] == activity


def test_explicit_block_comes_first():
    summary = build_summary(_tree(learning__block_reason="heating unavailable", temperature__outdoor=None))
    assert summary["waiting_for"] == "heating unavailable"


def test_missing_outdoor_temperature_is_named():
    assert build_summary(_tree(temperature__outdoor=None))["waiting_for"] == "outdoor temperature"


@pytest.mark.parametrize("integral_mode", ["I:FREEZE(hvac_off)", "I:FREEZE(missing_sensor)"])
def test_an_idle_thermostat_does_not_report_its_empty_temperatures(integral_mode):
    """Off or without room temperature, nothing is computed: the empty outdoor reading is no cause."""
    tree = _tree(temperature__integral_mode=integral_mode, temperature__outdoor=None)
    assert build_summary(tree)["waiting_for"] is None


def test_an_off_thermostat_still_reports_an_explicit_block():
    tree = _tree(temperature__integral_mode="I:FREEZE(hvac_off)", temperature__outdoor=None,
                 learning__block_reason="disturbance")
    assert build_summary(tree)["waiting_for"] == "disturbance"


def test_discovery_without_response_model_names_its_last_reason():
    tree = _tree(learning__stage="measurement pulses")
    tree["analysis"]["learning"]["response_model"] = {"events": 0, "last_reason": "fit too far from the room temperature"}
    assert build_summary(tree)["waiting_for"] == "clearer heating response"
    tree["analysis"]["learning"]["response_model"]["last_reason"] = "too few temperature changes"
    assert build_summary(tree)["waiting_for"] == "larger temperature changes"
    tree["analysis"]["learning"]["response_model"]["last_reason"] = None
    assert build_summary(tree)["waiting_for"] is None


def test_stalled_parameter_gives_its_dominant_reason():
    tree = _tree()
    tree["analysis"]["learning"]["window_outcomes_24h"] = {
        "a": [["learned a", 3]],
        "b": [["skip: b heat mode - outdoor too close to target", 4], ["skip: governance", 2],
              ["skip: b heat mode - insufficient heat-loss gradient", 1]],
    }
    assert build_summary(tree)["waiting_for"] == "larger indoor-outdoor difference"


@pytest.mark.parametrize("reason, family", [
    ("skip: waiting for water sample", "waiting for water sample"),
    ("skip: water too cold", "hotter water"),
])
def test_the_water_skips_of_a_have_their_own_family(reason, family):
    tree = _tree()
    tree["analysis"]["learning"]["window_outcomes_24h"] = {"a": [[reason, 4]], "b": [["learned b", 1]]}
    assert build_summary(tree)["waiting_for"] == family


def test_a_parameter_that_progresses_or_is_complete_waits_for_nothing():
    tree = _tree(learning__accepted_updates_b=31)
    tree["analysis"]["learning"]["window_outcomes_24h"] = {
        "a": [["skip: setpoint transient", 5], ["learned a", 1]],
        "b": [["skip: governance", 9]],
    }
    assert build_summary(tree)["waiting_for"] is None


def test_the_largest_stalled_count_wins_across_parameters():
    tree = _tree()
    tree["analysis"]["learning"]["window_outcomes_24h"] = {
        "a": [["skip: power instability", 2]],
        "b": [["skip: setpoint transient", 5]],
    }
    assert build_summary(tree)["waiting_for"] == "steady setpoint"


def test_ready_step_reports_only_explicit_blocks():
    tree = _tree(learning__stage="monitoring", learning__accepted_updates_a=40, learning__accepted_updates_b=40)
    tree["analysis"]["learning"]["window_outcomes_24h"] = {"a": [["skip: governance", 9]], "b": []}
    assert build_summary(tree)["waiting_for"] is None


def test_missing_blocks_do_not_raise():
    summary = build_summary({})
    assert summary["step"] is None
    assert summary["step_progress_percent"] is None


def test_summary_reads_the_tree_without_changing_it():
    tree = _tree()
    before = copy.deepcopy(tree)
    build_summary(tree)
    assert tree == before
