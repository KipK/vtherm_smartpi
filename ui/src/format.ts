/**
 * Display of values without inventing any: a missing value is a dash, never zero.
 *
 * Formats follow the regional settings of the user. A temperature is never converted: it is shown in the unit of Home Assistant.
 */

import type { Hass } from "@vtherm/dashboard-sdk";

/** The text shown for a value that is not published. */
export const MISSING = "—";

/** The unit of the temperatures of Home Assistant. */
export function temperatureUnit(hass: Hass): string {
  return hass.config?.unit_system?.temperature ?? "°C";
}

/** The language of the number formats of the user. */
function languageOf(hass: Hass): string {
  return hass.locale?.language ?? hass.language;
}

/** Format a finite number with a fixed number of decimals, optionally signed (`+0.3`, `-0.2`, `0.0`). */
export function formatNumber(value: number | undefined, hass: Hass, decimals: number, signed = false): string {
  if (value === undefined || !Number.isFinite(value)) {
    return MISSING;
  }
  const options: Intl.NumberFormatOptions = { minimumFractionDigits: decimals, maximumFractionDigits: decimals };
  if (signed) {
    options.signDisplay = "exceptZero";
  }
  try {
    return new Intl.NumberFormat(languageOf(hass), options).format(value);
  } catch {
    return value.toFixed(decimals);
  }
}

/** A percentage, `42 %`, or the dash. */
export function formatPercent(value: number | undefined, hass: Hass): string {
  const text = formatNumber(value, hass, 0);
  return text === MISSING ? text : `${text} %`;
}

/** A temperature difference or value with the unit of Home Assistant, or the dash. */
export function formatTemperature(value: number | undefined, hass: Hass, decimals: number, signed = false): string {
  const text = formatNumber(value, hass, decimals, signed);
  return text === MISSING ? text : `${text} ${temperatureUnit(hass)}`;
}

/** A typical deviation, `±0.12 °C`, or the dash. */
export function formatSpread(value: number | undefined, hass: Hass): string {
  const text = formatNumber(value === undefined ? undefined : Math.abs(value), hass, 2);
  return text === MISSING ? text : `±${text} ${temperatureUnit(hass)}`;
}

/** The deviation of the room from the setpoint, signed, with one decimal, or the dash when one of the two is missing. */
export function deviation(indoor: number | undefined, setpoint: number | undefined): number | undefined {
  return indoor === undefined || setpoint === undefined ? undefined : indoor - setpoint;
}

/** A date and time as the user's locale writes them, or the text as it is when it is not a date, or the dash when it is missing. */
export function formatDateTime(value: string | undefined, hass: Hass): string {
  if (value === undefined) {
    return MISSING;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  try {
    return new Intl.DateTimeFormat(languageOf(hass), { dateStyle: "medium", timeStyle: "short" }).format(date);
  } catch {
    return value;
  }
}
