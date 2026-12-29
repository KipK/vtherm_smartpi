"""Tests for the SmartPI Recorder diagnostic payload."""

from copy import deepcopy

from custom_components.vtherm_smartpi.smartpi.diagnostic_history import (
    DIAGNOSTIC_SCHEMA_VERSION,
    build_diagnostic_attributes,
    build_history_diagnostics,
)


def _live_diagnostics() -> dict:
    return {
        "control": {"phase": "Stable", "kp": 0.4, "ki": 0.002, "ti_min": 200.0},
        "temperature": {"indoor": 20.5, "anticipated": 20.62, "outdoor": 8.0, "integral_error": 75.0},
        "setpoint": {"boost_active": False},
        "power": {
            "applied_percent": 30.0,
            "command_percent": 35.0,
            "pi_percent": 20.0,
            "ff_percent": 15.0,
            "limited_percent": 32.0,
        },
        "model": {"a": 0.05, "b": 0.001, "confidence": "ab_ok"},
        "analysis": {
            "control": {"error_filtered": 0.5},
        },
    }


def test_history_contains_only_equinox_time_series() -> None:
    """Recorder history must contain only the stable chart contract."""
    assert build_history_diagnostics(_live_diagnostics()) == {
        "control": {"kp": 0.4, "ki": 0.002, "phase": "Stable", "anticipation_horizon_s": None},
        "temperature": {
            "indoor": 20.5,
            "anticipated": 20.62,
            "integral_error": 75.0,
            "setpoint": None,
            "outdoor": 8.0,
            "integral_mode": None,
        },
        "power": {
            "applied_percent": 30.0,
            "command_percent": 35.0,
            "pi_percent": 20.0,
            "ff_percent": 15.0,
            "p_percent": None,
            "i_percent": None,
        },
        "model": {
            "a": 0.05,
            "b": 0.001,
            "effective_dead_time_s": None,
            "dead_time_s": None,
            "response_time_constant_s": None,
        },
        "governance": {"regime": None},
        "learning": {"stage": None, "block_reason": None, "last_reason": None},
        "calibration": {"state": None},
        "water": {"water_temperature": None, "heat_output_factor": None, "heat_time_share": None},
        "feedforward": {"source": None},
        "room_model": {
            "a": None,
            "b_eq": None,
            "forecast_error_1h_c": None,
            "forecast_error_12h_c": None,
        },
    }


def test_history_carries_the_feedforward_and_room_model_series() -> None:
    """The room model and its feed-forward are charted."""
    live = _live_diagnostics()
    live["feedforward"] = {"source": "learned model", "deadband_power_source": "x"}
    live["room_model"] = {
        "status": "identified",
        "a": 0.031,
        "b_eq": 0.0012,
        "forecast_error_c": {"1h": 0.02, "2h": 0.03, "6h": 0.05, "12h": 0.08},
        "forecast_c": {"1h": 20.1},
    }
    history = build_history_diagnostics(live)

    assert history["feedforward"] == {"source": "learned model"}
    assert history["room_model"] == {
        "a": 0.031,
        "b_eq": 0.0012,
        "forecast_error_1h_c": 0.02,
        "forecast_error_12h_c": 0.08,
    }
    assert "deadtime" not in history


def test_history_series_are_null_before_any_forecast_check() -> None:
    live = _live_diagnostics()
    live["room_model"] = {"a": None, "b_eq": None, "forecast_error_c": {"1h": None, "12h": None}}
    history = build_history_diagnostics(live)
    assert history["room_model"]["forecast_error_1h_c"] is None


def test_attribute_envelope_keeps_live_and_history_separate() -> None:
    """The v2 envelope must expose live data without copying it into history."""
    live = _live_diagnostics()

    attributes = build_diagnostic_attributes(live)

    assert attributes["schema_version"] == DIAGNOSTIC_SCHEMA_VERSION
    assert attributes["live"] is live
    assert attributes["history"] == build_history_diagnostics(live)
    assert "analysis" not in attributes["history"]


def test_history_does_not_depend_on_the_analysis_subtree() -> None:
    live = _live_diagnostics()
    before = deepcopy(live)
    full = build_history_diagnostics(live)
    assert live == before
    del live["analysis"]
    assert build_history_diagnostics(live) == full


def test_history_carries_the_effective_dead_time_of_the_response_model() -> None:
    live = _live_diagnostics()
    live["model"].update(dead_time_s=300, response_time_constant_s=1201)
    assert build_history_diagnostics(live)["model"]["effective_dead_time_s"] == 900


def test_history_carries_the_first_diagnosis_series() -> None:
    """The setpoint, the PI terms, the states and the response model are recorded without the live block."""
    live = _live_diagnostics()
    live["temperature"].update(setpoint=21.0, integral_mode="I:HOLD")
    live["power"].update(p_percent=8.3, i_percent=11.7)
    live["model"].update(dead_time_s=300, response_time_constant_s=1201)
    live["analysis"]["control"]["anticipation_horizon_s"] = 900.0
    live["governance"] = {"regime": "EXCELLENT", "thermal_update_decision": "x"}
    live["learning"] = {"stage": "monitoring", "block_reason": "none", "last_reason": "learn_ok", "enabled": True}
    live["calibration"] = {"state": "idle", "pulses": []}
    live["water"] = {"mode": "on", "water_temperature": 41.5, "heat_output_factor": 0.8, "heat_time_share": 0.4}

    history = build_history_diagnostics(live)

    assert history["control"] == {"kp": 0.4, "ki": 0.002, "phase": "Stable", "anticipation_horizon_s": 900.0}
    assert history["temperature"]["setpoint"] == 21.0
    assert history["temperature"]["outdoor"] == 8.0
    assert history["temperature"]["integral_mode"] == "I:HOLD"
    assert (history["power"]["p_percent"], history["power"]["i_percent"]) == (8.3, 11.7)
    assert history["model"]["dead_time_s"] == 300
    assert history["model"]["response_time_constant_s"] == 1201
    assert history["governance"] == {"regime": "EXCELLENT"}
    assert history["learning"] == {"stage": "monitoring", "block_reason": "none", "last_reason": "learn_ok"}
    assert history["calibration"] == {"state": "idle"}
    assert history["water"] == {"water_temperature": 41.5, "heat_output_factor": 0.8, "heat_time_share": 0.4}


def test_history_new_series_are_null_when_their_block_is_missing() -> None:
    live = _live_diagnostics()
    for key in ("analysis", "learning", "governance", "calibration", "water"):
        live.pop(key, None)
    history = build_history_diagnostics(live)
    assert history["control"]["anticipation_horizon_s"] is None
    assert history["governance"] == {"regime": None}
    assert history["learning"] == {"stage": None, "block_reason": None, "last_reason": None}
    assert history["calibration"] == {"state": None}
    assert history["water"] == {"water_temperature": None, "heat_output_factor": None, "heat_time_share": None}
