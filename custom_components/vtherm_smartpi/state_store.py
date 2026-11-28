"""Persistence of the SmartPI algorithm state through the Home Assistant Store."""

from __future__ import annotations

import logging
import time
from collections.abc import Coroutine
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

_LOGGER = logging.getLogger(__name__)

STORAGE_VERSION = 1
STORAGE_KEY = "vtherm_smartpi.{}"
LEGACY_STORAGE_KEY = "versatile_thermostat.smartpi.{}"
# Debounce window for writes triggered by the control loop.
SAVE_DELAY_SEC = 300


async def _skipped() -> None:
    """Stand-in for a write that is refused."""


class _GatedStore:
    """Write gate of a store: nothing is written before its file has been read.

    An algorithm that has not restored its saved state holds default values;
    writing them would replace the stored learning. The gate opens when the
    file has been read (even when it does not exist) and closes for good when
    the owner is removed, so that a superseded instance cannot overwrite the
    data of its replacement.
    """

    _LABEL = "state"
    _loaded = False
    _closed = False
    _warned = False

    @property
    def writable(self) -> bool:
        """Whether a write is allowed."""
        return self._loaded and not self._closed

    def close(self) -> None:
        """Refuse every later write (the owner is removed)."""
        self._closed = True

    def _refuse_write(self) -> bool:
        """Tell whether a write is refused; log it when it is not a removed owner."""
        if self.writable:
            return False
        if not self._closed and not self._warned:
            self._warned = True
            _LOGGER.warning("SmartPI %s not written: the saved data has not been read", self._LABEL)
        return True


class SmartPIStateStore(_GatedStore):
    """Load and save the state of one SmartPI algorithm instance."""

    def __init__(self, hass: HomeAssistant, safe_name: str) -> None:
        """Create the primary and legacy stores for a slugified thermostat name."""
        self._hass = hass
        self._store = Store(hass, STORAGE_VERSION, STORAGE_KEY.format(safe_name))
        self._legacy_store = Store(
            hass, STORAGE_VERSION, LEGACY_STORAGE_KEY.format(safe_name)
        )
        # time.monotonic() deadline of the pending delayed write (0 when none).
        self._save_due = 0.0

    async def async_load(self) -> dict[str, Any] | None:
        """Load the saved state, migrating data found under the legacy key."""
        data = await self._store.async_load()
        if data is None:
            data = await self._legacy_store.async_load()
            if data is not None:
                self._hass.async_create_task(self._store.async_save(data))
        self._loaded = True
        return data

    def save_now(self, algo) -> Coroutine[Any, Any, None]:
        """Snapshot the algorithm synchronously and return the coroutine writing it.

        An immediate Store.async_save supersedes any pending delayed write.
        A refused write returns a coroutine that does nothing.
        """
        if self._refuse_write():
            return _skipped()
        self._save_due = 0.0
        return self._store.async_save(algo.save_state())

    def schedule_save(self, algo) -> None:
        """Schedule a debounced write unless one is already pending.

        Store.async_delay_save re-arms its timer on every call, so calling it on
        each control cycle would postpone the write indefinitely.
        """
        if self._refuse_write():
            return
        now = time.monotonic()
        if now < self._save_due:
            return
        try:
            # save_state is evaluated when the write happens, not now.
            self._store.async_delay_save(algo.save_state, SAVE_DELAY_SEC)
            self._save_due = now + SAVE_DELAY_SEC
        except Exception as e:
            _LOGGER.error("Failed to schedule SmartPI state save: %s", e)


# The key of the emitter lag learning of earlier versions: its recorded signals stay in use.
HISTORY_STORAGE_KEY = "vtherm_smartpi.{}.tar_learning"


class SmartPIRoomHistoryStore(_GatedStore):
    """Load and save the room history (recorded signals and quiet periods) of one thermostat.

    The history keeps several days of signals: it has its own store, written
    with a longer debounce than the algorithm state.
    """

    _KEY = HISTORY_STORAGE_KEY
    _LABEL = "room history"

    def __init__(self, hass: HomeAssistant, safe_name: str, save_delay_s: float) -> None:
        self._store = Store(hass, STORAGE_VERSION, self._KEY.format(safe_name))
        self._save_delay_s = save_delay_s
        self._save_due = 0.0

    async def async_load(self) -> dict[str, Any] | None:
        """Load the saved learning data."""
        data = await self._store.async_load()
        self._loaded = True
        return data

    def save_now(self, manager) -> Coroutine[Any, Any, None]:
        """Snapshot the learning data and return the coroutine writing it (a no-op when refused)."""
        if self._refuse_write():
            return _skipped()
        self._save_due = 0.0
        return self._store.async_save(manager.save_state())

    def schedule_save(self, manager) -> None:
        """Schedule a debounced write unless one is already pending."""
        if self._refuse_write():
            return
        now = time.monotonic()
        if now < self._save_due:
            return
        try:
            self._store.async_delay_save(manager.save_state, self._save_delay_s)
            self._save_due = now + self._save_delay_s
        except Exception as e:
            _LOGGER.error("Failed to schedule SmartPI %s save: %s", self._LABEL, e)


ROOM_MODEL_STORAGE_KEY = "vtherm_smartpi.{}.room_model"


class SmartPIRoomModelStore(SmartPIRoomHistoryStore):
    """Load and save the room model of one thermostat (parameters and observer state)."""

    _KEY = ROOM_MODEL_STORAGE_KEY
    _LABEL = "room model"
