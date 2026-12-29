"""Share of the time the heat is available over the short pauses of a boiler.

The heating-unavailable entity gives the pauses. Over complete cycles (a heat seen from its start and the pause that
follows) that span at least ``SPAN_S``, the share is the time with heat over the whole time. It is held between two
returns of the heat. A pause of ``SHORT_PAUSE_MAX_S`` or more is a cut, not a cycle of the boiler: it is not counted and
the share is held through it, since the boiler goes back to its cycles after it. Heat that lasts longer than in the kept
cycles raises the share at once, and heat that lasts ``SPAN_S`` longer drops them: the share is 1 again.

The cycles are saved, so that a restart resumes the share. A state whose start was not seen (a start, or a gap of
``GAP_S`` without a calculation) gives no cycle.
"""
from __future__ import annotations

import math
from typing import Any

SHORT_PAUSE_MAX_S = 1800.0   # a longer pause is a cut, not a cycle
SPAN_S = 3600.0              # the kept cycles span at least this
SHARE_FLOOR = 0.25           # the command is never raised by more than 1 / SHARE_FLOOR
GAP_S = 600.0                # longer without a calculation: the entity was not followed


class HeatShare:
    """Fed at every calculation; ``value`` is 1 until enough cycles are known."""

    def __init__(self) -> None:
        self._available: bool | None = None
        self._since = 0.0                              # start of the present state
        self._last = 0.0                               # last calculation
        self._seen_start = False                       # the present state was seen from its start
        self._heat_s: float | None = None              # length of the last heat, None: start not seen
        self._cycles: list[tuple[float, float]] = []   # (heat, pause), oldest first
        self.value = 1.0

    def update(self, now: float, available: bool) -> float:
        gap, self._last = now - self._last, now
        if self._available is None or gap > GAP_S:
            self._available, self._since, self._seen_start, self._heat_s = available, now, False, None
            return self.value
        elapsed = now - self._since
        if available != self._available:
            if self._available:
                self._heat_s = elapsed if self._seen_start else None
            elif self._heat_s is not None and elapsed < SHORT_PAUSE_MAX_S:
                self._cycles.append((self._heat_s, elapsed))
                while len(self._cycles) > 1 and self._span(self._cycles[1:]) >= SPAN_S:
                    self._cycles.pop(0)
            self._available, self._since, self._seen_start = available, now, True
            elapsed = 0.0
        longer = max(elapsed - max((h for h, _ in self._cycles), default=0.0), 0.0) if available else 0.0
        if longer >= SPAN_S:
            self._cycles = []
        self.value = self._share(longer)
        return self.value

    def _share(self, longer: float = 0.0) -> float:
        """The share over the kept cycles, the present heat counted for what it lasts beyond the longest of them."""
        span = self._span(self._cycles)
        if span < SPAN_S:
            return 1.0
        return min(max((sum(h for h, _ in self._cycles) + longer) / (span + longer), SHARE_FLOOR), 1.0)

    @staticmethod
    def _span(cycles: list[tuple[float, float]]) -> float:
        return sum(h + p for h, p in cycles)

    # -- persistence -------------------------------------------------------------------------------------------
    def save(self) -> list[list[float]]:
        return [[h, p] for h, p in self._cycles]

    def load(self, saved: Any) -> None:
        """Restore the saved cycles; anything else than a list of (heat, short pause) leaves the share at 1."""
        try:
            cycles = [(float(h), float(p)) for h, p in saved]
        except (TypeError, ValueError):
            return
        if all(math.isfinite(h) and h > 0.0 and 0.0 < p < SHORT_PAUSE_MAX_S for h, p in cycles):
            self._cycles = cycles
            self.value = self._share()
