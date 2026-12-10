"""
Plain summary of the published diagnostics, for users who are not specialists.

``build_summary`` reads the published ``live`` tree only (no SmartPI internals), so a dashboard can show the learning
step, what SmartPI is doing and what the learning waits for without interpreting the detailed blocks. Every value is a
plain English code that a user interface translates.
"""
from __future__ import annotations

from typing import Any, Mapping

from .guards import GUARD_CUT_STATE
from .learning_start import LEARNING_PULSES_STAGE

# step: where the learning stands.
STEP_DISCOVERY = "discovery"          # bootstrap or measurement pulses: first model not published yet
STEP_LEARNING = "learning"            # regulating, the model gathers its updates
STEP_READY = "ready"                  # model complete and reliable, monitored
STEP_TO_CONFIRM = "to confirm"        # model complete, time constant not reliable yet

_STEPS = {
    "bootstrap": STEP_DISCOVERY,
    LEARNING_PULSES_STAGE: STEP_DISCOVERY,
    "learning": STEP_LEARNING,
    "monitoring": STEP_READY,
    "degraded": STEP_TO_CONFIRM,
}

# activity: what SmartPI does now.
ACTIVITY_OFF = "off"
ACTIVITY_NO_TEMPERATURE = "waiting for the room temperature"
ACTIVITY_CALIBRATION = "calibration pulse"
ACTIVITY_MEASUREMENT = "measurement pulse"
ACTIVITY_DISCOVERY = "discovery cycle"
ACTIVITY_CUT = "power cut"
ACTIVITY_FULL = "full power"
ACTIVITY_AT_SETPOINT = "at setpoint"
ACTIVITY_APPROACHING = "approaching setpoint"

_CALIBRATION_PULSE_STATES = frozenset({"rest", "full power", "stop"})

# waiting_for: what the learning waits for (null when it progresses or has nothing to wait for).
WAIT_OUTDOOR = "outdoor temperature"
WAIT_LARGER_CHANGES = "larger temperature changes"
WAIT_CLEARER_RESPONSE = "clearer heating response"
WAIT_NIGHT = "night or cloudy period"
WAIT_SETTLING = "room settling"
WAIT_CONFIRMATION = "confirming measurement"
WAIT_GAP = "larger indoor-outdoor difference"
WAIT_STEADY_SETPOINT = "steady setpoint"
WAIT_STEADY_POWER = "steady heating"
WAIT_SETPOINT_CHANGES = "setpoint changes"
WAIT_CONSISTENT = "consistent measurements"
WAIT_HOTTER_WATER = "hotter water"
WAIT_WATER_SAMPLE = "waiting for water sample"
WAIT_NEXT_STOP = "next heating stop"

# Last reason of the response model (read before the first model of the mode) -> what it waits for.
_RESPONSE_REASONS: tuple[tuple[str, str], ...] = (
    ("too few temperature changes", WAIT_LARGER_CHANGES),
    ("baseline samples insufficient", WAIT_LARGER_CHANGES),
    ("not used in daylight", WAIT_NIGHT),
    ("not used: far from the model", WAIT_CONFIRMATION),
    ("rest before heating too short", WAIT_SETTLING),
    ("room under the setpoint", WAIT_SETTLING),
    ("no heating seen", WAIT_CLEARER_RESPONSE),
    ("no peak within the wait", WAIT_CLEARER_RESPONSE),
    ("fit too far from the room temperature", WAIT_CLEARER_RESPONSE),
    ("fit error", WAIT_CLEARER_RESPONSE),
    ("no fit", WAIT_CLEARER_RESPONSE),
    ("time limit", WAIT_CLEARER_RESPONSE),
)

# Normalised window outcomes (``analysis.learning.window_outcomes_24h``) that show the learning progresses.
_PROGRESS_MARKERS = ("learned", "collecting", "kept until b", "segment added", "corrected", "recentering")

# Normalised skip reasons of a learning window -> what it waits for. First match wins.
_SKIP_REASONS: tuple[tuple[str, str], ...] = (
    ("no external temp", WAIT_OUTDOOR),
    ("outdoor too close to target", WAIT_GAP),
    ("insufficient heat-loss gradient", WAIT_GAP),
    ("insufficient heat-gain gradient", WAIT_GAP),
    ("setpoint transient", WAIT_STEADY_SETPOINT),
    ("setpoint transition", WAIT_STEADY_SETPOINT),
    ("waiting for water sample", WAIT_WATER_SAMPLE),
    ("water", WAIT_HOTTER_WATER),
    ("delta too small", WAIT_LARGER_CHANGES),
    ("low excitation", WAIT_LARGER_CHANGES),
    ("u mid-range", WAIT_LARGER_CHANGES),
    ("power instability", WAIT_STEADY_POWER),
    ("power step", WAIT_STEADY_POWER),
    ("window duty invalid", WAIT_STEADY_POWER),
    ("window timeout", WAIT_STEADY_POWER),
    ("observation gap", WAIT_STEADY_POWER),
    ("response transient", WAIT_SETTLING),
    ("resume cool-down", WAIT_SETTLING),
    ("deadtime timeout", WAIT_SETTLING),
    ("flywheel timeout", WAIT_SETTLING),
    ("sliding start", WAIT_SETTLING),
    ("governance", WAIT_SETPOINT_CHANGES),
    ("outlier", WAIT_CONSISTENT),
    ("wrong hvac sign", WAIT_CONSISTENT),
    ("b_meas <=", WAIT_CONSISTENT),
    ("passive period", WAIT_NEXT_STOP),
)


def _block(tree: Mapping[str, Any], name: str) -> Mapping[str, Any]:
    """Return a block of the tree, or an empty mapping when it is missing."""
    value = tree.get(name)
    return value if isinstance(value, Mapping) else {}


def _int(value: Any) -> int:
    """Return an integer count, 0 when the value is missing."""
    return int(value) if isinstance(value, (int, float)) else 0


def _step(learning: Mapping[str, Any]) -> str | None:
    """Return the learning step of the published stage."""
    return _STEPS.get(learning.get("stage"))


def _step_progress(learning: Mapping[str, Any], step: str | None) -> int | None:
    """Return the progress of the step in percent, or None when the step has no measurable target."""
    if step == STEP_DISCOVERY:
        if learning.get("stage") == LEARNING_PULSES_STAGE:
            return None   # the pulses repeat until two readings agree: no fixed count
        progress = learning.get("bootstrap_progress_percent")
        return int(progress) if isinstance(progress, (int, float)) else None
    if step == STEP_LEARNING:
        target = _int(learning.get("history_target"))
        if target <= 0:
            return None
        done = min(_int(learning.get("accepted_updates_a")), target) + min(_int(learning.get("accepted_updates_b")), target)
        return int(100 * done / (2 * target))
    return None


def _activity(tree: Mapping[str, Any]) -> str:
    """Return what SmartPI does now."""
    control = _block(tree, "control")
    temperature = _block(tree, "temperature")
    integral_mode = str(temperature.get("integral_mode") or "")
    if integral_mode == "I:FREEZE(hvac_off)":
        return ACTIVITY_OFF
    if integral_mode == "I:FREEZE(missing_sensor)":
        return ACTIVITY_NO_TEMPERATURE
    if _block(tree, "calibration").get("state") in _CALIBRATION_PULSE_STATES:
        return ACTIVITY_CALIBRATION
    if _block(_block(tree, "learning"), "start").get("pulse") not in (None, "none"):
        return ACTIVITY_MEASUREMENT
    if control.get("phase") == "Hysteresis":
        return ACTIVITY_DISCOVERY
    if control.get("mode") == GUARD_CUT_STATE:
        return ACTIVITY_CUT
    if control.get("saturation_state") == "SAT_HI":
        return ACTIVITY_FULL
    if control.get("in_deadband") or control.get("in_near_band"):
        return ACTIVITY_AT_SETPOINT
    return ACTIVITY_APPROACHING


def _match(reason: str, table: tuple[tuple[str, str], ...]) -> str | None:
    """Return the code of the first entry of ``table`` found in ``reason``."""
    for marker, code in table:
        if marker in reason:
            return code
    return None


def _needed_parameters(learning: Mapping[str, Any], step: str | None) -> tuple[str, ...]:
    """Return the parameters (a, b) whose measures the step still needs."""
    if step == STEP_DISCOVERY:
        counts = ("emea_samples_a", "bootstrap_target_a"), ("emea_samples_b", "bootstrap_target_b")
    elif step == STEP_LEARNING:
        counts = ("accepted_updates_a", "history_target"), ("accepted_updates_b", "history_target")
    else:
        return ()
    return tuple(
        param for param, (done, target) in zip(("a", "b"), counts)
        if _int(learning.get(done)) < _int(learning.get(target))
    )


def _stalled_reason(outcomes: Mapping[str, Any], params: tuple[str, ...]) -> str | None:
    """Return the dominant reason a needed parameter got no measure over the last 24 hours, or None."""
    best: tuple[int, str] | None = None
    for param in params:
        rows = outcomes.get(param)
        if not isinstance(rows, list) or not rows:
            continue
        counts: dict[str, int] = {}
        progressed = False
        for row in rows:
            if not isinstance(row, (list, tuple)) or len(row) != 2:
                continue
            reason, count = str(row[0]), _int(row[1])
            if any(marker in reason for marker in _PROGRESS_MARKERS):
                progressed = True
                break
            code = _match(reason, _SKIP_REASONS)
            if code is not None:
                counts[code] = counts.get(code, 0) + count
        if progressed or not counts:
            continue
        code, count = max(counts.items(), key=lambda item: item[1])
        if best is None or count > best[0]:
            best = (count, code)
    return None if best is None else best[1]


def _waiting_for(tree: Mapping[str, Any], step: str | None, activity: str) -> str | None:
    """Return what the learning waits for, or None when it progresses or waits for nothing."""
    learning = _block(tree, "learning")
    block_reason = learning.get("block_reason")
    if block_reason:
        return str(block_reason)
    if activity in (ACTIVITY_OFF, ACTIVITY_NO_TEMPERATURE):
        # Nothing is computed while the thermostat is off or has no room temperature: the
        # temperatures it publishes are empty then, and the activity already says why.
        return None
    if _block(tree, "temperature").get("outdoor") is None:
        return WAIT_OUTDOOR
    analysis_learning = _block(_block(tree, "analysis"), "learning")
    response = _block(analysis_learning, "response_model")
    if step == STEP_DISCOVERY and not _int(response.get("events")):
        last_reason = response.get("last_reason")
        return _match(str(last_reason), _RESPONSE_REASONS) if last_reason else None
    return _stalled_reason(_block(analysis_learning, "window_outcomes_24h"), _needed_parameters(learning, step))


def build_summary(tree: Mapping[str, Any]) -> dict[str, Any]:
    """Return the plain summary of a published ``live`` tree."""
    learning = _block(tree, "learning")
    step = _step(learning)
    activity = _activity(tree)
    return {
        "step": step,
        "step_progress_percent": _step_progress(learning, step),
        "activity": activity,
        "waiting_for": _waiting_for(tree, step, activity),
    }
