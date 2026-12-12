"""Tests of the read-only SmartPI tools of Home Assistant's LLM API."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import probatio
import pytest
from homeassistant.auth import models as auth_models
from homeassistant.core import Context
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util
from homeassistant.helpers import llm
from homeassistant.util import dt as dt_util
from pytest_homeassistant.common import MockConfigEntry, MockUser

from custom_components.vtherm_smartpi import llm as smartpi_llm
from custom_components.vtherm_smartpi.algo import SmartPI
from custom_components.vtherm_smartpi.const import CONF_SMART_PI_DEBUG, DOMAIN
from custom_components.vtherm_smartpi.llm import explain, findings, history, recorder, targets
from custom_components.vtherm_smartpi.llm.explain import explain_command
from custom_components.vtherm_smartpi.llm.recorder import Record
from custom_components.vtherm_smartpi.llm.status import build_status
from custom_components.vtherm_smartpi.smartpi.diagnostic_history import build_history_diagnostics

T0 = datetime(2026, 11, 20, 8, 0, tzinfo=timezone.utc)
CLIMATE = "climate.room_a"
OTHER = "climate.room_b"
DIAGNOSTICS = "sensor.room_a_smartpi_diagnostics"


def live_tree(**overrides) -> dict:
    """Return a live tree with the values the tools read."""
    live = {
        "control": {"phase": "Stable", "mode": "smartpi", "kp": 0.5, "ki": 0.004, "saturation_state": "NO_SAT",
                    "last_restart": None},
        "temperature": {"indoor": 19.8, "setpoint": 20.0, "error": 0.2, "anticipated": 19.85, "outdoor": 5.0,
                        "integral_mode": "I:RUN"},
        "power": {"command_percent": 40.0, "applied_percent": 40.0, "ff_percent": 25.0, "p_percent": 10.0,
                  "i_percent": 5.0, "valve_linearization_enabled": False},
        "model": {"a": 0.05, "b": 0.001, "dead_time_s": 120, "response_time_constant_s": 300,
                  "response_confidence": "measured", "response_source": "calibration", "tau_reliable": True},
        "analysis": {"control": {"anticipation_c": 0.05, "anticipation_horizon_s": 420,
                                 "anticipation_horizon_source": "response model"},
                     "governance": {"kp_source": "imc_simc"}},
        "learning": {"enabled": True, "stage": "monitoring", "block_reason": None, "last_reason": "ok",
                     "bootstrap_status": None, "start": {"mode": "bootstrap"}},
        "calibration": {"state": "idle", "result": None, "heating_rate_decision": None, "last_request": None,
                        "interruptions": []},
        "feedforward": {"deadband_p_mode": "off"},
        "water": {"mode": "off", "heat_output_factor": 1, "water_too_cold": False, "water_temperature": None},
        "room_model": {"status": "identified", "sensor_resolution_c": 0.01},
        "valve": None,
    }
    for path, value in overrides.items():
        node = live
        *parents, leaf = path.split(".")
        for key in parents:
            node = node.setdefault(key, {})
        node[leaf] = value
    return live


def add_thermostat(hass, uid="uid-a", climate=CLIMATE, diagnostics=DIAGNOSTICS, *, debug=False, live=None):
    """Register a SmartPI thermostat: its climate entity, diagnostic sensor and states."""
    entry = MockConfigEntry(domain=DOMAIN, data={}, options={CONF_SMART_PI_DEBUG: debug})
    entry.add_to_hass(hass)
    registry = er.async_get(hass)
    registry.async_get_or_create("climate", "versatile_thermostat", uid, suggested_object_id=climate.split(".")[1])
    registry.async_get_or_create(
        "sensor", DOMAIN, f"smartpi_diag_{uid}", config_entry=entry, suggested_object_id=diagnostics.split(".")[1]
    )
    hass.states.async_set(climate, "heat", {"friendly_name": f"Thermostat {uid}"})
    hass.states.async_set(
        diagnostics, "stable", {"schema_version": 2, "live": live if live is not None else live_tree()}
    )
    return entry


@pytest.fixture
def exposed(monkeypatch):
    """The entity ids exposed to the assistant (all by default)."""
    state = SimpleNamespace(hidden=set())
    monkeypatch.setattr(targets, "async_should_expose", lambda hass, assistant, entity_id: entity_id not in state.hidden)
    return state


def context(user_id=None, language="en") -> llm.LLMContext:
    return llm.LLMContext(
        platform="test", context=Context(user_id=user_id), language=language, assistant="conversation", device_id=None
    )


@pytest.fixture
async def admin_context(hass, hass_admin_user):
    return context(hass_admin_user.id)


def tool_call(name: str, **args) -> llm.ToolInput:
    return llm.ToolInput(tool_name=name, tool_args=args)


def tools_of(hass, llm_context):
    result = smartpi_llm.async_get_tools(hass, llm_context, llm.LLM_API_ASSIST)
    return {tool.name.removeprefix("vtherm_smartpi__"): tool for tool in result.tools}


# ---------------------------------------------------------------- registration, exposure, access


async def test_tools_are_offered_only_for_assist_and_exposed_thermostats(hass, exposed, admin_context) -> None:
    assert smartpi_llm.async_get_tools(hass, admin_context, llm.LLM_API_ASSIST) is None
    add_thermostat(hass)
    assert smartpi_llm.async_get_tools(hass, admin_context, "other") is None

    result = smartpi_llm.async_get_tools(hass, admin_context, llm.LLM_API_ASSIST)
    assert [tool.name for tool in result.tools] == [
        "vtherm_smartpi__list_thermostats",
        "vtherm_smartpi__get_status",
        "vtherm_smartpi__get_history",
        "vtherm_smartpi__explain_command",
        "vtherm_smartpi__diagnose",
        "vtherm_smartpi__get_guide",
    ]
    for tool in result.tools:
        assert tool.annotations.read_only and not tool.annotations.destructive
        assert tool.integration == DOMAIN
        # The schema must be convertible for the MCP server.
        probatio.to_openapi(tool.parameters, openapi_version="3.1.0")
    assert "read-only" in result.prompt
    # One English prompt whatever the language of the request: the assistant answers in the user's language.
    french = smartpi_llm.async_get_tools(hass, context(language="fr"), llm.LLM_API_ASSIST)
    assert french.prompt == result.prompt

    exposed.hidden.add(CLIMATE)
    assert smartpi_llm.async_get_tools(hass, admin_context, llm.LLM_API_ASSIST) is None


async def test_list_returns_only_exposed_smartpi_thermostats(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    add_thermostat(hass, "uid-b", OTHER, "sensor.room_b_smartpi_diagnostics", live=live_tree(**{"control.phase": "Hysteresis",
                                                                                            "learning.stage": "bootstrap"}))
    # A diagnostic sensor whose climate entity does not exist is not a thermostat.
    entry = MockConfigEntry(domain=DOMAIN, data={})
    entry.add_to_hass(hass)
    er.async_get(hass).async_get_or_create("sensor", DOMAIN, "smartpi_diag_ghost", config_entry=entry)
    exposed.hidden.add(OTHER)

    tools = tools_of(hass, admin_context)
    result = await tools["list_thermostats"].async_call(hass, tool_call("x"), admin_context)
    assert result.data == {
        "count": 1,
        "thermostats": [
            {
                "entity_id": CLIMATE,
                "name": "Thermostat uid-a",
                "diagnostics_entity_id": DIAGNOSTICS,
                "hvac_mode": "heat",
                "phase": "Stable",
                "learning_stage": "monitoring",
            }
        ],
    }


async def test_unknown_unexposed_and_invalid_arguments(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    add_thermostat(hass, "uid-b", OTHER, "sensor.room_b_smartpi_diagnostics")
    tools = tools_of(hass, admin_context)
    for name, extra in (
        ("get_status", {}),
        ("diagnose", {}),
        ("get_history", {"start": "2026-11-20T00:00:00+00:00", "end": "2026-11-20T01:00:00+00:00"}),
        ("explain_command", {"start": "2026-11-20T00:00:00+00:00", "end": "2026-11-20T01:00:00+00:00"}),
    ):
        tool = tools[name]
        outside = await tool.async_call(hass, tool_call(name, entity_id="climate.unknown", **extra), admin_context)
        assert outside.error and outside.data["error"] == "invalid_parameters"
        missing = await tool.async_call(hass, tool_call(name, **extra), admin_context)
        assert missing.error and missing.data["error"] == "invalid_parameters"
        # Exposure withdrawn after the tools were listed.
        exposed.hidden.add(OTHER)
        withdrawn = await tool.async_call(hass, tool_call(name, entity_id=OTHER, **extra), admin_context)
        assert withdrawn.error and withdrawn.data["error"] == "entity_not_exposed"
        exposed.hidden.clear()


async def test_history_and_explain_need_read_permission(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    tools = tools_of(hass, admin_context)
    period = {"entity_id": CLIMATE, "start": "2026-11-20T00:00:00+00:00", "end": "2026-11-20T01:00:00+00:00"}
    restricted = MockUser(
        groups=[auth_models.Group(id="g", name="g", policy={"entities": {"entity_ids": {OTHER: {"read": True}}}})]
    ).add_to_hass(hass)
    for name in ("get_history", "explain_command"):
        for ctx in (context(), context(restricted.id)):
            result = await tools[name].async_call(hass, tool_call(name, **period), ctx)
            assert result.error and result.data["error"] == "read_permission_denied"
        result = await tools[name].async_call(hass, tool_call(name, **period), admin_context)
        assert not result.error
    allowed = MockUser(
        groups=[auth_models.Group(id="h", name="h", policy={"entities": {"entity_ids": {CLIMATE: {"read": True}}}})]
    ).add_to_hass(hass)
    result = await tools["get_history"].async_call(hass, tool_call("get_history", **period), context(allowed.id))
    assert not result.error


# ---------------------------------------------------------------- status


async def test_status_is_a_compact_plain_summary(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    tools = tools_of(hass, admin_context)
    result = await tools["get_status"].async_call(hass, tool_call("get_status", entity_id=CLIMATE), admin_context)
    data = result.data
    assert not result.error
    assert data["hvac_mode"] == "heat"
    assert data["control"] == {"phase": "Stable", "mode": "smartpi", "kp": 0.5, "ki": 0.004, "saturation_state": "NO_SAT"}
    assert data["temperature"]["setpoint"] == 20.0 and data["temperature"]["anticipated"] == 19.85
    assert data["power"]["p_percent"] == 10.0
    assert data["model"]["dead_time_s"] == 120
    assert data["model"]["response_time_constant_s"] == 300
    assert data["model"]["emitter_lag_s"] == 420
    assert data["analysis.control"]["anticipation_horizon_source"] == "response model"
    assert data["learning"]["start_mode"] == "bootstrap"
    assert data["valve"] is None
    assert data["water"]["mode"] == "off"
    assert data["room_model"] == {"status": "identified"}
    # Never the raw dump: only the selected groups.
    assert "analysis" not in data and "live" not in data
    assert len(json.dumps(data)) < 3000


def test_status_without_the_room_model_block() -> None:
    """The room model is an experimental option: with it off the status has no room model group."""
    live = live_tree()
    del live["room_model"]
    assert build_status(live)["room_model"] is None
    assert "coarse_sensor" not in codes(live)


def test_status_without_response_model_and_with_a_valve() -> None:
    status = build_status(live_tree(**{
        "model.dead_time_s": None,
        "model.response_time_constant_s": None,
        "valve": {"issues": ["dpercent_filter"], "opening_remap_active": False, "quantization_step_linear_percent": 1.0},
        "power.valve_linearization_enabled": True,
    }))
    assert status["model"]["emitter_lag_s"] is None
    assert status["valve"] == {
        "issues": ["dpercent_filter"],
        "opening_remap_active": False,
        "quantization_step_linear_percent": 1.0,
        "linearization_enabled": True,
    }


async def test_status_and_diagnose_without_live_values(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    hass.states.async_set(DIAGNOSTICS, "inactive", {})
    tools = tools_of(hass, admin_context)
    for name in ("get_status", "diagnose"):
        result = await tools[name].async_call(hass, tool_call(name, entity_id=CLIMATE), admin_context)
        assert result.error and result.data["error"] == "diagnostics_unavailable"


# ---------------------------------------------------------------- diagnose


def codes(live, debug=False) -> dict[str, dict]:
    return {finding["code"]: finding for finding in findings.diagnose(live, debug)}


def test_a_healthy_thermostat_has_no_finding() -> None:
    assert findings.diagnose(live_tree(), False) == []


def test_learning_findings() -> None:
    paused = codes(live_tree(**{"learning.block_reason": "disturbance", "learning.enabled": True}))
    assert paused["learning_paused"]["severity"] == "warning"
    assert paused["learning_paused"]["fields"] == {"live.learning.block_reason": "disturbance", "live.learning.enabled": True}
    assert "disturbance entity" in paused["learning_paused"]["message"]

    water = codes(live_tree(**{"learning.block_reason": "water temperature missing", "water.mode": "with sensor"}))
    assert set(water) == {"water_sensor_missing"}

    waiting = codes(live_tree(**{"learning.stage": "bootstrap", "learning.bootstrap_status": "step1 - waiting response model"}))
    assert waiting["bootstrap_waiting_response_model"]["severity"] == "info"
    collecting = codes(live_tree(**{"learning.stage": "bootstrap",
                                    "learning.bootstrap_status": "step2 - collecting emeas: A:1/5 B:0/5"}))
    assert set(collecting) == {"bootstrap_collecting"}
    assert set(codes(live_tree(**{"learning.stage": "measurement pulses"}))) == {"measurement_pulses_running"}
    assert codes(live_tree(**{"learning.stage": "degraded"}))["learning_degraded"]["severity"] == "warning"
    skipping = codes(live_tree(**{"learning.last_reason": "skip: delta too small"}))
    assert set(skipping) == {"learning_skipping_windows"}
    # A paused learning does not also report the reason of its last skipped window.
    assert "learning_skipping_windows" not in codes(
        live_tree(**{"learning.last_reason": "skip: delta too small", "learning.block_reason": "paused"})
    )


def test_calibration_valve_water_and_model_findings() -> None:
    assert "calibration_refused" in codes(live_tree(**{"calibration.last_request": "refused: learning paused"}))
    assert codes(live_tree(**{"calibration.result": "cancelled"}))["calibration_interrupted"]["severity"] == "warning"
    assert "calibration_interrupted" in codes(live_tree(**{"calibration.interruptions": [{"reason": "setpoint change"}]}))
    assert "calibration_time_limit" in codes(live_tree(**{"calibration.result": "time limit"}))
    assert "calibration_not_confirmed" in codes(live_tree(**{"calibration.result": "pulses done"}))

    valve = codes(live_tree(valve={"issues": ["dpercent_filter", "opening_remap"], "vt_dpercent": 5.0,
                                   "vt_period_min": 1.0, "opening_remap_active": True}))
    assert set(valve) == {"valve_dpercent_filter", "valve_opening_remap"}
    assert valve["valve_dpercent_filter"]["fields"]["live.valve.vt_dpercent"] == 5.0

    assert "water_too_cold" in codes(live_tree(**{"water.water_too_cold": True}))
    assert "response_model_provisional" in codes(live_tree(**{"model.response_confidence": "provisional"}))
    assert "dead_time_assumed" in codes(live_tree(**{"model.response_confidence": "dead time assumed"}))
    assert "response_model_missing" in codes(live_tree(**{"model.dead_time_s": None, "model.response_confidence": None}))


def test_regulation_findings_and_the_frozen_deadband_integral() -> None:
    assert "indoor_temperature_missing" in codes(live_tree(**{"temperature.integral_mode": "I:FREEZE(missing_sensor)"}))
    assert "heating_cut_above_setpoint" in codes(live_tree(**{"control.mode": "heating cut above the setpoint"}))
    assert "output_saturated" in codes(live_tree(**{"control.saturation_state": "SAT_HI"}))
    assert "safe_gains" in codes(live_tree(**{"analysis.governance.kp_source": "safe"}))
    assert "restart_not_bridged" in codes(live_tree(**{"control.last_restart": {"bridged": False, "reason": "stop too long"}}))
    assert "coarse_sensor" in codes(live_tree(**{"room_model.sensor_resolution_c": 0.1}))
    # Only an integral speed of 0 % in the deadband is reported; a missing value is not.
    assert "deadband_integral_frozen" in codes(live_tree(**{"analysis.control.deadband_integral_percent": 0}))
    for percent in (25, 100, None):
        assert "deadband_integral_frozen" not in codes(
            live_tree(**{"analysis.control.deadband_integral_percent": percent}))


def test_debug_recording_and_the_order_of_findings() -> None:
    result = findings.diagnose(live_tree(**{"water.water_too_cold": True}), True)
    assert [finding["code"] for finding in result] == ["water_too_cold", "debug_mode_recording"]
    for finding in result:
        assert finding["severity"] in ("info", "warning")
        assert finding["message"].isascii()
        assert set(finding) == {"code", "severity", "message", "fields"}
        assert isinstance(finding["fields"], dict)


async def test_diagnose_tool_reads_the_debug_flag_of_the_entry(hass, exposed, admin_context) -> None:
    add_thermostat(hass, debug=True)
    tools = tools_of(hass, admin_context)
    result = await tools["diagnose"].async_call(hass, tool_call("diagnose", entity_id=CLIMATE), admin_context)
    assert [finding["code"] for finding in result.data["findings"]] == ["debug_mode_recording"]
    assert result.data["count"] == 1


# ---------------------------------------------------------------- history


def history_block(**values) -> dict:
    """Return a ``history`` attribute from dotted ``group__field`` keyword values."""
    block: dict = {}
    for key, value in values.items():
        group, field = key.split("__")
        block.setdefault(group, {})[field] = value
    return block


def state_at(minutes: float, history_attr: dict | None, live=None):
    attributes = {} if history_attr is None else {"schema_version": 2, "history": history_attr}
    if live is not None:
        attributes["live"] = live
    return SimpleNamespace(last_updated=T0 + timedelta(minutes=minutes), attributes=attributes)


@pytest.fixture
def fake_recorder(hass, monkeypatch):
    """Serve fake recorded states through the Recorder reader."""
    hass.config.components.add("recorder")
    served = SimpleNamespace(states=[], error=None, calls=[])

    async def run(function):
        return function()

    monkeypatch.setattr(recorder, "get_instance", lambda hass: SimpleNamespace(async_add_executor_job=run))

    def get_significant_states(hass, start, **kwargs):
        """Serve the states of the exclusive window (start, end_time), plus the carried one when asked."""
        served.calls.append((start, kwargs))
        if served.error:
            raise served.error
        end = kwargs["end_time"]
        found = [state for state in served.states if start < state.last_updated < end]
        if kwargs["include_start_time_state"]:
            before = [state for state in served.states if state.last_updated <= start]
            found = before[-1:] + found
        return {kwargs["entity_ids"][0]: found}

    monkeypatch.setattr(recorder.history, "get_significant_states", get_significant_states)
    monkeypatch.setattr(dt_util, "utcnow", lambda: T0 + timedelta(days=30))
    return served


PERIOD = {"start": T0.isoformat(), "end": (T0 + timedelta(hours=2)).isoformat()}


async def get_history(hass, admin_context, **args):
    tools = tools_of(hass, admin_context)
    return await tools["get_history"].async_call(
        hass, tool_call("get_history", entity_id=CLIMATE, **{**PERIOD, **args}), admin_context
    )


async def test_history_projects_the_regulation_preset_and_drops_repeated_rows(
    hass, exposed, admin_context, fake_recorder
) -> None:
    add_thermostat(hass)
    base = dict(temperature__indoor=19.5, temperature__setpoint=20.0, power__command_percent=40.0)
    fake_recorder.states = [
        state_at(-10, history_block(**base)),
        state_at(1, history_block(**base, temperature__anticipated=19.55)),
        state_at(2, history_block(**base, temperature__anticipated=19.55)),
        state_at(3, history_block(**{**base, "temperature__indoor": 19.6}, temperature__anticipated=19.65)),
        state_at(4, None),
    ]
    result = await get_history(hass, admin_context)
    data = result.data
    assert not result.error
    assert data["columns"] == ["time", "indoor", "anticipated", "setpoint", "command", "applied", "ff", "p", "i",
                               "integral_mode", "regime", "phase"]
    assert data["sources"]["p"] == "history/power/p_percent"
    # The state carried from before the period is dated at the start; the repeated record is dropped.
    assert data["rows"] == [
        [dt_util.as_local(T0).isoformat(), 19.5, None, 20.0, 40.0, None, None, None, None, None, None, None],
        [dt_util.as_local((T0 + timedelta(minutes=1))).isoformat(), 19.5, 19.55, 20.0, 40.0, None, None, None, None, None, None, None],
        [dt_util.as_local((T0 + timedelta(minutes=3))).isoformat(), 19.6, 19.65, 20.0, 40.0, None, None, None, None, None, None, None],
        [dt_util.as_local((T0 + timedelta(minutes=4))).isoformat(), None, None, None, None, None, None, None, None, None, None, None],
    ]
    assert data["next_offset"] is None and data["pagination_complete"] is True
    assert data["total_rows"] == 4 and data["timezone"] == str(dt_util.get_default_time_zone())
    start, kwargs = fake_recorder.calls[0]
    assert kwargs["entity_ids"] == [DIAGNOSTICS] and kwargs["no_attributes"] is False


async def test_history_explicit_fields_paging_and_live_columns(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    fake_recorder.states = [
        state_at(i, history_block(temperature__indoor=19.0 + i / 10), live=live_tree() if i >= 3 else None)
        for i in range(6)
    ]
    fields = ["history.temperature.indoor", "live/control/phase", "history/temperature/indoor"]
    first = (await get_history(hass, admin_context, fields=fields, limit=4)).data
    assert first["columns"] == ["time", "history/temperature/indoor", "live/control/phase"]
    assert [row[1:] for row in first["rows"]] == [[19.0, None], [19.1, None], [19.2, None], [19.3, "Stable"]]
    assert first["next_offset"] == 4 and first["pagination_complete"] is False
    assert first["live_recorded"] is True
    assert any("debug mode" in note and "3 of 6" in note for note in first["notes"])

    second = (await get_history(hass, admin_context, fields=fields, limit=4, offset=4)).data
    assert [row[1:] for row in second["rows"]] == [[19.4, "Stable"], [19.5, "Stable"]]
    assert second["next_offset"] is None and second["total_rows"] == 6

    nothing = (await get_history(hass, admin_context, fields=["live/control/phase"])).data
    assert nothing["live_recorded"] is True
    fake_recorder.states = [state_at(1, history_block(temperature__indoor=19.0))]
    off = (await get_history(hass, admin_context, fields=["live/control/phase"])).data
    assert off["live_recorded"] is False and off["rows"][0][1] is None
    assert any("only for the records made while the debug mode was on" in note for note in off["notes"])


async def test_history_resamples_to_the_last_record_of_each_bucket(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    fake_recorder.states = [
        state_at(minute, history_block(temperature__indoor=20.0 + minute / 100)) for minute in (0, 1, 2, 5, 6, 12)
    ]
    data = (await get_history(hass, admin_context, fields=["history/temperature/indoor"], resample_s=300)).data
    assert data["rows"] == [
        [dt_util.as_local(T0).isoformat(), 20.02],
        [dt_util.as_local((T0 + timedelta(minutes=5))).isoformat(), 20.06],
        [dt_util.as_local((T0 + timedelta(minutes=10))).isoformat(), 20.12],
    ]
    assert data["resample_s"] == 300


async def test_history_presets_and_errors(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    fake_recorder.states = [state_at(1, history_block(water__heat_output_factor=0.5, power__command_percent=30.0))]
    water = (await get_history(hass, admin_context, preset="water")).data
    assert water["columns"] == ["time", "water_temperature", "heat_output_factor", "command"]
    assert water["rows"][0][1:] == [None, 0.5, 30.0]
    learning = (await get_history(hass, admin_context, preset="learning")).data
    assert learning["columns"][1:] == ["a", "b", "dead_time_s", "response_time_constant_s", "stage", "block_reason",
                                       "last_reason", "calibration_state"]

    unknown = await get_history(hass, admin_context, fields=["history/temperature/unknown"])
    assert unknown.error and unknown.data["error"] == "unknown_field"
    assert "history/temperature/indoor" in unknown.data["allowed_history_paths"]
    for fields in (["other/temperature/indoor"], ["live/Control"], ["live"], ["live/" + "/".join("a" * 7)]):
        assert (await get_history(hass, admin_context, fields=fields)).data["error"] == "unknown_field"
    both = await get_history(hass, admin_context, preset="water", fields=["history/temperature/indoor"])
    assert both.data["error"] == "preset_and_fields"
    many = await get_history(hass, admin_context, fields=[f"live/field_{n}" for n in range(21)])
    assert many.data["error"] == "too_many_fields"
    assert (await get_history(hass, admin_context, preset="nope")).data["error"] == "invalid_parameters"
    assert (await get_history(hass, admin_context, limit=501)).data["error"] == "invalid_parameters"

    assert (await get_history(hass, admin_context, start="2026-11-20T00:00:00")).data["error"] == "timezone_required"
    assert (await get_history(hass, admin_context, end=PERIOD["start"])).data["error"] == "invalid_period"
    long = await get_history(hass, admin_context, end=(T0 + timedelta(days=14, seconds=1)).isoformat())
    assert long.data["error"] == "period_too_long_max_14_days"
    assert not (await get_history(hass, admin_context, end=(T0 + timedelta(days=14)).isoformat())).error
    future = await get_history(hass, admin_context, start=(T0 + timedelta(days=31)).isoformat(),
                               end=(T0 + timedelta(days=32)).isoformat())
    assert future.data["error"] == "future_period"


async def test_history_end_in_the_future_is_moved_to_now(hass, exposed, admin_context, fake_recorder, monkeypatch) -> None:
    add_thermostat(hass)
    monkeypatch.setattr(dt_util, "utcnow", lambda: T0 + timedelta(hours=1))
    fake_recorder.states = []
    data = (await get_history(hass, admin_context)).data
    assert data["end"] == dt_util.as_local((T0 + timedelta(hours=1))).isoformat()
    assert any("moved to the current time" in note for note in data["notes"])
    assert any("No record in this period" in note for note in data["notes"])


async def test_history_recorder_failures(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    fake_recorder.error = RuntimeError("database locked")
    failed = await get_history(hass, admin_context)
    assert failed.error and failed.data == {"error": "recorder_query_failed"}
    hass.config.components.remove("recorder")
    unavailable = await get_history(hass, admin_context)
    assert unavailable.data == {"error": "recorder_unavailable"}


async def test_history_reads_the_period_in_chunks_without_loss_or_duplicate(
    hass, exposed, admin_context, fake_recorder
) -> None:
    add_thermostat(hass)
    # Records on the start, just around and exactly on the 6 h chunk boundaries, and on the last chunk.
    minutes = [-30, 0, 359.9999, 360, 360.0001, 720, 1079, 1100]
    fake_recorder.states = [state_at(m, history_block(temperature__indoor=20.0 + n)) for n, m in enumerate(minutes)]
    end = T0 + timedelta(hours=19)
    data = (await get_history(hass, admin_context, fields=["history/temperature/indoor"], end=end.isoformat())).data
    # The carried state, then every record once, in order, whatever the chunk boundary.
    assert [row[1] for row in data["rows"]] == [20.0 + n for n in range(len(minutes))]
    # Four chunks of at most 6 h, contiguous; only the first asks for the state carried from before the period.
    calls = fake_recorder.calls
    assert [kwargs["include_start_time_state"] for _, kwargs in calls] == [True, False, False, False]
    assert [start for start, _ in calls] == [
        T0 - timedelta(microseconds=1),
        T0 + timedelta(hours=6) - timedelta(microseconds=1),
        T0 + timedelta(hours=12) - timedelta(microseconds=1),
        T0 + timedelta(hours=18) - timedelta(microseconds=1),
    ]
    assert [kwargs["end_time"] for _, kwargs in calls] == [T0 + timedelta(hours=h) for h in (6, 12, 18, 19)]
    assert all(kwargs["significant_changes_only"] is False for _, kwargs in calls)


def test_the_live_block_is_kept_only_when_asked(fake_recorder, hass) -> None:
    fake_recorder.states = [state_at(1, history_block(temperature__indoor=19.0), live=live_tree())]
    end = T0 + timedelta(hours=1)
    dropped = recorder._read_records(hass, DIAGNOSTICS, T0, end, keep_live=False)
    kept = recorder._read_records(hass, DIAGNOSTICS, T0, end, keep_live=True)
    assert dropped[0].live == {} and dropped[0].history == {"temperature": {"indoor": 19.0}}
    assert kept[0].live["control"]["phase"] == "Stable"


async def test_history_reads_live_only_for_live_fields_and_explain_never(
    hass, exposed, admin_context, fake_recorder, monkeypatch
) -> None:
    add_thermostat(hass)
    fake_recorder.states = [state_at(1, history_block(temperature__indoor=19.0), live=live_tree())]
    flags = []
    real = recorder._read_records
    monkeypatch.setattr(recorder, "_read_records", lambda *args: flags.append(args[-1]) or real(*args))
    await get_history(hass, admin_context)
    await get_history(hass, admin_context, fields=["history/temperature/indoor"])
    await get_history(hass, admin_context, fields=["live/control/phase"])
    tools = tools_of(hass, admin_context)
    await tools["explain_command"].async_call(
        hass, tool_call("explain_command", entity_id=CLIMATE, **PERIOD), admin_context
    )
    assert flags == [False, False, True, False]
    assert (await get_history(hass, admin_context)).data["live_recorded"] is None


def test_history_paths_are_the_published_ones() -> None:
    algo = SmartPI(hass=MagicMock(), cycle_min=2.0, minimal_activation_delay=0, minimal_deactivation_delay=0,
                   name="paths", room_model=True)
    published = build_history_diagnostics(algo.get_published_diagnostics())

    def paths(tree, prefix="history/"):
        for key, value in tree.items():
            if isinstance(value, dict):
                yield from paths(value, f"{prefix}{key}/")
            else:
                yield f"{prefix}{key}"

    assert set(history.HISTORY_PATHS) == set(paths(published))
    for preset in history.PRESETS.values():
        assert {path for _, path in preset} <= set(history.HISTORY_PATHS)


# ---------------------------------------------------------------- explain_command


def frame(minute, *, sp=20.0, ind=19.9, c=0.0, kp=1.0, i=10.0, ff=10.0, sign=1, phase="Stable", mode="I:RUN",
          regime="near_band", water=1.0, p=None, outdoor=5.0):
    """Return a record whose terms follow the control law (heating: sign +1, cooling: -1)."""
    anticipated = round(ind + c, 2)
    p = round(100.0 * kp * sign * (sp - anticipated), 1) if p is None else p
    command = max(0.0, min(100.0, ff + p + i))
    return Record(
        T0 + timedelta(minutes=minute),
        history_block(
            control__kp=kp, control__phase=phase, temperature__setpoint=sp, temperature__indoor=ind,
            temperature__anticipated=anticipated, temperature__integral_mode=mode, temperature__outdoor=outdoor,
            governance__regime=regime, power__ff_percent=ff, power__p_percent=p, power__i_percent=i,
            power__command_percent=round(command, 1), water__heat_output_factor=water,
        ),
        {},
    )


def causes(records, min_change=3.0, hvac_mode="heat"):
    result = explain_command(records, min_change, hvac_mode)
    return [event["main_cause"] for event in result["events"]], result


def test_a_sensor_step_through_p() -> None:
    names, result = causes([frame(0, ind=19.9), frame(1, ind=19.8)])
    assert names == ["sensor_step"]
    event = result["events"][0]
    assert event["change"] == 10.0
    assert event["points"]["proportional"] == 10.0
    assert event["points"]["p_indoor"] == 10.0
    assert event["points"]["p_anticipation"] == 0.0 and event["points"]["feedforward"] == 0.0
    assert event["delta_indoor_c"] == pytest.approx(-0.1)
    assert event["phase"] == ["Stable", "Stable"] and event["gap_s"] == 60
    assert result["summary"] == {"sensor_step": 1}


def test_a_larger_temperature_move_through_p() -> None:
    names, result = causes([frame(0, ind=19.9), frame(1, ind=19.5)])
    assert names == ["temperature_move"]
    assert result["events"][0]["points"]["p_indoor"] == 40.0


def test_an_anticipation_change() -> None:
    names, result = causes([frame(0, c=0.0), frame(1, c=0.1)])
    assert names == ["anticipation"]
    event = result["events"][0]
    assert event["change"] == -10.0
    assert event["points"]["p_anticipation"] == -10.0
    assert event["points"]["p_indoor"] == 0.0
    assert event["delta_anticipation_c"] == pytest.approx(0.1)


def test_a_setpoint_change_with_its_feed_forward() -> None:
    names, result = causes([frame(0, sp=20.0, ff=10.0), frame(1, sp=20.2, ff=11.0)])
    assert names == ["setpoint_change"]
    assert result["events"][0]["points"]["p_setpoint"] == 20.0
    assert result["events"][0]["points"]["feedforward"] == 1.0
    # Feed-forward that dominates after a setpoint change is also a setpoint change.
    names, _ = causes([frame(0, sp=20.0, ff=10.0, kp=0.1), frame(1, sp=20.1, ff=30.0, kp=0.1)])
    assert names == ["setpoint_change"]


def test_feedforward_integral_and_gain_changes() -> None:
    assert causes([frame(0, ff=10.0), frame(1, ff=16.0, outdoor=0.0)])[0] == ["feedforward"]
    assert causes([frame(0, i=10.0), frame(1, i=16.0)])[0] == ["integral"]
    names, result = causes([frame(0, kp=1.0, ind=19.8), frame(1, kp=1.5, ind=19.8)])
    assert names == ["gain_change"]
    assert result["events"][0]["points"]["p_gain"] == 10.0
    assert result["events"][0]["kp"] == [1.0, 1.5]


def test_changes_below_the_threshold_give_no_event() -> None:
    names, result = causes([frame(0, ind=19.9), frame(1, ind=19.88)])
    assert names == [] and result["events_total"] == 0 and result["summary"] == {}
    assert causes([frame(0, ind=19.9), frame(1, ind=19.8)], min_change=11.0)[0] == []


def test_regulation_stopped_restarted_and_phase_driven_changes() -> None:
    stopped = [frame(0), frame(1, phase="Hysteresis", p=0.0, i=0.0, ff=0.0), frame(2, phase="Hysteresis", p=0.0, i=0.0, ff=0.0)]
    stopped[1].history["power"]["command_percent"] = 100.0
    stopped[2].history["power"]["command_percent"] = 0.0
    names, _ = causes(stopped)
    assert names == ["regulation_stopped", "bootstrap_switching"]

    restarted = [frame(0, phase="Hysteresis", p=0.0, i=0.0, ff=0.0), frame(1)]
    restarted[0].history["power"]["command_percent"] = 0.0
    restarted[1].history["power"]["command_percent"] = 40.0
    assert causes(restarted)[0] == ["regulation_restarted"]
    # The first record after a restart, before the first calculation, does not regulate yet.
    initial = [frame(0, mode="init", p=0.0, i=0.0, ff=0.0), frame(1)]
    initial[0].history["power"]["command_percent"] = 0.0
    initial[1].history["power"]["command_percent"] = 40.0
    assert causes(initial)[0] == ["regulation_restarted"]

    calibration = [frame(0, phase="Calibration"), frame(1, phase="Calibration", ff=50.0)]
    calibration[1].history["power"]["command_percent"] = 100.0
    assert causes(calibration)[0] == ["calibration_pulse"]

    guard = [frame(0), frame(1, mode="I:OVERRIDE(guard_cut)")]
    guard[1].history["power"]["command_percent"] = 0.0
    assert causes(guard)[0] == ["regulation_stopped"]
    off = [frame(0), frame(1, mode="I:FREEZE(hvac_off)")]
    off[1].history["power"]["command_percent"] = 0.0
    assert causes(off)[0] == ["regulation_stopped"]


def test_output_limit_water_factor_deadband_and_other() -> None:
    # Three terms move together by 40 points while the clamp hides most of the change: the clamp is the main cause.
    before = frame(0, ff=-40.0, p=-40.0, i=-40.0)
    after = frame(1, ff=0.0, p=0.0, i=0.0)
    after.history["power"]["command_percent"] = 0.0
    before.history["power"]["command_percent"] = 0.0
    assert causes([before, after])[0] == []
    after = frame(1, ff=30.0, p=30.0, i=30.0)
    names, result = causes([before, after])
    assert names == ["output_limit"]
    assert result["events"][0]["points"]["output"] == -120.0

    # The command moved without any term: the hot-water divisor, else an output forced from outside.
    steady = frame(0, water=1.0)
    divided = frame(1, water=0.5)
    divided.history["power"]["command_percent"] = steady.history["power"]["command_percent"] + 20.0
    assert causes([steady, divided])[0] == ["water_output_factor"]
    forced = frame(1)
    forced.history["power"]["command_percent"] = steady.history["power"]["command_percent"] + 20.0
    assert causes([steady, forced])[0] == ["other"]

    # The proportional term released by the deadband.
    frozen = frame(0, ind=19.95, p=5.0, mode="I:RUN")
    released = frame(1, ind=19.95, p=-5.0, mode="I:FREEZE(deadband)")
    assert causes([frozen, released])[0] == ["deadband"]
    slow = frame(1, ind=19.95, p=-5.0, mode="I:RUN(deadband)")
    assert causes([frozen, slow])[0] == ["deadband"]
    in_band = frame(1, ind=19.95, p=-5.0, mode="I:SKIP(SAT_LO)", regime="dead_band")
    assert causes([frozen, in_band])[0] == ["deadband"]
    plain = frame(1, ind=19.95, p=-5.0, mode="I:RUN")
    assert causes([frozen, plain])[0] == ["other"]


def test_records_without_the_p_and_i_terms_are_not_attributed() -> None:
    old = frame(1, ind=19.8)
    del old.history["power"]["p_percent"]
    names, _ = causes([frame(0), old])
    assert names == ["not_recorded"]


def test_cooling_sign_comes_from_the_records_then_the_mode() -> None:
    series = [frame(0, sign=-1, sp=24.0, ind=24.1), frame(1, sign=-1, sp=24.0, ind=24.2)]
    names, result = causes(series, hvac_mode="heat")
    assert result["error_sign"] == {"error": "temperature - setpoint", "source": "records"}
    assert names == ["sensor_step"]
    assert result["events"][0]["points"]["p_indoor"] == 10.0

    # Nothing informative in the records: the mode of the thermostat decides.
    calm = [frame(0, ind=20.0, sp=20.0), frame(1, ind=20.0, sp=20.0, ff=20.0)]
    assert explain_command(calm, 3.0, "cool")["error_sign"] == {"error": "temperature - setpoint", "source": "hvac mode"}
    assert explain_command(calm, 3.0, None)["error_sign"]["source"] == "default (heat)"


def test_events_are_capped_and_counted() -> None:
    series = [frame(n, i=10.0 + (6.0 if n % 2 else 0.0)) for n in range(2 * explain.MAX_EVENTS + 20)]
    result = explain_command(series, 3.0, "heat")
    assert result["events_total"] == len(series) - 1
    assert result["events_returned"] == explain.MAX_EVENTS == len(result["events"])
    assert result["truncated"] is True
    assert result["summary"] == {"integral": len(series) - 1}


async def test_explain_command_tool(hass, exposed, admin_context, fake_recorder) -> None:
    add_thermostat(hass)
    fake_recorder.states = [
        state_at(1, frame(1, ind=19.9).history),
        state_at(2, frame(2, ind=19.8).history),
        state_at(3, None),
        state_at(4, frame(4, ind=19.8, c=0.1).history),
    ]
    tools = tools_of(hass, admin_context)
    args = dict(entity_id=CLIMATE, **PERIOD)
    result = await tools["explain_command"].async_call(hass, tool_call("explain_command", **args), admin_context)
    assert not result.error
    assert result.data["summary"] == {"sensor_step": 1, "anticipation": 1}
    assert result.data["records"] == 3 and result.data["min_change_percent"] == 3.0
    assert result.data["events"][1]["gap_s"] == 120

    long = await tools["explain_command"].async_call(
        hass,
        tool_call("explain_command", **{**args, "end": (T0 + timedelta(hours=48, seconds=1)).isoformat()}),
        admin_context,
    )
    assert long.data["error"] == "period_too_long_max_2_days"
    bad = await tools["explain_command"].async_call(
        hass, tool_call("explain_command", **args, min_change_percent=0.1), admin_context
    )
    assert bad.data["error"] == "invalid_parameters"


# ---------------------------------------------------------------- guide


def test_the_prompt_is_one_short_english_text_that_points_to_the_guide() -> None:
    prompt = smartpi_llm._PROMPT
    assert len(prompt) < 1200 and prompt.isascii()
    assert "Answer in the user's language." in prompt
    assert "get_guide" in prompt and "https://github.com/KipK/vtherm_smartpi/tree/master/documentation" in prompt
    assert not hasattr(smartpi_llm, "assistant_prompt")


async def test_guide_lists_the_topics_and_returns_one(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    guide = tools_of(hass, admin_context)["get_guide"]
    listing = await guide.async_call(hass, tool_call("get_guide"), admin_context)
    assert not listing.error
    assert set(listing.data["topics"]) == {"glossary", "values", "troubleshooting", "explain_command", "diagnose", "docs"}
    assert all(listing.data["topics"].values())
    assert listing.data["documentation"].startswith("https://github.com/KipK/vtherm_smartpi/")
    for topic in listing.data["topics"]:
        result = await guide.async_call(hass, tool_call("get_guide", topic=topic), admin_context)
        assert not result.error and result.data["topic"] == topic
        assert 500 < len(result.data["content"]) < 10_000


async def test_guide_rejects_an_unknown_or_invalid_topic(hass, exposed, admin_context) -> None:
    add_thermostat(hass)
    guide = tools_of(hass, admin_context)["get_guide"]
    unknown = await guide.async_call(hass, tool_call("get_guide", topic="nope"), admin_context)
    assert unknown.error and unknown.data["error"] == "unknown_topic"
    assert "values" in unknown.data["topics"]
    invalid = await guide.async_call(hass, tool_call("get_guide", topic=3), admin_context)
    assert invalid.error and invalid.data["error"] == "invalid_parameters"
