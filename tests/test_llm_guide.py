"""The guide of the SmartPI assistant tools covers what the code can publish.

The sets of values are collected from the constants, enums and source of the integration, so a value added to the
code without a line in the guide fails here.
"""

from __future__ import annotations

import ast
import inspect
import json
import re
from pathlib import Path

import pytest

from custom_components.vtherm_smartpi.llm import explain, findings, guide_data
from custom_components.vtherm_smartpi.llm.guide_data import TOPICS
from custom_components.vtherm_smartpi.smartpi import (
    anticipation,
    auto_calibration,
    calibration,
    const,
    controller,
    deadband,
    deadband_output,
    diagnostics,
    gains,
    guards,
    learning_block,
    learning_start,
    measure_pulse,
    resume_hold,
    response_model,
    water_curve,
)

ROOT = Path(__file__).parent.parent
PACKAGE = ROOT / "custom_components" / "vtherm_smartpi"


def text(topic: str) -> str:
    return TOPICS[topic][1]


def constants(module, prefix: str) -> set[str]:
    """Return the string constants of ``module`` whose name starts with ``prefix``."""
    return {value for name, value in vars(module).items() if name.startswith(prefix) and isinstance(value, str)}


def enum_values(enum) -> set[str]:
    return {member.value for member in enum}


def source_strings(path: Path, pattern: str) -> set[str]:
    """Return the first group of every match of ``pattern`` in the source file."""
    return set(re.findall(pattern, path.read_text()))


def finding_codes() -> set[str]:
    """Return every code the diagnose checks can produce, read from the source of the findings."""
    tree = ast.parse((PACKAGE / "llm" / "findings.py").read_text())
    codes = {
        node.args[0].value
        for node in ast.walk(tree)
        if isinstance(node, ast.Call)
        and getattr(node.func, "id", None) == "_finding"
        and isinstance(node.args[0], ast.Constant)
    }
    return codes | {f"valve_{issue}" for issue in findings._VALVE_ISSUES}


# Each entry: topic, a description of the set, and the values collected from the code.
CLOSED_SETS = {
    "control.phase": enum_values(const.SmartPIPhase) | {learning_start.LEARNING_PULSES_PHASE},
    "control.mode": {"smartpi", "hysteresis", guards.GUARD_CUT_STATE},
    "saturation_state": source_strings(PACKAGE / "smartpi" / "controller.py", r'"(SAT_HI|SAT_LO|NO_SAT)"'),
    "governance.regime": enum_values(const.GovernanceRegime),
    "governance.decision": enum_values(const.GovernanceDecision),
    "governance.freeze_reason": enum_values(const.FreezeReason),
    "kp_source": source_strings(PACKAGE / "smartpi" / "gains.py", r'kp_source = "(\w+)"')
    | source_strings(PACKAGE / "smartpi" / "gains.py", r'\{kp_source\}(_\w+)"'),
    "learning.stage": {learning_start.LEARNING_PULSES_STAGE}
    | set(re.findall(r'return "(\w+)"', inspect.getsource(diagnostics._build_ab_learning_stage))),
    "learning.block_reason": constants(learning_block, "BLOCK_"),
    "learning.start.pulse": set(learning_start._PULSE_STEPS.values()),
    "calibration.state": {"idle", "waiting"} | set(learning_start._PULSE_STEPS.values()) - {"none"},
    "calibration.result": set(calibration._RESULTS),
    "calibration.last_request": set(calibration._REQUESTS),
    "calibration.heating_rate_decision": set(calibration._DECISIONS),
    "calibration.heating_rate_reading": set(calibration._HEATING_RATE),
    "calibration.corrected": set(calibration._WORDS.values()),
    "calibration.interruptions": set(measure_pulse.INTERRUPTIONS.values()),
    "calibration.automatic_status": constants(auto_calibration, "STATUS_"),
    "model.response_confidence": constants(response_model, "CONFIDENCE_"),
    "model.response_source": set(response_model._SOURCES.values()),
    "anticipation_horizon_source": constants(anticipation, "SOURCE_"),
    "near_band_source": source_strings(PACKAGE / "smartpi" / "deadband.py", r'_near_band_source = "([^"]+)"'),
    "deadband_p_mode": source_strings(PACKAGE / "smartpi" / "deadband_output.py", r'"((?:deadband|deadzone)_\w+|off)"')
    | {"init"},
    "water.mode": constants(water_curve, "MODE_"),
    "integral_hold_mode": enum_values(resume_hold.ResumeHoldSource),
    "integral_hold_source": {
        const.INTEGRAL_HOLD_SOURCE_DEADBAND_SHELL,
        learning_block.INTEGRAL_HOLD_SOURCE_HEATING_UNAVAILABLE,
    },
    "valve.issues": set(findings._VALVE_ISSUES),
    "bootstrap_status": source_strings(PACKAGE / "smartpi" / "diagnostics.py", r'"(step\d - [a-z ]+)'),
    "explain.main_cause": set(explain.CAUSES),
}


def test_the_collected_sets_are_not_empty() -> None:
    # A collector that silently finds nothing would make the coverage test below pass for nothing.
    for name, values in CLOSED_SETS.items():
        assert values, name
    assert len(CLOSED_SETS["control.phase"]) == 4
    assert {"I:RUN", "I:HOLD"} <= integral_modes()
    assert len(finding_codes()) >= 25


@pytest.mark.parametrize("name", sorted(CLOSED_SETS))
def test_the_guide_gives_every_value_of_a_closed_set(name: str) -> None:
    guide = text("values") + text("explain_command")
    # The bootstrap status carries its counters after the fixed words.
    closing = "" if name == "bootstrap_status" else "`"
    missing = sorted(value for value in CLOSED_SETS[name] if f"`{value}{closing}" not in guide)
    assert not missing, f"{name}: {missing}"


def integral_modes() -> set[str]:
    """Return the kinds of integral mode (``I:RUN``, ``I:HOLD``...) written in the code."""
    modes: set[str] = set()
    for path in (PACKAGE / "smartpi" / "controller.py", PACKAGE / "algo.py", PACKAGE / "smartpi" / "guards.py"):
        modes |= {f"I:{name}" for name in re.findall(r'"I:([A-Z]+)', path.read_text())}
    return modes


def test_the_guide_gives_every_kind_of_integral_mode() -> None:
    values = text("values")
    assert {"I:RUN", "I:SKIP", "I:UNWIND", "I:CLAMP", "I:HOLD", "I:FREEZE", "I:RESET", "I:OVERRIDE"} <= integral_modes()
    for mode in sorted(integral_modes()):
        assert f"`{mode}" in values, mode
    # The values that carry a detail in the code are given with it.
    for detail in ("I:FREEZE(deadband)", "I:RUN(deadband)", "I:FREEZE(missing_sensor)", "I:FREEZE(hvac_off)", guards.GUARD_CUT_I_MODE):
        assert f"`{detail}`" in values
    for sat in ("SAT_HI", "SAT_LO"):
        assert f"I:SKIP({sat})" in values


def test_the_guide_explains_every_finding_code_and_no_other() -> None:
    codes = finding_codes()
    guide = text("diagnose")
    listed = set(re.findall(r"^- `(\w+)` \((?:info|warning)\)", guide, re.MULTILINE))
    assert listed == codes
    assert set(guide_data.FINDING_CODES) == codes
    for line in guide.splitlines()[2:]:
        assert " Check: " in line


def test_the_severities_of_the_guide_are_those_of_the_findings() -> None:
    by_code = {}
    source = (PACKAGE / "llm" / "findings.py").read_text()
    for code, severity in re.findall(r'"(\w+)", "(info|warning)",', source):
        by_code[code] = severity
    for code, severity, _, _ in guide_data._FINDINGS:
        if code in by_code:
            assert by_code[code] == severity, code


def test_the_guide_cites_published_fields_only() -> None:
    published = set(json.loads((ROOT / "tests" / "fixtures" / "published_diagnostics_paths.json").read_text()))
    blocks = {
        "control", "power", "temperature", "model", "learning", "governance", "feedforward", "setpoint",
        "calibration", "valve", "water", "room_model", "analysis",
    }
    unknown = set()
    for topic in TOPICS:
        for match in re.finditer(r"\b[a-z_]+(?:\.[a-z_0-9]+)+", text(topic)):
            path = match.group(0)
            if path.split(".")[0] not in blocks or text(topic)[match.end() : match.end() + 1] == "*":
                continue
            if path.endswith("_") or path not in published:
                unknown.add(path)
    # Not in the fixture: a field of the status summary, and a field that is null in the representative tree.
    unknown -= {"model.emitter_lag_s", "control.last_restart.reason"}
    assert not unknown, sorted(unknown)


def test_the_guide_is_plain_english_and_compact() -> None:
    assert set(TOPICS) == {"glossary", "values", "troubleshooting", "explain_command", "diagnose", "docs"}
    for topic, (about, content) in TOPICS.items():
        assert about and content.isascii(), topic
        assert len(content) < 10_000, topic


def test_the_explain_command_topic_states_its_known_limits() -> None:
    guide = text("explain_command")
    assert "Anticipation is off once the room settles in the deadband" in guide
    assert "In the deadband P is 0, or acts on a share of the error only" in guide
    assert "records written before an update lack p and i" in guide


def test_the_docs_topic_points_to_existing_files_and_anchors() -> None:
    docs = text("docs")
    assert guide_data.DOCS_URL in docs
    links = re.findall(r"/documentation/(en|fr)/(\w+\.md)(?:#([\w-]+))?", docs)
    assert {name for _, name, _ in links} >= {
        "vtherm_smartpi.md", "diagnostics.md", "best_practices.md", "bonnes_pratiques.md",
    }
    for language, name, anchor in links:
        path = ROOT / "documentation" / language / name
        assert path.is_file(), path
        if anchor:
            headings = {
                re.sub(r"[^\w\s-]", "", heading.lower()).strip().replace(" ", "-")
                for heading in re.findall(r"^#+ (.+)$", path.read_text(), re.MULTILINE)
            }
            assert anchor in headings, (path, anchor)
    assert "#glossary" in docs and "#glossaire" in docs
