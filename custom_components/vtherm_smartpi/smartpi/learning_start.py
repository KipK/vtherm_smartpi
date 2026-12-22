"""Start of the learning from a blank state: the hysteresis bootstrap or the direct start.

The learning stage (``SmartPIPhase.HYSTERESIS``: the first model is not published) and the source of the command are
separate. The learning keeps its stage and everything keyed on it. ``learning_start`` selects the command of the stage:

- ``"bootstrap"``: the on/off hysteresis is the command during the learning stage. Its heating phases are measurement
  events like the pulses' (source ``bootstrap``): they are recorded and read, and two agreeing readings give starting
  values once the stage has ended. The lag of those readings is kept and published, not used: the anticipation horizon
  does not read it;
- ``"direct"``: the PI is the command from the first calculation, on the fallback gains until a heating rate is kept.
  Its model readers see no published model during the stage, so the feed-forward is zero. Measurement pulses
  (smartpi/measure_pulse.py; three at first, more while no values are kept or the response model is not published)
  replace the PI command for a short sequence that gives the learning a dead time after a start and a measurement
  event, and the readings of those events (smartpi/event_reading.py) keep a heating rate, a loss coefficient and an
  emitter lag that stand in for the first model. After the first three pulses of a mode, one more starts 20 hours at
  most after the end of the previous one. No pulse of the learning stage starts in the first ten minutes after a
  restart (the first calculations can carry a room temperature that is not the real one yet). The integral term of the
  regulator starts from zero at the calculation at which the learning stage ends.

A learning stage that has run ``LEARNING_STAGE_MAX_S`` in a mode without values kept by the readings (they never
agreed, or too few events could be read) stops waiting for them, whichever start mode (``stage_overdue``,
``learning.start.stage_limit``): its learning windows open without a response model, its pulses stop, and the a/b
windows end the stage with what they measure. So does a stage that keeps values but never gets a response model (every
fit of its events rejected, as on a slow emitter with several lags): there the model of the mode starts on the emitter
lag kept by the readings, the dead time assumed (``start readings``), and the windows open on it.

The values kept from the readings are given to the a/b estimator as starting values (smartpi/starting_values.py),
once per mode: with the direct start at the keep, which ends the stage; with the bootstrap start at the later of the
keep and the end of the stage.

The start mode acts on a blank start only. ``SmartPI`` is given the configured mode; a thermostat whose learning has
begun (a saved state with measurements, starting values, pulses or readings) keeps the mode that learning began with,
which is saved with it (a state saved without it began with the bootstrap), whatever is configured now. A learning
reset takes the configured mode again.

``LearningStart`` holds the pulses, the record of the measurement events and their reader, the calibration that
drives the pulses once the first model is published and applies its corrections (smartpi/calibration.py), and the few
calls ``SmartPI`` makes around them. It also tells the phase of the algorithm and what drives the command. It reads
the state it needs (phase, regulator, dead-time estimator, estimator) from the ``SmartPI`` it belongs to, and gives
its response model to the learning window. Times are monotonic seconds, as ``SmartPI.calculate`` reads them.
"""
from __future__ import annotations

import logging
import statistics
import time
from datetime import datetime
from typing import Any

from ..const import LEARNING_START_BOOTSTRAP, LEARNING_START_DIRECT, LEARNING_STARTS
from ..hvac_mode import VThermHvacMode_COOL, VThermHvacMode_HEAT
from .calibration import (
    CALIBRATION_START_OVER_C,
    DECISION_MOVING,
    DECISION_STANDS,
    HEATING_RATE_AGREE,
    HEATING_RATE_DISAGREE,
    HEATING_RATE_NOT_READ,
    REQUEST_PULSE_STARTED,
    REQUEST_STARTED,
    REQUEST_TAKEN_OVER,
    RESULT_AGREED,
    RESULT_CANCELLED,
    Calibration,
    confirming_measures,
    confirms,
    corrections,
    heating_rate_decision,
    pulse_limits,
)
from .auto_calibration import AutoCalibration
from .const import AB_MIN_SAMPLES_A, AB_MIN_SAMPLES_B, SmartPIPhase
from .event_reading import EventReader, ModelReader
from .feedforward import compute_ff_gain
from .measure_event import MODE_COOL, SOURCE_BOOTSTRAP, SOURCE_CALIBRATION, SOURCE_PULSE, SOURCE_REGULATION, MeasureRecord
from .measure_pulse import PULSE_MAX_COUNT, PULSE_RESTART_WAIT_S, STATE_HEAT, STATE_REST, MeasurePulse
from .pulse_timing import (
    REASON_LEARNING_BLOCKED, REASON_PULSE_RULES, CutLog, SetpointLog, pulse_window_s, quiet_window,
    start_obstacle,
)
from .response_model import SOURCE_START_READINGS, ResponseModel, seed_from_saved
from .timestamp_utils import monotonic_to_wall_ts

_LOGGER = logging.getLogger(__name__)

_PULSE_STEPS = {"idle": "none", "rest": "rest", "heat": "full power", "stop": "stop"}   # plain words of the state


# Plain values published while the direct start's learning stage runs (the bootstrap start keeps its own).
LEARNING_PULSES_STATE = "learning_pulses"        # state of the diagnostics sensor
LEARNING_PULSES_PHASE = "Learning"               # control.phase
LEARNING_PULSES_STAGE = "measurement pulses"     # learning.stage
LEARNING_PULSES_CONFIDENCE = "ab_learning"       # model.confidence

# A learning stage that has run this long in a mode without values kept by the readings, or with values kept and no
# response model, stops waiting for them: its learning windows open without a response model (or on the seed of the
# kept lag) and its measurement pulses stop (``stage_overdue``).
LEARNING_STAGE_MAX_S = 3.0 * 86400.0
STAGE_LIMIT_REASON = "no values kept in 3 days"   # learning.start.stage_limit
STAGE_LIMIT_NO_MODEL = "no response model in 3 days"   # learning.start.stage_limit, values kept


def learning_by_pulses(algo: Any) -> bool:
    """True while the first model is not published and the learning started direct: what is published then names the
    learning by measurement pulses, never the bootstrap or the hysteresis."""
    start = getattr(algo, "_start", None)
    return algo.phase == SmartPIPhase.HYSTERESIS and getattr(start, "direct", False) is True


def command_is_on_off(algo: Any) -> bool:
    """True while the command is applied as an on/off state (bootstrap hysteresis, measurement pulse).

    The learning stage alone does not tell: with the PI as command during the stage the command is not an on/off
    one (the algorithm's own property says so; an object without it keeps the stage).
    """
    return algo.phase == SmartPIPhase.HYSTERESIS and algo.command_is_on_off is not False


class LearningStart:
    """Start mode of the learning, the measurement pulses and their readings."""

    def __init__(self, learning_start: str = LEARNING_START_BOOTSTRAP, owner: Any = None, config: Any = None) -> None:
        if learning_start not in LEARNING_STARTS:
            raise ValueError(f"learning_start must be one of {LEARNING_STARTS} (got {learning_start!r})")
        self.configured = learning_start   # the option: what a blank start uses
        self.mode = learning_start         # the start of the learning in progress
        self._owner = owner
        self.pulse = MeasurePulse()
        self.record = MeasureRecord()
        self.reading = EventReader(self.record)
        # The response model (smartpi/response_model.py), fed by its reader of every event; the a/b learning reads it.
        self.model = ResponseModel()
        self.model_reading = ModelReader(self.model)
        self.model_reading.set_position(getattr(config, "latitude", None), getattr(config, "longitude", None))
        self.calibration = Calibration()
        self.setpoints = SetpointLog()   # changes of the setpoint and of the mode (smartpi/pulse_timing.py)
        self.cuts = CutLog()             # periods when the heating was unavailable (smartpi/pulse_timing.py)
        self.auto = AutoCalibration()    # the calibration SmartPI asks for while the response model is not confirmed
        self._pi_stage_seen = False      # a learning stage driven by the PI has been seen
        self._integral_zeroed = False    # the integral term was set to zero for this blank start
        self.recovering = False          # after a calibration pulse, until the room reaches the setpoint
        self._calibration_pulse_seen = False
        self._start_obstacle: str | None = None   # what held the pulse of the calibration back at this calculation
        self.waiting_reason: str | None = None    # why the calibration waits, as last evaluated (not saved)
        self._waits = [0, 0]             # calculations a calibration waited: room past the start window, other (not saved)
        self._restart_pending = False    # a saved state was loaded: the first calculation anchors the restart wait
        self._restart_s: float | None = None   # time of the first calculation after the load of a saved state
        if owner is not None:
            events = owner.learn_win.events
            events.source = self.event_source
            events.requested = self.event_requested
            events.record, events.reader = self.record, self.reading
            events.model_reader = self.model_reading
            owner.learn_win.response_model = self.model
            owner.learn_win.stage_overdue = self.stage_overdue

    @property
    def direct(self) -> bool:
        """True when the PI, not the hysteresis, is the command during the learning stage."""
        return self.mode == LEARNING_START_DIRECT

    def _use(self, mode: str) -> None:
        """Take ``mode`` as the start of the learning in progress."""
        self.mode = mode
        self._owner.dt_est.direct = self.direct

    def reset(self) -> None:
        """Blank start: the configured start, the pulses are available again, the kept values and the response model are
        dropped, a calibration in progress is cancelled."""
        self._use(self.configured)
        self.cancel_calibration(report=False)
        self.auto.reset()
        self.pulse.reset()
        self.reading.reset()
        self.model_reading.reset()
        self.model.reset()
        self._pi_stage_seen = False
        self._integral_zeroed = False
        self.recovering = self._calibration_pulse_seen = False

    # -- the learning stage ------------------------------------------------------------------------------------
    def b_waiting(self, estimator: Any) -> bool:
        """Whether the learning stage still waits for ``b``. With the direct start ``b`` is usable when a starting
        value stands or the learning's own time constant has been reliable; otherwise when ``b`` has its first
        measurements or a value corrected by a calibration stands."""
        if self.direct:
            return not estimator.usable_b
        return len(estimator.b_meas_hist) < AB_MIN_SAMPLES_B and estimator.start.standing("b") is not True

    def stage_waiting(self, estimator: Any) -> bool:
        """True while the first model is not published: ``a`` has no measurements nor starting value, ``b`` is awaited,
        or the first publication of ``a`` waits for the delivered power model."""
        no_a = not estimator.usable_a
        return (no_a and len(estimator.a_meas_hist) < AB_MIN_SAMPLES_A) or self.b_waiting(estimator) or (
            no_a and not estimator.a_model_ready)

    @property
    def phase(self) -> SmartPIPhase:
        """Phase of the algorithm: the learning stage until the first model is published, else the calibration while
        one of its pulses commands the output, else the stable phase."""
        if self.stage_waiting(self._owner.est):
            return SmartPIPhase.HYSTERESIS
        return SmartPIPhase.CALIBRATION if self.pulse.for_calibration else SmartPIPhase.STABLE

    @property
    def learning_stage(self) -> bool:
        """True while the first model is not published."""
        return self._owner.phase == SmartPIPhase.HYSTERESIS

    @property
    def command_is_hysteresis(self) -> bool:
        """True when the command is the on/off hysteresis (the learning stage with the bootstrap start)."""
        return self.learning_stage and not self.direct

    @property
    def command_is_on_off(self) -> bool:
        """True when the command is applied as an on/off state: the hysteresis or a measurement pulse."""
        return self.command_is_hysteresis or self.pulse.active

    def pre_model_a(self, hvac_mode: object) -> float | None:
        """Heating rate (C/min at full power) of the gains of the learning stage: the kept value of the readings,
        None before values are kept and with the bootstrap start."""
        return self.reading.kept_a_per_min(hvac_mode) if self.direct and self.learning_stage else None

    def kept_lag_s(self, hvac_mode: object) -> float | None:
        """Emitter lag kept from the readings in ``hvac_mode`` (anticipation horizon while the response model of the mode
        is not published), None when none is kept and with the bootstrap start, whose kept lag is published only."""
        return self.reading.kept_lag_s(hvac_mode) if self.direct else None

    def stage_overdue(self, hvac_mode: object) -> bool:
        """True when the learning stage of ``hvac_mode`` has run ``LEARNING_STAGE_MAX_S`` without values kept by the
        readings (the stage clock of smartpi/auto_calibration.py, saved): the readings of its events never agreed, or
        too few events could be read; or with values kept and no fitted response model: every fit of its events was
        rejected. The stage then hands over to the a/b windows with what exists: they open without a response model (on
        the applied power, as a model-less learning does), or on the seed of the kept lag when values are kept
        (``_seed_from_readings``); the measurement pulses of the stage stop (a pulse the user asks for still starts),
        and once the stage ends with a response model that is not confirmed the automatic calibration of the mode is
        asked for. Any start mode."""
        staged = self.auto.staged.get(str(hvac_mode))
        return staged is not None and self.learning_stage and time.time() - staged >= LEARNING_STAGE_MAX_S

    def _blocked(self) -> bool:
        """True while the learning is blocked (smartpi/learning_block.py)."""
        return getattr(getattr(self._owner, "learning_block", None), "blocked", False) is True

    def hand_over(self, estimator: Any, hvac_mode: object) -> None:
        """Give the kept values of ``hvac_mode`` to the estimator as starting values, once per mode and blank start: ``a``
        of the two agreeing readings, and ``b`` with the first hand-over. With the bootstrap start they wait for the end
        of the learning stage; they wait too while the learning is blocked. A state saved with kept values and no
        starting values hands them over at its load, unless it was saved with the learning paused."""
        kept = self.reading.kept_for(hvac_mode)
        if kept is None or estimator.start.handed_for(kept["mode"]) or (not self.direct and self.learning_stage) or (
                self._blocked()):
            return
        sign = -1.0 if kept["mode"] == MODE_COOL else 1.0
        estimator.give_starting_values(kept["a_per_min"], kept.get("b_per_min"), kept["mode"], sign)

    def measures_start(self) -> bool:
        """True while a start is made by a measurement pulse or by the hysteresis, not by the regulation."""
        return self.pulse.active or self._owner.command_is_hysteresis

    def event_source(self) -> str:
        """What drives the command at the start of a measurement event (read by the event detector). A pulse drives it
        during its heating step only: power seen in its rest step (the tail of the command before the pulse) is not the
        pulse's heating."""
        owner = self._owner
        if self.pulse.active:
            if self.pulse.state != STATE_HEAT:
                return SOURCE_REGULATION
            return SOURCE_CALIBRATION if self.pulse.for_calibration else SOURCE_PULSE
        if owner.command_is_hysteresis:
            return SOURCE_BOOTSTRAP
        return SOURCE_REGULATION

    def event_requested(self) -> bool:
        """True when the pulse that drives the command at the start of a measurement event was asked for by the user: a
        pulse of a requested calibration (an automatic one the user took over included) or the pulse the service
        starts in the learning stage. Their events are read by the response model whatever the daylight."""
        if not self.pulse.active:
            return False
        if self.pulse.for_calibration:
            return not self.calibration.automatic
        return self.pulse.forced_in_progress

    @property
    def output(self) -> float | None:
        """Command of the measurement pulse in progress (0 or 1), None outside a pulse."""
        return self.pulse.output

    def note_receipt(self, receipt: Any, valve: bool, power: float = 1.0) -> None:
        """An applied-command receipt: for a switch, the cycle it starts goes to the record, which then holds the real on
        and off edges of the emitter (on at ``power``, the power at full command) instead of the cycle fraction held over
        the cycle. A valve keeps the applied fraction, and so does a scheduler without receipts (the record then gets the
        power the detector observed)."""
        start = getattr(receipt, "cycle_start_monotonic", None)
        if not valve and start is not None:
            for record in (self.record, self.model_reading.record):
                record.note_cycle(start, float(receipt.on_time_sec), float(receipt.cycle_duration_sec), power)

    def forget_cycles(self) -> None:
        """The heating-unavailable entity changes (smartpi/learning_block.py): the noted switch cycles hold the power of
        the other state; the records take the power they are fed until the next receipt."""
        for record in (self.record, self.model_reading.record):
            record.forget_cycles()

    # -- per calculation ---------------------------------------------------------------------------------------
    def begin(self, hvac_mode: object, target: float | None = None) -> None:
        """First call of a calculation: the change of mode and the setpoint log."""
        self.setpoints.note(time.time(), target, hvac_mode)
        self.reading.begin(hvac_mode)
        self.model_reading.begin(hvac_mode)
        self.zero_integral()

    def advance(self, now: float, target: float, temp: float, hvac_mode: object, previous_command: float) -> None:
        """Advance the calibration and the measurement pulse (command of the pulse before the PI: direct start or
        calibration), then the readings of the events. A calibration whose end has come during its pulse ends at the
        calculation where the pulse ends. While a calibration is in progress the estimator takes no ``a`` measure. While
        the learning is blocked no pulse is advanced (none starts)."""
        owner = self._owner
        learning_stage = self.learning_stage
        cal = self.calibration
        if self._restart_pending:
            self._restart_pending, self._restart_s = False, now
        self._auto_calibrate(hvac_mode, learning_stage)
        if cal.in_progress:
            self._follow_calibration(now, hvac_mode, learning_stage, temp)
        calibrating = cal.in_progress
        blocked = self._blocked()
        self._start_obstacle = None
        if (self.direct or calibrating) and not blocked:
            overdue = self.stage_overdue(hvac_mode)   # the stage wants no more pulses
            heated = self.pulse.calibration_heated
            self.pulse.update(
                now, target, temp, hvac_mode,
                cooling=hvac_mode == VThermHvacMode_COOL,
                heat_or_cool=hvac_mode in (VThermHvacMode_HEAT, VThermHvacMode_COOL),
                learning_stage=learning_stage,
                model_known=overdue or owner.learn_win.model(hvac_mode) is not None,
                dt_est=owner.dt_est,
                history=owner.learn_win.temperatures.raw,
                previous_command=previous_command,
                delivering=getattr(getattr(owner, "learning_block", None), "heating_unavailable", False) is not True,
                readings_pending=not overdue and self.reading.wants_pulses(hvac_mode),
                calibration=calibrating,
                start_allowed=(calibrating or not self._restart_waiting(now))
                and self._start_allowed(hvac_mode, learning_stage, calibrating),
                calibration_pulses_left=self._calibration_pulses_left(calibrating),
                event_stage=owner.learn_win.events.phase_stage(str(hvac_mode)),
                limits=pulse_limits(
                    owner.learn_win.model(hvac_mode), hvac_mode, owner.anticipation_horizon(hvac_mode).seconds,
                    owner.learn_win.temperatures.raw,
                ) if calibrating else None,
            )
            self._note_interruptions()
            if calibrating and self.pulse.calibration_heated > heated:
                cal.pulses += 1   # a calibration pulse counts once it heats
            if calibrating and self._calibration_pulse_seen and not self.pulse.for_calibration:
                self._follow_calibration(now, hvac_mode, learning_stage, temp)   # its pulse ended: it may end now
        if cal.in_progress:
            self.waiting_reason = self._wait_reason(blocked, self._calibration_pulses_left(True))
            if self.waiting_reason is not None:
                self._note_waiting(self.waiting_reason == REASON_PULSE_RULES, target, temp, hvac_mode)
        self._follow_recovery(target, temp, hvac_mode)
        owner.est.calibrating = cal.in_progress
        self.reading.step(now, owner.learn_win.events.phase_start)
        self._step_model(now, hvac_mode)
        self.hand_over(owner.est, hvac_mode)
        self.record.enabled = self.reading.wants_record(learning_stage, hvac_mode) or cal.in_progress
        if not self.record.enabled:
            self.record.clear()
        self.zero_integral()

    # -- when a pulse may start ----------------------------------------------------------------------------------
    def _lag_s(self, hvac_mode: object) -> float | None:
        """Emitter lag in force in ``hvac_mode``: the anticipation horizon (0 when unknown)."""
        return self._owner.anticipation_horizon(hvac_mode).seconds

    def _restart_waiting(self, now: float) -> bool:
        """True during ``PULSE_RESTART_WAIT_S`` after the first calculation that follows the load of a saved state. The
        first calculations after a restart can carry a room temperature that is not the real one yet, and a pulse
        must not start on it. A blank start (no saved state) has no wait. The pulses of a calibration do not wait."""
        return self._restart_s is not None and now - self._restart_s < PULSE_RESTART_WAIT_S

    def _start_allowed(self, hvac_mode: object, learning_stage: bool, calibrating: bool) -> bool:
        """Whether a pulse may start now (smartpi/pulse_timing.py): the pulses of every calibration wait while a heating
        cut is expected during their window, those of an automatic calibration also wait for the quiet window with the
        two-day history. The first ``PULSE_MAX_COUNT`` pulses of the learning stage of a mode have no timing rule, nor
        has the one the user asked for; the later ones wait for the quiet window (without the history) when the home
        position is known. A heating cut does not hold back a pulse of the learning stage: its event stays one event
        and its dead time is measured from the return of the heat (smartpi/measure_event.py, smartpi/measure_pulse.py),
        and a burner that cuts every few minutes would hold it back for good."""
        if self.pulse.active:
            return True
        wall, lag = time.time(), self._lag_s(hvac_mode)
        if not calibrating:
            position = self.model_reading.position
            if self.pulse.forced or self.pulse.count_for(hvac_mode) < PULSE_MAX_COUNT:
                return True
            return position is None or quiet_window(wall, position, self.setpoints, lag)
        self._start_obstacle = start_obstacle(
            wall, self.model_reading.position, self.setpoints, self.cuts, lag, quiet=self.calibration.automatic)
        return self._start_obstacle is None

    def _calibration_pulses_left(self, calibrating: bool) -> bool:
        """True when a calibration pulse may still start: the pulses are not at their maximum and, in a calibration, its
        response is not confirmed."""
        return self.calibration.pulses < PULSE_MAX_COUNT and not (calibrating and self._calibration_confirmed())

    def _wait_reason(self, blocked: bool, pulses_left: bool = True) -> str | None:
        """Why the calibration in progress waits at this calculation, in plain words: None while its pulse runs or when
        no pulse is left to start (it only waits for its readings), else the learning block, the condition
        ``_start_allowed`` found failing (smartpi/pulse_timing.py ``start_obstacle``), or the start rules of the pulse
        itself."""
        if self.pulse.active and self.pulse.for_calibration:
            return None
        if blocked:
            return REASON_LEARNING_BLOCKED
        if not pulses_left:
            return None
        return self._start_obstacle or REASON_PULSE_RULES

    def _seed_from_readings(self, hvac_mode: object) -> None:
        """A stage over its limit with values kept and no response model: the model of the mode starts on the emitter
        lag S kept by the readings, theta = tau_e = S / 2 (smartpi/response_model.py), so that its a/b windows open
        with the settling and the delivered power of that lag rather than on the applied power."""
        if not self.stage_overdue(hvac_mode) or self.model.values(hvac_mode) is not None:
            return
        lag = self.reading.kept_lag_s(hvac_mode)
        if lag is not None and lag > 0.0:
            self.model.seed(str(hvac_mode), lag / 2.0, lag / 2.0, SOURCE_START_READINGS)

    def _auto_calibrate(self, hvac_mode: object, learning_stage: bool) -> None:
        """Ask for the calibration of the mode when its response model is not confirmed (smartpi/auto_calibration.py):
        the same request, with the same refusals, as the service; the quiet window, with the two-day history, and no
        heating cut expected decide the moment. Nothing without a known home position. The wait for the quiet window
        alone, and a due calibration without a home position, are noted for the notice to the user (``take_notice``)."""
        if hvac_mode not in (VThermHvacMode_HEAT, VThermHvacMode_COOL):
            return
        mode, wall, cal = str(hvac_mode), time.time(), self.calibration
        self.auto.observe(wall, mode, self.model.carried(mode), self.model.confirmed(mode), learning_stage)
        self.auto.observe_stage(
            wall, mode, learning_stage, self.reading.kept_for(hvac_mode) is not None,
            self.model.values(mode) is not None and not self.model.from_readings(mode),
        )
        self._seed_from_readings(hvac_mode)
        position = self.model_reading.position
        held = (learning_stage or self._blocked() or cal.in_progress or cal.too_soon()
                or getattr(self._owner, "_last_restart_reason", None) == "off" or not self.auto.due(wall, mode))
        if position is None:
            if not held:
                self.auto.note_no_position(mode)
            return
        if held:
            self.auto.note_wait(wall, mode, False)
            return
        obstacle = start_obstacle(wall, position, self.setpoints, self.cuts, self._lag_s(hvac_mode))
        if obstacle is None and self.request_calibration(self.phase, True, automatic=True):
            self.auto.started(wall, mode)
        else:
            self.auto.note_wait(wall, mode, True, obstacle)

    def take_notice(self) -> dict[str, Any] | None:
        """The notice that the automatic calibration cannot start, once (smartpi/calibration_report.py sends it): the
        mode, the kind (``NOTICE_NO_NIGHT``, ``NOTICE_HEATING_CUT`` or ``NOTICE_NO_POSITION``), the days waited and
        ``duration_s``, the time a pulse keeps the setpoint busy."""
        notice = self.auto.take_notice()
        if notice is None:
            return None
        mode, kind = notice
        return {"mode": mode, "notice": kind, "waited_days": round(self.auto.waited.get(mode, 0.0) / 86400.0),
                "duration_s": pulse_window_s(self._lag_s(mode))}

    def _note_interruptions(self) -> None:
        """Give the interruptions of calibration pulses to the calibration in progress (its end report lists them)."""
        for reason, wall in self.pulse.take_interruptions():
            if self.calibration.in_progress:
                self.calibration.note_interruption(reason, wall)

    def take_report(self) -> dict[str, Any] | None:
        """End report of the calibration that has just ended, once: result, automatic, interruptions (plain words and
        time), the calibration mode, its pulses, whether its response is confirmed, the responses the model took and
        the outcome of each of its events, the agreement of its heating-rate readings, ``retry`` (an automatic
        calibration will be asked for again), ``room_past_setpoint`` (most of its wait was due to the room past the start
        window of a pulse) and ``duration_s``, the time a pulse keeps the setpoint busy
        (smartpi/calibration_report.py sends it)."""
        report = self.calibration.take_report()
        if report is not None:
            mode = report["mode"] or self._owner.est.model_hvac_mode
            report["duration_s"] = pulse_window_s(self._lag_s(mode))
            report["waiting_reason"] = self.waiting_reason
            self.waiting_reason = None
            report["room_past_setpoint"] = self._waits[0] > self._waits[1]
            report["outcomes"] = self.model.calibration_outcomes
            report["retry"] = (not report["response_confirmed"] and self.model_reading.position is not None
                               and self.auto.retry_left(None if mode is None else str(mode)))
        return report

    def _step_model(self, now: float, hvac_mode: object) -> None:
        """The readings of the response model: what tells whether SmartPI is in control, the published ``b``."""
        owner, est = self._owner, self._owner.est
        block = getattr(owner, "learning_block", None)
        excluded = getattr(owner.restart, "excluded_vt", None) or getattr(block, "exclusion", None) or (
            "safety mode" if getattr(owner, "vt_safety_override", False) is True else None)
        self.model_reading.note_control(now, excluded, float(est.b) if getattr(est, "usable_b", False) is True else None)
        self.model_reading.step(now, owner.learn_win.events.phase_start)

    # -- the calibration -----------------------------------------------------------------------------------------
    @property
    def _name(self) -> str:
        return str(getattr(self._owner, "_name", ""))

    def scale_a(self, factor: float, mode: str) -> None:
        """The power of the command changes its unit: the heating rates of ``mode`` that the readings and the calibration
        hold are expressed in a unit ``factor`` times larger, and the readings in progress end with the record of the
        power they were taken on."""
        self.calibration.scale_a(factor, mode)
        self.reading.scale_a(factor, mode)
        self.model_reading.scale_a(factor, mode)

    def cancel_calibration(self, report: bool = True) -> None:
        """Cancel a calibration in progress (learning reset or learning blocked); a reset gives no end report."""
        if self.calibration.in_progress:
            self.calibration.finish(RESULT_CANCELLED, report)
        if not report:
            self.waiting_reason = None   # no end report takes it

    def block(self, now: float, reason: str, cancel: bool) -> None:
        """The learning becomes blocked (smartpi/learning_block.py; ``reason`` in plain words): the pulse in progress ends
        and the readings in progress end without result. A calibration in progress is cancelled when ``cancel`` (the
        pause of the service), else it waits for the end of the block, and a pulse or a reading cut short is given back
        to it."""
        lost = int(self.pulse.interrupt(now, reason, reason))
        self._note_interruptions()
        if cancel:
            self.cancel_calibration()
        lost += self.reading.block(now, reason)
        self.model_reading.block(now, reason)
        self.calibration.give_back(lost)

    def request_calibration(self, phase: SmartPIPhase, learning_enabled: bool, automatic: bool = False) -> bool:
        """A calibration is requested (smartpi/calibration.py ``Calibration.request``: refused, ignored or started;
        the thermostat is off when its last calculation saw it off by the user, not by a window). True when a
        calibration starts."""
        off = getattr(self._owner, "_last_restart_reason", None) == "off"
        if phase == SmartPIPhase.HYSTERESIS and self.direct:
            return self._request_pulse(learning_enabled, off)
        reason = self.calibration.request(phase == SmartPIPhase.HYSTERESIS, learning_enabled, off, automatic)
        if reason != REQUEST_STARTED:
            _LOGGER.info("%s - Calibration request %s", self._name, reason)
            return reason == REQUEST_TAKEN_OVER
        self.waiting_reason = None   # the reason of a previous calibration is not this one's
        self._waits = [0, 0]
        self.reading.start_calibration(time.monotonic())
        self.model.start_calibration()
        _LOGGER.info("%s - Calibration started%s", self._name, " automatically" if automatic else "")
        return True

    def _request_pulse(self, learning_enabled: bool, off: bool) -> bool:
        """A request during the learning stage of the direct start: one measurement pulse of the learning stage, counted
        with the others, starts as soon as the room is in the start window of a calibration pulse. It is refused once the
        readings have kept values in the mode and its response model is published: the learning has nothing left to
        measure. True when asked."""
        mode = self._owner.est.model_hvac_mode
        nothing_left = self.reading.kept_for(mode) is not None and self._owner.learn_win.model(mode) is not None
        reason = self.calibration.request_pulse(
            learning_enabled, off, self.pulse.active or self.pulse.forced, nothing_left)
        if reason != REQUEST_PULSE_STARTED:
            _LOGGER.info("%s - Calibration request %s", self._name, reason)
            return False
        self.pulse.force(mode)
        _LOGGER.info("%s - Measurement pulse asked for", self._name)
        return True

    def follow_calibration(
        self, now: float, hvac_mode: object, temp: float | None = None, target: float | None = None,
    ) -> None:
        """End check of a calibration in progress on a calculation that does not advance the pulses (guard cut)."""
        if self.calibration.in_progress:
            self._follow_calibration(now, hvac_mode, self.learning_stage, temp)
        if self.calibration.in_progress and not self.pulse.active and temp is not None and target is not None:
            self._note_waiting(True, target, temp, hvac_mode)

    def _note_waiting(self, room_rules: bool, target: float, temp: float, hvac_mode: object) -> None:
        """Count a calculation on which the calibration waited, for its end report: held back by the room past the start
        window of a pulse (``room_rules``: nothing but the start rules of the pulse holds it back), or otherwise."""
        over = target - temp if hvac_mode == VThermHvacMode_COOL else temp - target
        self._waits[0 if room_rules and over > CALIBRATION_START_OVER_C + 1e-9 else 1] += 1

    def _follow_recovery(self, target: float, temp: float, hvac_mode: object) -> None:
        """After each calibration pulse the integral is held until the room reaches the setpoint (``recovering``)."""
        if self._calibration_pulse_seen and not self.pulse.for_calibration:
            self.recovering = True
        self._calibration_pulse_seen = self.pulse.for_calibration
        if self.recovering and (temp - target if hvac_mode == VThermHvacMode_COOL else target - temp) <= 0.0:
            self.recovering = False

    def _calibration_confirmed(self) -> bool:
        """Whether two events of the calibration in progress confirm each other in the response model."""
        cal = self.calibration
        return self.model.calibration_confirmed(cal.mode or self._owner.est.model_hvac_mode)

    def _follow_calibration(self, now: float, hvac_mode: object, learning_stage: bool, temp: float | None) -> None:
        """Note the dead time measured by a calibration pulse and what the calibration has measured, then end the
        calibration when its end has come. Once its response is confirmed, a pulse in its rest hands back and no other
        starts; before that, the end also waits for the response readings of its pulses, which may still confirm it. A cancellation ends its pulse at once; any other end first ends the pulse in progress cleanly: a pulse
        in its rest hands back at once, one heating goes to its stop step, one in its stop step goes on, and the
        calibration ends at the calculation where that pulse ends."""
        cal = self.calibration
        cal.note_deadtimes(self._owner.dt_est, hvac_mode, self.pulse.for_calibration)
        mode = cal.mode or self._owner.est.model_hvac_mode
        confirmed = self.model.calibration_confirmed(mode)
        reading = self.reading.calibration_reading(mode)
        heating_rate = HEATING_RATE_AGREE if reading is not None else (
            HEATING_RATE_DISAGREE if self.reading.calibration_complete(mode) >= 2 else HEATING_RATE_NOT_READ)
        cal.progress(confirmed, self.model.calibration_responses, heating_rate)
        if confirmed and self.pulse.for_calibration and self.pulse.state == STATE_REST:
            self.pulse.interrupt(now, "calibration ended")
        waiting = self.reading.calibration_in_progress
        if not confirmed:   # the response of the last pulse may still confirm it
            waiting = waiting or self.model_reading.calibration_in_progress
        result = cal.check(
            now, hvac_mode, learning_stage, pulse_active=self.pulse.for_calibration,
            readings_waiting=waiting, confirmed=confirmed, max_pulses=PULSE_MAX_COUNT,
        )
        if result is None:
            return
        if self.pulse.for_calibration:
            if result == RESULT_CANCELLED or self.pulse.state == STATE_REST:
                changed = result == RESULT_CANCELLED and cal.mode is not None and cal.mode != str(hvac_mode)
                self.pulse.interrupt(now, "calibration ended", "mode change" if changed else None)
            else:
                if self.pulse.state == STATE_HEAT:
                    self.pulse.stop_heating(now, "calibration ended", temp)
                return
        self._note_interruptions()
        self.reading.end_calibration(now)
        reading = self.reading.calibration_reading(cal.mode)
        if result != RESULT_CANCELLED and reading is not None:
            self._correct(reading, cal.mode)
        cal.finish(result)
        _LOGGER.info("%s - Calibration ended: %s (corrected: %s)", self._name, result, ", ".join(cal.corrected) or "none")

    def _correct(self, reading: dict[str, Any], mode: str) -> None:
        """Compare the agreeing reading with the values in force in ``mode`` and apply the corrections (rules in
        smartpi/calibration.py: the heating rate only as ``heating_rate_decision`` says, from the learning's own
        measures). The step of the learned holding power is moved into the integral at the next regulation calculation
        (a change of Kp is not moved into it), and the feed-forward ramp keeps its count."""
        owner, est, cal = self._owner, self._owner.est, self.calibration
        in_force = {"a": abs(est.a), "b": est.b, "lag_s": owner.anticipation_horizon(mode).seconds}
        wanted = corrections(reading, in_force)
        reading_a = float(reading["a_per_min"])
        candidates = [c for c in est.a_drift.drift_buffer if confirms(c.value, reading_a)]
        confirming = confirming_measures(est.a_meas_hist, [c.value for c in candidates], reading_a)
        cal.decision_a = heating_rate_decision(
            "a" in wanted, bool(est.a_meas_hist) or bool(est.a_drift.drift_buffer), est.learn_ok_count_a > 0,
            len(confirming))
        cal.in_force = in_force
        k_ff, ramp = compute_ff_gain(est, mode, owner._tau_reliable), est.ramp_count
        sign = -1.0 if mode == MODE_COOL else 1.0
        done = []
        if "b" in wanted and est.correct_b(float(reading["b_per_min"]), sign):
            done.append("b")
        if cal.decision_a == DECISION_STANDS:
            est.correct_a(mode, reading_a)
            done.append("a")
        elif cal.decision_a == DECISION_MOVING:
            est.confirm_a(mode, statistics.median(confirming), candidates, lambda value: confirms(value, reading_a))
        if not done and cal.decision_a != DECISION_MOVING:
            return
        est.start.latch(ramp)
        owner._ff_step.note(k_ff)
        cal.corrected = [q for q in ("a", "b") if q in done]

    def interrupt(self, now: float, reason: str) -> None:
        """The thermostat stops (off, window, shedding): the pulse and the readings in progress end; a calibration pulse
        or reading cut short is given back to its calibration."""
        lost = int(self.pulse.interrupt(now, reason))
        self._note_interruptions()
        lost += self.reading.interrupt(now, reason)
        self.model_reading.interrupt(now, reason)
        self.calibration.give_back(lost)

    def zero_integral(self) -> None:
        """Set the integral term to zero, once per blank start, at the calculation at which a learning stage driven
        by the PI ends. Never with the bootstrap start, after a restart of a learned model or on later gain
        changes; a learning reset makes it available again. Called at every point of a calculation where the stage
        may end, so that the zero is applied at the calculation of the end."""
        if not self.direct or self._integral_zeroed:
            return
        if self.learning_stage:
            self._pi_stage_seen = True
        elif self._pi_stage_seen:
            self._pi_stage_seen = False
            self._integral_zeroed = True
            self._owner.ctl.integral = 0.0

    # -- published summary -------------------------------------------------------------------------------------
    def public(self) -> dict[str, Any]:
        """Plain summary of the start for the published diagnostics, for the mode the model is in: the start of the
        learning in progress, the pulses done and the state of the one in progress, and the values kept from the
        readings. Internal codes become plain words here."""
        mode = self._owner.est.model_hvac_mode
        kept = self.reading.kept_for(mode)
        at = None if kept is None or kept["at_s"] is None else monotonic_to_wall_ts(kept["at_s"])
        b = None if kept is None else kept.get("b_per_min")
        return {
            "mode": self.mode,
            "pulses_done": self.pulse.count_for(mode) if mode is not None else self.pulse.count,
            "pulse": "none" if self.pulse.for_calibration else _PULSE_STEPS.get(self.pulse.state, "none"),
            "values_kept": kept is not None,
            "values_kept_at": None if at is None else datetime.fromtimestamp(at).isoformat(),
            "kept_a": None if kept is None else round(kept["a_per_min"], 5),
            "kept_b": None if b is None else round(b, 6),
            "kept_lag_s": None if kept is None else round(kept["lag_s"]),
            "stage_limit": None if mode is None or not self.stage_overdue(mode)
            else STAGE_LIMIT_REASON if kept is None else STAGE_LIMIT_NO_MODEL,
        }

    def calibration_public(self) -> dict[str, Any]:
        """Plain summary of the calibration: its state (the step of its pulse in progress in words, "waiting" between
        pulses, "idle" without calibration), its pulses, result, dead time and agreeing reading."""
        cal = self.calibration
        step = _PULSE_STEPS.get(self.pulse.state, "none") if self.pulse.for_calibration else "waiting"
        public = cal.public(step, self.reading.calibration_reading(cal.mode or self._owner.est.model_hvac_mode))
        public["automatic_status"] = self.auto.status(
            time.time(), cal.in_progress and cal.automatic, self.model_reading.position is not None)
        public["waiting_reason"] = self.waiting_reason if cal.in_progress else None
        return public

    # -- persistence -------------------------------------------------------------------------------------------
    def save(self, now: float) -> dict[str, Any]:
        """The start of the learning when it is the direct one (a state without it began with the bootstrap), the
        pulses started (a pulse in progress is saved as ended by the restart), the calibration, the record of the events
        and the readings with their kept values, and the response model with its readings and record."""
        state: dict[str, Any] = {"learning_start": self.mode} if self.direct else {}   # no key: the bootstrap
        pulse = self.pulse.save(now)
        if pulse is not None:
            state["measure_pulse"] = pulse
        calibration = self.calibration.save()
        if calibration is not None:
            state["calibration"] = calibration
        reading = self.reading.save()
        if reading is not None:
            state["event_reading"] = reading
        record = self.record.save()
        if record is not None:
            state["measure_events"] = record
        # always saved: a state without it is one of an earlier version, whose model is seeded at its load
        for key, saved in (("setpoint_log", self.setpoints.save()), ("heating_cut_log", self.cuts.save()),
                           ("auto_calibration", self.auto.save())):
            if saved is not None:
                state[key] = saved
        state["response_state"] = {"model": self.model.save(), "reading": self.model_reading.save(),
                                   "record": self.model_reading.record.save()}
        return state

    def _begun(self, state: dict[str, Any]) -> bool:
        """True when the learning of a saved state has begun: measurements, starting values, pulses or readings."""
        est = self._owner.est
        return bool(
            est.a_meas_hist or est.b_meas_hist or est.learn_ok_count or est.start.handed
            or state.get("measure_pulse") or state.get("event_reading") or state.get("pulse_reading")
        )

    def load(self, state: dict[str, Any]) -> None:
        """Restore what ``save`` wrote. A learning that has begun goes on with the start it began with, a blank one takes
        the configured start. A calibration saved by the former format (``cal_state``) is not resumed."""
        saved = state.get("learning_start")
        if not self._begun(state):
            self._use(self.configured)
        else:
            self._use(saved if saved in LEARNING_STARTS else LEARNING_START_BOOTSTRAP)
        self._pi_stage_seen = False
        self._integral_zeroed = False
        self._restart_pending, self._restart_s = True, None
        self.pulse.load(state.get("measure_pulse"))
        self.calibration.load(state.get("calibration"), state.get("cal_state"))
        self.setpoints.load(state.get("setpoint_log"))
        self.cuts.load(state.get("heating_cut_log"))
        self.auto.load(state.get("auto_calibration"))
        self.reading.load(state.get("event_reading") or state.get("pulse_reading"))
        self.record.load(state.get("measure_events"))
        self._load_model(state)
        if state.get("learning_enabled", True) is not False:
            self.hand_over(self._owner.est, self._owner.est.model_hvac_mode)

    def _load_model(self, state: dict[str, Any]) -> None:
        """The response model, its readings and record; a state saved without it seeds the model from the dead times
        and lags of the earlier estimators, a model saved before the outlier rule is repaired from the same seed
        (smartpi/response_model.py)."""
        saved = state.get("response_state")
        if not isinstance(saved, dict):
            self.model_reading.reset()
            self.model.reset()
            for mode, (theta, tau) in seed_from_saved(state).items():
                self.model.seed(mode, theta, tau)
            return
        self.model.load(saved.get("model"))
        if isinstance(saved.get("model"), dict) and "pending" not in saved["model"]:
            self.model.repair(seed_from_saved(state))
        self.model_reading.load(saved.get("reading"))
        self.model_reading.record.load(saved.get("record"))
