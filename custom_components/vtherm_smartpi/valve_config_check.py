"""Diagnostic check of the Versatile Thermostat valve settings used with SmartPI.

In valve mode, Versatile Thermostat post-processes the opening requested by
SmartPI before it reaches the valve. This module observes those settings,
publishes them in the diagnostics and reads the opening remap that the valve
linearization compensates. It raises a Home Assistant repair only for a remap
that cannot be compensated.

Versatile Thermostat applies the min and max openings in the unit of the valve
entity (0 to 255 for some valves) and the opening threshold in percent of the
command. They are converted here to percent of the valve range, which is known
only once the valve has reported a first valid state.

Home Assistant keeps the dismissal ("Ignore") of a repair while the issue is
created again, but drops it when the issue is deleted. A repair is therefore
deleted only when its condition has disappeared for a live thermostat, or when
its thermostat no longer exists.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

from homeassistant.helpers import issue_registry as ir

from .const import DOMAIN
from .smartpi.valve_curve import OpeningRemap
from .smartpi.valve_sequencer import OpeningChain

_LOGGER = logging.getLogger(__name__)

ISSUE_DPERCENT_FILTER = "dpercent_filter"
ISSUE_PERIOD_FILTER = "period_filter"
ISSUE_OPENING_REMAP = "opening_remap"
# Every code reported in the diagnostics of the valve check.
ISSUE_CODES = (ISSUE_DPERCENT_FILTER, ISSUE_PERIOD_FILTER, ISSUE_OPENING_REMAP)
# Codes raised as Home Assistant repairs: the others are diagnostics only.
REPAIR_CODES = (ISSUE_OPENING_REMAP,)
# Codes that were repairs once: their leftover issues are deleted at startup.
OBSOLETE_REPAIR_CODES = (ISSUE_DPERCENT_FILTER, ISSUE_PERIOD_FILTER)

# Below one percent the integer rounding of the valve position already hides
# the filter: a smaller dpercent never holds or zeroes a command.
_DPERCENT_EFFECTIVE_MIN = 1.0
# An opening threshold up to 0.5 % is absorbed by the integer rounding of the
# opening degree (the remap stays the identity on every integer percent).
_THRESHOLD_IDENTITY_MAX = 0.5


@dataclass(frozen=True, slots=True)
class ValveConfigCheck:
    """Valve settings seen by SmartPI and the problems they cause."""

    dpercent: float | None
    period_min: float | None
    opening_remap_active: bool
    opening_remap_compensated: bool
    issues: tuple[str, ...]

    def to_diagnostics(self) -> dict[str, Any]:
        """Return the settings published under the live diagnostics tree."""
        return {
            "vt_dpercent": self.dpercent,
            "vt_period_min": self.period_min,
            "opening_remap_active": self.opening_remap_active,
            "opening_remap_compensated": self.opening_remap_compensated,
            "issues": list(self.issues),
        }


def _as_float(value: Any) -> float | None:
    """Return a float, or None when the value is missing or not numeric."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return float(value)


def _remapping_underlyings(thermostat: Any) -> list[Any]:
    """Return the underlyings that apply the opening-degree remap."""
    regulation = getattr(thermostat, "_underlyings_valve_regulation", None)
    if isinstance(regulation, (list, tuple)) and regulation:
        # over_climate_valve always remaps through send_percent_open.
        return list(regulation)
    underlyings = getattr(thermostat, "_underlyings", None)
    if not isinstance(underlyings, (list, tuple)):
        return []
    # over_valve remaps only when at least one opening parameter is set.
    return [u for u in underlyings if getattr(u, "_has_valve_control", False) is True]


def _native_max(under: Any) -> float | None:
    """Return the fully open value of the valve entity; None until the valve has reported it."""
    native_max = _as_float(getattr(under, "_max_open", None))
    return native_max if native_max is not None and native_max > 0.0 else None


def is_valve_range_known(thermostat: Any) -> bool:
    """Return True when the range of every valve that remaps the opening is known."""
    return all(_native_max(under) is not None for under in _remapping_underlyings(thermostat))


def _remap_settings(under: Any) -> tuple[float | None, ...]:
    """Return (threshold, min opening, max opening, max closing) of one underlying, in percent.

    The min and max openings are converted from the unit of the valve entity. The max
    closing is kept as is: only 100 (closed in any unit) can be compensated.
    """
    native_max = _native_max(under)

    def opening_percent(name: str) -> float | None:
        value = _as_float(getattr(under, name, None))
        return None if value is None or native_max is None else value * 100.0 / native_max

    return (
        _as_float(getattr(under, "_opening_threshold", None)),
        opening_percent("_min_opening_degree"),
        opening_percent("_max_opening_degree"),
        _as_float(getattr(under, "_max_closing_degree", None)),
    )


def _is_identity(settings: tuple[float | None, ...]) -> bool:
    """Return True when the settings of one underlying leave the opening unchanged."""
    threshold, min_open, max_open, max_closing = settings
    return not (
        (min_open is not None and min_open != 0.0)
        or (max_open is not None and max_open != 100.0)
        or (max_closing is not None and max_closing != 100.0)
        or (threshold is not None and threshold > _THRESHOLD_IDENTITY_MAX)
    )


def _is_remap_active(thermostat: Any) -> bool:
    """Return True when the opening-degree remap is not the identity."""
    return any(not _is_identity(_remap_settings(u)) for u in _remapping_underlyings(thermostat))


def read_opening_remap(thermostat: Any) -> OpeningRemap | None:
    """Return the opening remap the valve linearization can compensate.

    None when no remap is active, while the range of a valve is unknown, or when the
    remap cannot be compensated: the remapping underlyings differ (SmartPI sends one
    command), a max closing degree below 100 keeps the valve open at a zero command,
    or a setting is missing.
    """
    if not is_valve_range_known(thermostat):
        return None
    settings = {_remap_settings(u) for u in _remapping_underlyings(thermostat)}
    if len(settings) != 1:
        return None
    (threshold, min_open, max_open, max_closing), = settings
    if _is_identity((threshold, min_open, max_open, max_closing)):
        return None
    if None in (threshold, min_open, max_open) or max_closing not in (None, 100.0):
        return None
    try:
        return OpeningRemap(threshold=threshold, min_opening=min_open, max_opening=max_open)
    except ValueError:
        return None


def read_opening_chains(thermostat: Any) -> tuple[OpeningChain, ...]:
    """Return the opening settings of every underlying valve, as the thermostat applies them.

    Over_climate_valve underlyings always remap the command; over_valve underlyings
    remap it when both opening degrees are set, and otherwise only scale it to the
    range of the valve entity.
    """
    regulation = getattr(thermostat, "_underlyings_valve_regulation", None)
    chains: list[OpeningChain] = []
    if isinstance(regulation, (list, tuple)) and regulation:
        for under in regulation:
            chains.append(_remap_chain(under, clamp=False))
        return tuple(chains)
    underlyings = getattr(thermostat, "_underlyings", None)
    if not isinstance(underlyings, (list, tuple)):
        return ()
    for under in underlyings:
        if (
            _as_float(getattr(under, "_min_opening_degree", None)) is not None
            and _as_float(getattr(under, "_max_opening_degree", None)) is not None
        ):
            chains.append(_remap_chain(under, clamp=True))
        else:
            chains.append(
                OpeningChain(
                    clamp_min=_as_float(getattr(under, "_min_open", None)),
                    clamp_max=_as_float(getattr(under, "_max_open", None)),
                )
            )
    return tuple(chains)


def _remap_chain(under: Any, *, clamp: bool) -> OpeningChain:
    """Return the remap settings of one underlying valve."""
    closing = _as_float(getattr(under, "_max_closing_degree", None))
    threshold = _as_float(getattr(under, "_opening_threshold", None))
    return OpeningChain(
        min_opening_degree=_as_float(getattr(under, "_min_opening_degree", None)),
        max_opening_degree=_as_float(getattr(under, "_max_opening_degree", None)),
        max_closing_degree=100.0 if closing is None else closing,
        opening_threshold=0.0 if threshold is None else threshold,
        clamp_min=_as_float(getattr(under, "_min_open", None)) if clamp else None,
        clamp_max=_as_float(getattr(under, "_max_open", None)) if clamp else None,
    )


def read_valve_mode(thermostat: Any, scheduler: Any = None) -> bool | None:
    """Return whether the thermostat runs in valve mode; None while undetermined.

    The mode is only known once the cycle scheduler exists.
    """
    scheduler = scheduler if scheduler is not None else getattr(thermostat, "cycle_scheduler", None)
    mode = getattr(scheduler, "is_valve_mode", None)
    return mode if isinstance(mode, bool) else None


def inspect_valve_config(
    thermostat: Any, linearization_enabled: bool, scheduler: Any = None
) -> ValveConfigCheck | None:
    """Read the valve settings; None outside valve mode or while a valve range is unknown."""
    if read_valve_mode(thermostat, scheduler) is not True or not is_valve_range_known(thermostat):
        return None

    dpercent = _as_float(getattr(thermostat, "_auto_regulation_dpercent", None))
    period_min = _as_float(getattr(thermostat, "_auto_regulation_period_min", None))
    remap_active = _is_remap_active(thermostat)
    compensated = remap_active and linearization_enabled and read_opening_remap(thermostat) is not None

    issues: list[str] = []
    if dpercent is not None and dpercent >= _DPERCENT_EFFECTIVE_MIN:
        issues.append(ISSUE_DPERCENT_FILTER)
    # The period delays every non-forced command, including mid-cycle updates.
    if period_min is not None and period_min > 0:
        issues.append(ISSUE_PERIOD_FILTER)
    if remap_active and linearization_enabled and not compensated:
        issues.append(ISSUE_OPENING_REMAP)
    return ValveConfigCheck(dpercent, period_min, remap_active, compensated, tuple(issues))


def _issue_id(code: str, thermostat: Any) -> str:
    """Return the repair issue id of one problem of one thermostat."""
    return f"{code}_{thermostat.unique_id}"


def apply_valve_config_check(
    thermostat: Any, linearization_enabled: bool, scheduler: Any = None
) -> None:
    """Publish the valve check on the algorithm and sync the repair issues.

    While the valve mode or the range of a valve is unknown nothing is published
    and no repair is touched; outside valve mode the published check is emptied and
    the repairs are left alone (a thermostat that is not a valve raises none).
    """
    mode = read_valve_mode(thermostat, scheduler)
    algo = getattr(thermostat, "prop_algorithm", None)
    if mode is None or algo is None:
        return
    if mode is False:
        algo.valve_config_diag = None
        return
    check = inspect_valve_config(thermostat, linearization_enabled, scheduler)
    if check is None:
        return
    algo.valve_config_diag = check.to_diagnostics()

    try:
        for code in REPAIR_CODES:
            issue_id = _issue_id(code, thermostat)
            if code not in check.issues:
                ir.async_delete_issue(thermostat.hass, DOMAIN, issue_id)
                continue
            ir.async_create_issue(
                thermostat.hass,
                DOMAIN,
                issue_id,
                is_fixable=False,
                severity=ir.IssueSeverity.WARNING,
                translation_key=code,
                translation_placeholders={"name": str(thermostat.name)},
            )
    except Exception as err:  # pylint: disable=broad-except
        _LOGGER.warning("%s - cannot sync valve repair issues: %s", thermostat, err)


def cleanup_valve_config_issues(hass: Any, live_unique_ids: set[str]) -> None:
    """Delete the repair issues of removed thermostats and the obsolete issue codes.

    Meant to run once at startup, with the unique ids of every Versatile
    Thermostat climate entity that still exists.
    """
    try:
        registry = ir.async_get(hass)
        for domain, issue_id in list(registry.issues):
            if domain != DOMAIN:
                continue
            for code in ISSUE_CODES:
                prefix = f"{code}_"
                if not issue_id.startswith(prefix):
                    continue
                if code in OBSOLETE_REPAIR_CODES or issue_id[len(prefix):] not in live_unique_ids:
                    ir.async_delete_issue(hass, DOMAIN, issue_id)
                break
    except Exception as err:  # pylint: disable=broad-except
        _LOGGER.warning("Cannot clean up valve repair issues: %s", err)
