"""Calibration: measurement pulses on request once the first model is published, and the correction they may bring.

A calibration is requested by the ``force_smartpi_calibration`` service, which never fails: a request that does not
start a calibration is refused or ignored with a plain reason (``last_request``). During the learning stage it is
refused with the bootstrap start (its hysteresis heating phases are the measurements); with the direct start it asks for
one measurement pulse of the learning stage instead (``request_pulse``, ``REQUEST_PULSE_STARTED``; it is ignored while
a pulse is in progress or already asked for), not a calibration. It is refused while the learning is paused by the
service (nothing would be measured), while the thermostat is off; it is ignored while one is in progress, except during
an automatic calibration: the request takes it over (``REQUEST_TAKEN_OVER``), keeping its pulses and readings and dropping its
quiet-window wait. Under a block of the learning by an entity (disturbance, water temperature missing) it starts and
its pulses wait for the end of the block; the heating-unavailable entity does not block it (smartpi/learning_block.py). A request has no minimum interval since the last
calibration; the automatic calibration (smartpi/auto_calibration.py) waits ``CALIBRATION_MIN_INTERVAL_S`` after the end of
the last one that was not cancelled. An open window, a guard cut or a power shedding does not refuse it:
the pulses wait for the room to be ready.

A calibration drives the measurement pulses of the direct start (smartpi/measure_pulse.py), in either start mode,
with its own count (at most ``PULSE_MAX_COUNT`` pulses) and its own limits, sized from what the learning knows of the
room (``pulse_limits``, from the response model of the mode, smartpi/response_model.py: effective dead time
theta + tau_e / 2 and emitter lag theta + tau_e, both 0 without a model): a pulse may start from
``CALIBRATION_START_OVER_C`` past the setpoint, and not while a heating cut is expected during its window
(smartpi/pulse_timing.py ``cut_expected``); the next one waits twice the anticipation horizon after the end of the
previous one (one to six hours); the rest lasts the emitter lag plus ``CALIBRATION_REST_EXTRA_S`` (the free-running
window the dead-time estimator needs after the emitter lag to measure the start), and ends earlier when the lowest point the room is heading
to (the room plus its fall during the effective dead time) reaches ``PULSE_REST_UNDER_C`` on the demand side; the
heating step ends like that of the other pulses (rise seen and the room back within ``PULSE_HEAT_BACK_C`` of the
setpoint) or lasts twice the effective dead time plus the horizon (two to four hours) at most; during the stop the
regulation takes over only when the room is ``PULSE_TAKEOVER_C`` on
the demand side and lower than at the start of the stop by one step of the sensor, or ``CALIBRATION_DEPTH_CAP_C`` on
the demand side in any case. No step lasts more than ``CALIBRATION_STEP_MAX_S``. The command of a pulse is applied as
an on/off command like any pulse: the dead-time estimator measures the start as usual and its samples go into its
median (``deadtime_start_s``: the last one measured during a calibration pulse). The stop step ends, as for any pulse,
when the measurement event of the pulse is closed.

The events of the calibration pulses are read like those of the start (smartpi/event_reading.py) but apart from them:
two agreeing readings give the calibration reading (heating rate, loss coefficient, emitter lag). When the calibration
ends with that reading (any end but a cancellation), the heating rate and the loss coefficient are compared with the
values in force in the mode of the calibration (``in_force``, with the anticipation horizon in use, published beside
the emitter lag of the reading); a quantity off the reading by more than ``CALIBRATION_CORRECT_REL`` of the reading is
a candidate (``corrections``).

- The heating rate (``heating_rate_decision``). The two readings of one calibration share the conditions of one day,
  so a reading alone never overrides the learning's own measures, and nothing the learning measured is erased:
  - the learning has no measure of its own yet: the reading stands as the starting value until the learning publishes
    its own (smartpi/starting_values.py);
  - the learning has measures: the reading must be confirmed by at least ``CALIBRATION_OWN_RECENT`` of its own recent
    measures (its last ``CALIBRATION_OWN_RECENT`` accepted ones and its drift candidates) within
    ``CALIBRATION_CORRECT_REL`` of the reading. Confirmed, it stands as the starting value while the learning has not
    published, or, once it has, the confirming drift candidates join the history and the gate of the learning recenters
    on the confirming measures (``ABEstimator.confirm_a``), so that the measures of the new regime are accepted and
    ``a`` moves as they arrive. Not confirmed, the value in force is kept and the reading is only published;
- the loss coefficient is read and published, not corrected (the reading of a pulse is biased in a room with heavy
  walls). With ``CALIBRATION_CORRECT_B`` and when the two readings' own values agree within the agreement margin of
  the readings, it is corrected: the channel restarts and the reading stands until the learning's own time constant
  is reliable again.

The emitter lag is corrected by the response model itself (smartpi/response_model.py), in either start mode: it takes
the events of the calibration and, when two of them agree and their emitter lag is off the one it published before
them by more than ``CALIBRATION_CORRECT_REL``, they replace the history of the mode; the horizon, the near band and the
learning read that model.

A calibration measures the response model above all: the a/b learning reads the delay and the first order of the
emitter from it, and the regulation learns ``a`` and ``b`` by itself afterwards. It ends with ``RESULT_CONFIRMED`` as
soon as two of its events confirm each other in the response model (``ResponseModel.calibration_confirmed``) and the
readings of its events have ended (no pulse starts after that confirmation, one in its rest hands back); otherwise
when its pulses are done and their readings have ended, or ``CALIBRATION_MAX_S`` after its first calculation (the end
is checked during a guard cut too). Whatever the end but a cancellation, an agreeing reading of the calibration
corrects the heating rate as above. The calibration publishes, during it and after it, whether the response is
confirmed, how many of its events the response model took and whether its readings of the heating rate agree
(``HEATING_RATE_AGREE``, ``HEATING_RATE_DISAGREE`` with two complete readings or more that do not agree,
``HEATING_RATE_NOT_READ`` with fewer). When that end comes
during a pulse, a pulse in its rest hands back at once, a pulse in its heating step goes to its stop step and one in
its stop step goes on: the calibration ends, and applies its correction, at the calculation where the pulse ends,
before the regulation computes its command. The step of the learned holding power is moved into the integral so that
the feed-forward and the integral term do not jump, at the first regulation calculation after the correction; a
change of Kp acts on the error as usual (it is not moved into the integral). While a calibration is in progress the
learning takes no measure of the heating rate (its pulses and the recoveries after them would bias it); the loss
coefficient, the dead time and the measurement events go on. After each calibration pulse the integral is held until
the room reaches the setpoint. A pulse counts for its
calibration once it reaches its heating step; one that ends before (a setpoint change during its rest, for example)
does not count and the next one may start at once. A stop of the thermostat (off, window, shedding) or a block of the
learning by an entity ends the pulse in progress and the readings in progress of the calibration; the calibration goes
on with its next pulse once the room can be measured again (no pulse starts while the learning is blocked), and a pulse
cut short that way, or whose reading ended that way, does not count. A change of mode, a return of the learning stage,
a learning reset or a pause of the learning by the service cancels it. The calibration in progress, its pulses done and its start, the last
corrections are saved; a pulse in progress at a restart ends (smartpi/measure_pulse.py).
"""
from __future__ import annotations

import time
from datetime import datetime
from typing import Any, Iterable, NamedTuple

from ..hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from .const import CALIBRATION_MAX_S, DEADTIME_PRESTART_MIN_SPAN_S
from .event_fit import READING_AGREE_REL
from .timestamp_utils import monotonic_to_wall_ts, normalize_wall_timestamp, wall_to_monotonic_ts

RESULT_IN_PROGRESS = "in progress"
RESULT_CONFIRMED = "response confirmed"
RESULT_AGREED = "readings agree"   # result of a calibration saved by an earlier version, loaded and published as it is
RESULT_PULSES_DONE = "pulses done"
RESULT_TIME_LIMIT = "time limit"
RESULT_CANCELLED = "cancelled"
_RESULTS = (RESULT_IN_PROGRESS, RESULT_CONFIRMED, RESULT_AGREED, RESULT_PULSES_DONE, RESULT_TIME_LIMIT, RESULT_CANCELLED)

HEATING_RATE_AGREE = "agree"
HEATING_RATE_DISAGREE = "disagree"
HEATING_RATE_NOT_READ = "not read"
_HEATING_RATE = (HEATING_RATE_AGREE, HEATING_RATE_DISAGREE, HEATING_RATE_NOT_READ)

REQUEST_STARTED = "started"
REQUEST_LEARNING_STAGE = "refused: learning stage"
REQUEST_PAUSED = "refused: learning paused"
REQUEST_OFF = "refused: thermostat off"
REQUEST_IN_PROGRESS = "ignored: in progress"
REQUEST_TAKEN_OVER = "started: automatic one taken over"
REQUEST_PULSE_STARTED = "started: measurement pulse"
_REQUESTS = (REQUEST_STARTED, REQUEST_LEARNING_STAGE, REQUEST_PAUSED, REQUEST_OFF, REQUEST_IN_PROGRESS, REQUEST_TAKEN_OVER,
             REQUEST_PULSE_STARTED)

CALIBRATION_MIN_INTERVAL_S = 24.0 * 3600.0   # the automatic calibration waits this long after the end of the last calibration

# Correction of the model by an agreeing calibration reading
CALIBRATION_CORRECT_REL = 0.30               # a quantity is corrected when the value in force is off the reading by more than this share of it
CALIBRATION_CORRECT_B = False                # True: the loss coefficient is corrected too (False: published only)
CALIBRATION_OWN_RECENT = 3                   # own recent measures of the learning that must confirm a heating rate reading

# Decision on the heating rate at the end of a calibration whose readings agree (published in plain words)
DECISION_CLOSE = "kept: close to the reading"
DECISION_STANDS = "corrected: no learned value yet"
DECISION_MOVING = "moving: confirmed by the learning"
DECISION_NOT_CONFIRMED = "kept: not confirmed by the learning"
_DECISIONS = (DECISION_CLOSE, DECISION_STANDS, DECISION_MOVING, DECISION_NOT_CONFIRMED)

# Limits of the calibration pulses (the pulses of the learning stage keep those of smartpi/measure_pulse.py)
CALIBRATION_START_OVER_C = 0.2               # a pulse may start up to this far past the setpoint
CALIBRATION_GAP_MIN_S = 3600.0               # gap after the previous pulse: twice the horizon, within these bounds
CALIBRATION_GAP_MAX_S = 6.0 * 3600.0
CALIBRATION_REST_EXTRA_S = DEADTIME_PRESTART_MIN_SPAN_S + 300.0   # free-running window of the dead time + one sensor heartbeat
CALIBRATION_HEAT_MIN_S = 2.0 * 3600.0        # heating step limit: twice (effective dead time + horizon), within these
CALIBRATION_STEP_MAX_S = 4.0 * 3600.0        # longest step of a calibration pulse
CALIBRATION_DEPTH_CAP_C = 0.8                # the regulation takes over at this distance on the demand side
CALIBRATION_FALL_WINDOW_S = 900.0            # window of the fall rate of the room

QUANTITIES = ("a", "b")
_WORDS = {"a": "heating rate", "b": "loss coefficient"}


def _seconds(value: object) -> float | None:
    return float(value) if isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0 else None


def _clamp(value: float, low: float, high: float) -> float:
    return min(max(value, low), high)


class PulseLimits(NamedTuple):
    """Limits of a calibration pulse (seconds, C and C/s)."""

    start_over_c: float     # the pulse may start this far past the setpoint
    gap_s: float            # after the end of the previous pulse
    rest_s: float           # rest: the free-running window
    trough_lead_s: float    # rest: the fall of the room is counted over this time (effective dead time)
    fall_c_per_s: float     # rest: fall rate of the room on the demand side (>= 0)
    heat_max_s: float
    depth_cap_c: float
    step_max_s: float


def fall_rate(tin_history: Iterable[tuple[float, float]], cooling: bool) -> float:
    """Least-squares slope of the last ``CALIBRATION_FALL_WINDOW_S`` of the room temperature, on the demand side
    (falling in heating, rising in cooling), in C/s; 0 when the room moves the other way or with fewer than 2 samples."""
    points = list(tin_history)
    if not points:
        return 0.0
    t_last = points[-1][0]
    points = [(t, v) for t, v in points if t >= t_last - CALIBRATION_FALL_WINDOW_S]
    n = len(points)
    mean_t = sum(t for t, _ in points) / n
    var_t = sum((t - mean_t) ** 2 for t, _ in points)
    if n < 2 or var_t <= 0.0:
        return 0.0
    mean_v = sum(v for _, v in points) / n
    slope = sum((t - mean_t) * (v - mean_v) for t, v in points) / var_t
    return max(0.0, slope if cooling else -slope)


def pulse_limits(model: dict | None, hvac_mode: object, horizon_s: float, history: Any = ()) -> PulseLimits:
    """Limits of a calibration pulse from the response model of ``hvac_mode`` (``ResponseModel.values``, None without
    one: its times count 0), the anticipation horizon in use and the recent fall of the room (``history``: the raw room
    temperature samples). The rest waits the emitter lag theta + tau_e (the wait of the a/b windows) and the fall of
    the room is counted over the effective dead time theta + tau_e / 2."""
    theta, tau_e = (0.0, 0.0) if model is None else (float(model["theta_s"]), float(model["tau_e_s"]))
    lag, effective = theta + tau_e, theta + 0.5 * tau_e
    horizon = max(float(horizon_s or 0.0), 0.0)
    return PulseLimits(
        start_over_c=CALIBRATION_START_OVER_C,
        gap_s=_clamp(2.0 * horizon, CALIBRATION_GAP_MIN_S, CALIBRATION_GAP_MAX_S),
        rest_s=min(lag + CALIBRATION_REST_EXTRA_S, CALIBRATION_STEP_MAX_S),
        trough_lead_s=effective,
        fall_c_per_s=fall_rate(history or (), hvac_mode == VThermHvacMode_COOL),
        heat_max_s=_clamp(2.0 * (effective + horizon), CALIBRATION_HEAT_MIN_S, CALIBRATION_STEP_MAX_S),
        depth_cap_c=CALIBRATION_DEPTH_CAP_C,
        step_max_s=CALIBRATION_STEP_MAX_S,
    )


def _differs(value: float, reference: float) -> bool:
    """True when ``value`` is off ``reference`` by more than ``CALIBRATION_CORRECT_REL`` of ``reference``."""
    return abs(value - reference) > CALIBRATION_CORRECT_REL * abs(reference)


def confirms(value: float, reading: float) -> bool:
    """True when an own measure of the learning (signed) lies within ``CALIBRATION_CORRECT_REL`` of the reading."""
    return not _differs(abs(value), abs(reading))


def confirming_measures(recent: Iterable[float], candidates: Iterable[float], reading: float) -> list[float]:
    """The learning's own recent measures that confirm ``reading``: among its last ``CALIBRATION_OWN_RECENT`` accepted
    measures (``recent``, oldest first) and its drift candidates."""
    last = list(recent)[-CALIBRATION_OWN_RECENT:]
    return [v for v in [*last, *candidates] if confirms(v, reading)]


def heating_rate_decision(off: bool, own_measures: bool, published: bool, confirming: int) -> str:
    """Decision on the heating rate of an agreeing reading: ``off`` when the value in force is off the reading
    (``corrections``), ``own_measures`` when the learning has measured the heating rate, ``published`` when it has
    published its own, ``confirming`` the count of its own measures that confirm the reading."""
    if not off:
        return DECISION_CLOSE
    if not own_measures:
        return DECISION_STANDS
    if confirming < CALIBRATION_OWN_RECENT:
        return DECISION_NOT_CONFIRMED
    return DECISION_MOVING if published else DECISION_STANDS


def corrections(reading: dict[str, Any], in_force: dict[str, float]) -> list[str]:
    """Quantities of the agreeing ``reading`` whose value ``in_force`` is off the reading by more than
    ``CALIBRATION_CORRECT_REL`` of the reading (``b`` also needs its switch and the two readings to agree on it). The
    heating rate is then corrected only as ``heating_rate_decision`` says."""
    out = []
    if _differs(in_force["a"], float(reading["a_per_min"])):
        out.append("a")
    b = reading.get("b_per_min")
    if CALIBRATION_CORRECT_B and b is not None and reading.get("b_agree") and _differs(in_force["b"], float(b)):
        out.append("b")
    return out


def readings_agree_on(first: float | None, second: float | None) -> bool:
    """True when two positive values agree within the agreement margin of the readings."""
    if first is None or second is None or first <= 0.0 or second <= 0.0:
        return False
    return abs(first - second) <= READING_AGREE_REL * max(first, second)


class Calibration:
    """State of the calibration. Times are monotonic seconds, as ``SmartPI.calculate`` reads them."""

    def __init__(self) -> None:
        self.last_end_wall: float | None = None   # wall time of the last calibration that was not cancelled
        self.result: str | None = None
        self.last_request: str | None = None
        self.clear()

    def clear(self) -> None:
        """No calibration in progress, nothing measured nor corrected (the last result, request and end time are
        kept)."""
        self.in_progress = False
        self.pulses = 0
        self.start_s: float | None = None
        self.mode: str | None = None
        self.deadtime_start_s: float | None = None
        self.automatic = False                       # started by SmartPI itself (smartpi/auto_calibration.py)
        self.interruptions: list[dict[str, Any]] = []   # pulses interrupted: {"reason": plain words, "wall": epoch s}
        self.response_confirmed: bool | None = None  # two events of the calibration confirm each other (None before)
        self.responses: int | None = None            # events of the calibration that the response model took
        self.heating_rate: str | None = None         # HEATING_RATE_* of its readings
        self.corrected: list[str] = []
        self.decision_a: str | None = None           # heating_rate_decision of the last agreeing reading
        self.in_force: dict[str, float] | None = None
        self._seen: dict[str, int] = {}   # dead-time samples the estimator had added at the last look (runtime)
        self.report: dict[str, Any] | None = None   # end report waiting to be taken (runtime)

    def scale_a(self, factor: float, mode: str) -> None:
        """The heating rate in force is expressed in a unit ``factor`` times larger when it was read in ``mode``."""
        if self.in_force is not None and self.mode == mode:
            self.in_force["a"] *= factor

    def begin(self, automatic: bool = False) -> None:
        """A request accepted: a calibration starts with no pulse."""
        self.clear()
        self.automatic = automatic
        self.in_progress = True
        self.result = RESULT_IN_PROGRESS

    def too_soon(self) -> bool:
        """True within ``CALIBRATION_MIN_INTERVAL_S`` of the end of the last calibration that was not cancelled (a
        condition of the automatic calibration, smartpi/auto_calibration.py; a request has no such limit)."""
        return self.last_end_wall is not None and time.time() - self.last_end_wall < CALIBRATION_MIN_INTERVAL_S

    def request(self, learning_stage: bool, learning_enabled: bool, off: bool, automatic: bool = False) -> str:
        """A request: the calibration starts (``REQUEST_STARTED``) or the reason it does not."""
        if learning_stage:
            reason = REQUEST_LEARNING_STAGE
        elif not learning_enabled:
            reason = REQUEST_PAUSED
        elif self.in_progress:
            if self.automatic and not automatic:   # the user takes over: no more quiet-window wait, pulses and readings kept
                self.automatic = False
                reason = REQUEST_TAKEN_OVER
            else:
                reason = REQUEST_IN_PROGRESS
        elif off:
            reason = REQUEST_OFF
        else:
            reason = REQUEST_STARTED
            self.begin(automatic)
        self.last_request = reason
        return reason

    def request_pulse(self, learning_enabled: bool, off: bool, busy: bool, nothing_left: bool = False) -> str:
        """A request during the learning stage of the direct start: one measurement pulse of the learning stage
        (``busy``: one is in progress or already asked for; ``nothing_left``: the readings have kept values in the mode
        and its response model is published, the stage waits for the learning itself, a pulse would measure nothing that
        is used)."""
        if nothing_left:
            reason = REQUEST_LEARNING_STAGE
        elif not learning_enabled:
            reason = REQUEST_PAUSED
        elif busy:
            reason = REQUEST_IN_PROGRESS
        elif off:
            reason = REQUEST_OFF
        else:
            reason = REQUEST_PULSE_STARTED
        self.last_request = reason
        return reason

    def give_back(self, lost: int) -> None:
        """``lost`` pulses of the calibration in progress were cut short by a stop or a block of the learning, or their
        readings ended without result: they do not count."""
        if self.in_progress and lost > 0:
            self.pulses = max(0, self.pulses - lost)

    def progress(self, confirmed: bool, responses: int, heating_rate: str) -> None:
        """What the calibration in progress has measured so far (published, and kept after its end)."""
        self.response_confirmed, self.responses, self.heating_rate = bool(confirmed), int(responses), heating_rate

    def note_interruption(self, reason: str, wall: float) -> None:
        """A pulse of the calibration was interrupted (``reason`` in plain words)."""
        self.interruptions.append({"reason": reason, "wall": wall})

    def finish(self, result: str, report: bool = True) -> None:
        """The calibration ends; its pulses and dead time stay published until the next one. Its end report waits to be
        taken (``take_report``) unless ``report`` is False (a learning reset)."""
        self.in_progress = False
        self.start_s = None
        self.result = result
        if report:
            self.report = {"result": result, "automatic": self.automatic, "mode": self.mode,
                           "interruptions": self._public_interruptions(), "pulses": self.pulses,
                           "response_confirmed": self.response_confirmed is True, "responses": self.responses or 0,
                           "heating_rate": self.heating_rate or HEATING_RATE_NOT_READ}
        if result != RESULT_CANCELLED:
            self.last_end_wall = time.time()

    def take_report(self) -> dict[str, Any] | None:
        """The report of the calibration that has just ended, once (None when there is none)."""
        report, self.report = self.report, None
        return report

    def _public_interruptions(self) -> list[dict[str, str]]:
        return [{"reason": i["reason"], "at": datetime.fromtimestamp(i["wall"]).isoformat()} for i in self.interruptions]

    def check(
        self, now: float, hvac_mode: object, learning_stage: bool, pulse_active: bool, readings_waiting: bool,
        confirmed: bool, max_pulses: int,
    ) -> str | None:
        """Once per calculation while in progress: the result that ends the calibration, None while it goes on
        (``confirmed``: two of its events confirm each other in the response model)."""
        if self.start_s is None:
            self.start_s = now
        if hvac_mode in (VThermHvacMode_HEAT, VThermHvacMode_COOL):
            if self.mode is None:
                self.mode = str(hvac_mode)
            elif self.mode != str(hvac_mode):
                return RESULT_CANCELLED
        if learning_stage:
            return RESULT_CANCELLED
        if confirmed and not readings_waiting:
            return RESULT_CONFIRMED
        if now - self.start_s >= CALIBRATION_MAX_S:
            return RESULT_TIME_LIMIT
        if self.pulses >= max_pulses and not pulse_active and not readings_waiting:
            return RESULT_PULSES_DONE
        return None

    def note_deadtimes(self, dt_est: Any, hvac_mode: object, pulse_active: bool) -> None:
        """Keep the dead time after a start the estimator measured since the last look while a calibration pulse runs;
        the samples added between the pulses are not the calibration's."""
        response = "cool" if hvac_mode == VThermHvacMode_COOL else "heat"
        added = getattr(dt_est, "samples_added", None)
        if not pulse_active or not isinstance(added, dict):
            self._seen = {}
            return
        n = added.get(response, 0)
        seen = self._seen.get(response)
        self._seen[response] = n
        if seen is not None and n > seen:
            self.deadtime_start_s = dt_est.last_sample_s(response)

    # -- persistence -------------------------------------------------------------------------------------------
    def save(self) -> dict[str, Any] | None:
        if not self.in_progress and self.result is None and self.last_end_wall is None and self.last_request is None:
            return None
        saved = {
            "in_progress": self.in_progress, "pulses": self.pulses, "mode": self.mode,
            "start_wall": monotonic_to_wall_ts(self.start_s), "result": self.result,
            "last_end_wall": self.last_end_wall,
            "deadtime_start_s": self.deadtime_start_s,
            "last_request": self.last_request,
            "automatic": self.automatic, "interruptions": list(self.interruptions),
            "response_confirmed": self.response_confirmed, "responses": self.responses,
            "heating_rate": self.heating_rate,
        }
        if self.in_force is not None:
            saved.update(in_force=dict(self.in_force), corrected=list(self.corrected), decision_a=self.decision_a)
        return saved

    def load(self, saved: object, legacy: object = None) -> None:
        """Restore what ``save`` wrote. Without it, the end time of a calibration saved by the former format
        (``legacy``, the old ``cal_state`` block) is kept; a calibration it held in progress is not resumed."""
        self.clear()
        self.result = None
        self.last_end_wall = None
        self.last_request = None
        if not isinstance(saved, dict):
            if isinstance(legacy, dict):
                self.last_end_wall = normalize_wall_timestamp(legacy.get("last_calibration_time"))
            return
        self.last_end_wall = normalize_wall_timestamp(saved.get("last_end_wall"))
        result = saved.get("result")
        self.result = result if result in _RESULTS else None
        request = saved.get("last_request")
        self.last_request = request if request in _REQUESTS else None
        pulses = saved.get("pulses")
        self.pulses = pulses if isinstance(pulses, int) and not isinstance(pulses, bool) and pulses >= 0 else 0
        self.mode = saved["mode"] if isinstance(saved.get("mode"), str) else None
        self.automatic = saved.get("automatic") is True
        for item in saved.get("interruptions") if isinstance(saved.get("interruptions"), list) else []:
            wall = normalize_wall_timestamp(item.get("wall")) if isinstance(item, dict) else None
            if wall is not None and isinstance(item.get("reason"), str):
                self.interruptions.append({"reason": item["reason"], "wall": wall})
        self.deadtime_start_s = _seconds(saved.get("deadtime_start_s"))
        confirmed, responses = saved.get("response_confirmed"), saved.get("responses")
        self.response_confirmed = confirmed if isinstance(confirmed, bool) else None
        self.responses = responses if isinstance(responses, int) and not isinstance(responses, bool) and responses >= 0 else None
        self.heating_rate = saved["heating_rate"] if saved.get("heating_rate") in _HEATING_RATE else None
        in_force = saved.get("in_force")
        if isinstance(in_force, dict) and all(_seconds(in_force.get(q)) is not None for q in ("a", "b", "lag_s")):
            self.in_force = {q: float(in_force[q]) for q in ("a", "b", "lag_s")}
            corrected = saved.get("corrected")
            self.corrected = [q for q in QUANTITIES if isinstance(corrected, list) and q in corrected]
            decision = saved.get("decision_a")
            self.decision_a = decision if decision in _DECISIONS else None
        if saved.get("in_progress") is not True:
            if self.result == RESULT_IN_PROGRESS:
                self.result = RESULT_CANCELLED
            return
        self.in_progress = True
        self.result = RESULT_IN_PROGRESS
        self.start_s = wall_to_monotonic_ts(saved.get("start_wall"))

    # -- published summary -------------------------------------------------------------------------------------
    def public(self, step: str, reading: dict[str, Any] | None) -> dict[str, Any]:
        """Plain summary: ``step`` is the step of the calibration pulse in progress in words, ``reading`` the agreeing
        reading of the calibration (None before)."""
        b = None if reading is None else reading.get("b_per_min")
        in_force = self.in_force or {}
        return {
            "state": step if self.in_progress else "idle",
            "pulses_done": self.pulses,
            "result": self.result,
            "last_request": self.last_request,
            "last_time": None if self.last_end_wall is None else datetime.fromtimestamp(self.last_end_wall).isoformat(),
            "deadtime_start_s": None if self.deadtime_start_s is None else round(self.deadtime_start_s),
            "reading_a": None if reading is None else round(reading["a_per_min"], 5),
            "reading_b": None if b is None else round(b, 6),
            "reading_lag_s": None if reading is None else round(reading["lag_s"]),
            "in_force_a": None if not in_force else round(in_force["a"], 5),
            "in_force_b": None if not in_force else round(in_force["b"], 6),
            "in_force_lag_s": None if not in_force else round(in_force["lag_s"]),
            "corrected": [_WORDS[q] for q in self.corrected],
            "heating_rate_decision": self.decision_a,
            "response_confirmed": self.response_confirmed,
            "responses_read": self.responses,
            "heating_rate_reading": self.heating_rate,
            "automatic": self.automatic,
            "interruptions": self._public_interruptions(),
        }
