"""Automatic calibration of a mode whose response model is not confirmed.

A calibration measures the response model above all (smartpi/calibration.py): the a/b learning reads the delay and the
first order of the emitter from it, and the regulation learns ``a`` and ``b`` by itself afterwards. So SmartPI asks
for one calibration by itself when the response model of the current mode is not confirmed (no two events that
confirm each other, ``ResponseModel.confirmed``), through the path and the refusal rules of the service
(smartpi/learning_start.py ``request_calibration``), at a quiet window (smartpi/pulse_timing.py, the two-day history
required) and at most ``AUTO_CALIBRATION_ATTEMPTS`` times per mode, ``AUTO_CALIBRATION_RETRY_S`` apart. Nothing is
asked during the learning stage nor without a known home position.

A mode that holds only the values carried over by an upgrade (the seed of the response model, source
``previous version``) waits ``AUTO_CALIBRATION_WAIT_S`` in that state first; any other unconfirmed mode is due at the
first quiet window after its learning stage. The request stops as soon as the mode is confirmed, by a calibration or
by the events of the regulation. The class also keeps the stage clock of the learning stage (``staged``: first time
the stage ran in the mode without values kept by the start readings or without a response model, read by
``LearningStart.stage_overdue``).

When the automatic calibration cannot start, the user is told once, with the advice to request one instead when
that can help
(smartpi/calibration_report.py sends the notice): at once when the home position is unknown (``NOTICE_NO_POSITION``:
no night can be chosen), and after ``AUTO_CALIBRATION_NOTICE_S`` spent waiting for the quiet window and the
heating alone (``NOTICE_NO_NIGHT``: the calibration is due and nothing else holds it back, but no night long enough with
the setpoint left alone comes; ``NOTICE_HEATING_CUT``: the last night looked at was refused for a heating cut expected
during the pulse, which a request of the user would meet as well and so is not advised; time spent off, blocked or busy
is not counted, nor a gap between two calculations beyond ``NOTICE_GAP_S``). One of the two is given per wait. The
waiting time, the last refusal of a night and the notices given are kept per mode and dropped when an automatic
calibration starts or the mode is confirmed.
Wall-clock epoch seconds.
"""
from __future__ import annotations

from typing import Any

from .pulse_timing import REASON_CUT, REASON_HISTORY, REASON_NIGHT, REASON_STEADY
from .timestamp_utils import normalize_wall_timestamp

AUTO_CALIBRATION_WAIT_S = 3.0 * 86400.0   # the carried-over state must have lasted this long
AUTO_CALIBRATION_ATTEMPTS = 3             # automatic calibrations started per mode, at most
AUTO_CALIBRATION_RETRY_S = 20.0 * 3600.0  # minimum time between two automatic starts in a mode
AUTO_CALIBRATION_NOTICE_S = AUTO_CALIBRATION_WAIT_S   # waiting for the quiet window this long gives the notice
NOTICE_GAP_S = 3600.0                     # a longer gap between two calculations is not counted as waiting

NOTICE_NO_NIGHT = "no quiet night"
NOTICE_HEATING_CUT = "heating cut expected"
NOTICE_NO_POSITION = "home position unknown"
_NOTICES = (NOTICE_NO_NIGHT, NOTICE_HEATING_CUT, NOTICE_NO_POSITION)
_ONE_PER_WAIT = (NOTICE_NO_NIGHT, NOTICE_HEATING_CUT)   # a wait gives one of these, whichever refuses it later

STATUS_NOT_NEEDED = "not needed"
STATUS_WAIT_UPDATE = "waiting: 3 days after the update"
STATUS_WAIT_NIGHT = "waiting: quiet night"
STATUS_WAIT_UNCONFIRMED = "waiting: quiet night (response not confirmed)"
STATUS_IN_PROGRESS = "in progress"
STATUS_ATTEMPTS = "attempts used"
STATUS_NO_POSITION = "home position unknown"


class AutoCalibration:
    """Per mode (``"heat"``, ``"cool"``): when the carried-over state or the unconfirmed state was first seen, the
    attempts and the last one, and the stage clock of the learning stage."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.mode: str | None = None   # mode of the last observation (runtime)
        self.seen: dict[str, float] = {}          # first time only the carried-over values stood in the mode
        self.unconfirmed: dict[str, float] = {}   # first time the mode was seen unconfirmed after its learning stage
        self.attempts: dict[str, int] = {}
        self.last: dict[str, float] = {}
        self.staged: dict[str, float] = {}   # first time the learning stage ran in the mode without kept values or model
        self.waited: dict[str, float] = {}   # seconds spent waiting for the quiet window alone
        self.noticed: dict[str, str] = {}    # notice given for the present wait
        self.refused: dict[str, str] = {}    # why the last dark window of the present wait was refused
        self.notice: tuple[str, str] | None = None   # (mode, notice) to send, taken once (runtime)
        self._waiting_at: dict[str, float] = {}      # last calculation that waited for the quiet window (runtime)

    def observe_stage(self, wall: float, mode: str, learning_stage: bool, kept: bool, modelled: bool = True) -> None:
        """Once per calculation: the stage clock of ``mode`` runs while its learning stage has no values kept, or values
        kept and no response model of the mode (``modelled``): every fit of its events was rejected."""
        if learning_stage and not (kept and modelled):
            self.staged.setdefault(mode, wall)
        else:
            self.staged.pop(mode, None)

    def observe(self, wall: float, mode: str, carried: bool, confirmed: bool, learning_stage: bool = False) -> None:
        """Once per calculation: remember when ``mode`` was first seen holding only the carried-over values, or
        unconfirmed after its learning stage; forget both once its response model is confirmed."""
        self.mode = mode
        if confirmed:
            self.seen.pop(mode, None)
            self.unconfirmed.pop(mode, None)
            self._forget_wait(mode)
        elif carried:
            self.seen.setdefault(mode, wall)
            self.unconfirmed.pop(mode, None)
        elif not learning_stage:
            self.seen.pop(mode, None)
            self.unconfirmed.setdefault(mode, wall)

    def due(self, wall: float, mode: str) -> bool:
        """True when ``mode`` needs a calibration and has waited long enough, attempts are left and the last one is
        old enough."""
        seen, last = self.seen.get(mode), self.last.get(mode)
        waited = wall - seen >= AUTO_CALIBRATION_WAIT_S if seen is not None else mode in self.unconfirmed
        return (waited and self.attempts.get(mode, 0) < AUTO_CALIBRATION_ATTEMPTS
                and (last is None or wall - last >= AUTO_CALIBRATION_RETRY_S))

    def retry_left(self, mode: str | None) -> bool:
        """Whether ``mode`` still needs a calibration and has automatic attempts left."""
        return (mode is not None and (mode in self.seen or mode in self.unconfirmed)
                and self.attempts.get(mode, 0) < AUTO_CALIBRATION_ATTEMPTS)

    def started(self, wall: float, mode: str) -> None:
        """An automatic calibration of ``mode`` started."""
        self.attempts[mode] = self.attempts.get(mode, 0) + 1
        self.last[mode] = wall
        self._forget_wait(mode)

    def _forget_wait(self, mode: str) -> None:
        self.waited.pop(mode, None)
        self.noticed.pop(mode, None)
        self.refused.pop(mode, None)
        self._waiting_at.pop(mode, None)

    def note_wait(self, wall: float, mode: str, waiting: bool, obstacle: str | None = None) -> None:
        """Once per calculation with a known home position: ``waiting`` when the calibration of ``mode`` is due and
        only the quiet window (or an expected heating cut) holds it back, ``obstacle`` the first condition that fails
        (smartpi/pulse_timing.py ``start_obstacle``). The reason a dark window was refused is remembered (any
        ``obstacle`` but the night). The notice is due once that wait has lasted ``AUTO_CALIBRATION_NOTICE_S``:
        ``NOTICE_HEATING_CUT`` when the last dark window was refused for the cut, else ``NOTICE_NO_NIGHT``."""
        last = self._waiting_at.pop(mode, None)
        if not waiting:
            return
        if obstacle not in (None, REASON_NIGHT):
            self.refused[mode] = obstacle
        if last is not None:
            self.waited[mode] = self.waited.get(mode, 0.0) + min(max(wall - last, 0.0), NOTICE_GAP_S)
        self._waiting_at[mode] = wall
        if self.waited.get(mode, 0.0) >= AUTO_CALIBRATION_NOTICE_S:
            self._give(mode, NOTICE_HEATING_CUT if self.refused.get(mode) == REASON_CUT else NOTICE_NO_NIGHT)

    def note_no_position(self, mode: str) -> None:
        """The calibration of ``mode`` is due but the home position is unknown: the notice ``NOTICE_NO_POSITION``."""
        self._waiting_at.pop(mode, None)
        self._give(mode, NOTICE_NO_POSITION)

    def _give(self, mode: str, notice: str) -> None:
        given = self.noticed.get(mode)
        if given != notice and not (given in _ONE_PER_WAIT and notice in _ONE_PER_WAIT):
            self.noticed[mode] = notice
            self.notice = (mode, notice)

    def take_notice(self) -> tuple[str, str] | None:
        """The notice to send (mode, kind), once."""
        notice, self.notice = self.notice, None
        return notice

    def status(self, wall: float, in_progress: bool, position_known: bool) -> str:
        """Plain status of the current mode for the published diagnostics (``in_progress``: an automatic calibration is
        running)."""
        mode = self.mode
        if mode is None or (mode not in self.seen and mode not in self.unconfirmed):
            return STATUS_NOT_NEEDED
        if in_progress:
            return STATUS_IN_PROGRESS
        if self.attempts.get(mode, 0) >= AUTO_CALIBRATION_ATTEMPTS:
            return STATUS_ATTEMPTS
        if not position_known:
            return STATUS_NO_POSITION
        if mode not in self.seen:
            return STATUS_WAIT_UNCONFIRMED
        return STATUS_WAIT_UPDATE if wall - self.seen[mode] < AUTO_CALIBRATION_WAIT_S else STATUS_WAIT_NIGHT

    def save(self) -> dict[str, Any] | None:
        if not (self.seen or self.unconfirmed or self.attempts or self.last or self.staged or self.waited
                or self.noticed or self.refused):
            return None
        return {"seen": dict(self.seen), "unconfirmed": dict(self.unconfirmed), "attempts": dict(self.attempts),
                "last": dict(self.last), "staged": dict(self.staged), "waited": dict(self.waited),
                "noticed": dict(self.noticed), "refused": dict(self.refused)}

    def load(self, saved: object) -> None:
        """Restore what ``save`` wrote (the keys of an earlier version that this class no longer keeps are ignored: the
        state is observed again at each calculation); anything else starts clean."""
        self.reset()
        if not isinstance(saved, dict):
            return
        for key, target in (("seen", self.seen), ("unconfirmed", self.unconfirmed), ("last", self.last),
                            ("staged", self.staged)):
            for mode, value in (saved.get(key) if isinstance(saved.get(key), dict) else {}).items():
                if isinstance(mode, str) and (wall := normalize_wall_timestamp(value)) is not None:
                    target[mode] = wall
        for mode, n in (saved.get("attempts") if isinstance(saved.get("attempts"), dict) else {}).items():
            if isinstance(mode, str) and isinstance(n, int) and not isinstance(n, bool) and n >= 0:
                self.attempts[mode] = min(n, AUTO_CALIBRATION_ATTEMPTS)
        for mode, value in (saved.get("waited") if isinstance(saved.get("waited"), dict) else {}).items():
            if isinstance(mode, str) and isinstance(value, (int, float)) and not isinstance(value, bool) and value >= 0:
                self.waited[mode] = float(value)
        for mode, notice in (saved.get("noticed") if isinstance(saved.get("noticed"), dict) else {}).items():
            if isinstance(mode, str) and notice in _NOTICES:
                self.noticed[mode] = notice
        for mode, reason in (saved.get("refused") if isinstance(saved.get("refused"), dict) else {}).items():
            if isinstance(mode, str) and reason in (REASON_STEADY, REASON_HISTORY, REASON_CUT):
                self.refused[mode] = reason
