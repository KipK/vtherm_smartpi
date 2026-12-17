/**
 * Pure discovery of the SmartPI entities of a thermostat and reading of the published diagnostics.
 *
 * Nothing here calls the server or touches the DOM: a visibility condition can use it. Entities are found through the
 * registries of the dashboard (never by name); a missing registry or entity gives empty values, never an exception.
 */

import { getEntryEntities } from "@vtherm/dashboard-sdk";
import type { ConfigValues, Hass, HassState } from "@vtherm/dashboard-sdk";

/** The integration that creates the diagnostics sensor. */
export const SMARTPI_PLATFORM = "vtherm_smartpi";

/** The value of `proportional_function` of a thermostat that regulates with SmartPI. */
export const SMARTPI_FUNCTION = "smartpi";

/** The states of the diagnostics sensor that carry no diagnostics. */
const NO_DATA_STATES: ReadonlySet<string> = new Set(["inactive", "unknown", "unavailable"]);

/** The entities of a SmartPI thermostat that the widgets read. */
export interface SmartPiEntities {
  /** The `climate` entity of the thermostat. */
  readonly climate: string | undefined;
  /** The diagnostics sensor of SmartPI. */
  readonly sensor: string | undefined;
}

/** What the widgets read from the published diagnostics (`live`). A field is undefined when it is not published. */
export interface SmartPiDiagnostics {
  /** The learning step code (`discovery`, `learning`, `ready`, `to confirm`), or another code, shown as it is. */
  readonly step: string | undefined;
  /** The progress of the step in percent, undefined when the step has no measurable target. */
  readonly progress: number | undefined;
  /** What SmartPI does now. */
  readonly activity: string | undefined;
  /** What the learning waits for, undefined when it waits for nothing. */
  readonly waitingFor: string | undefined;
  /** The learning stage, which tells the two discovery texts apart. */
  readonly stage: string | undefined;
  /** The measurement pulses done. */
  readonly pulsesDone: number | undefined;
  /** The heating power applied, in percent. */
  readonly powerPercent: number | undefined;
  /** The room temperature. */
  readonly indoor: number | undefined;
  /** The setpoint. */
  readonly setpoint: number | undefined;
  /** The step of a calibration (`idle` when none runs), or another code, shown as it is. Undefined when it is not published. */
  readonly calibrationState: string | undefined;
  /** Whether the calibration was started by SmartPI (true) or requested by the user (false). Undefined when it is not published. */
  readonly calibrationAutomatic: boolean | undefined;
  /** Why the calibration in progress waits for its next pulse, or another code, shown as it is. Undefined when it does not wait. */
  readonly calibrationWaitingReason: string | undefined;
}

/** Whether the values of a thermostat say that it regulates with SmartPI. */
export function isSmartPiThermostat(values: ConfigValues | undefined): boolean {
  return values?.["proportional_function"] === SMARTPI_FUNCTION;
}

/** A value that is a plain object, as the attributes of Home Assistant give them. */
export function recordOf(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Readonly<Record<string, unknown>>) : undefined;
}

/** A finite number, or undefined: a text, a null or a NaN is a missing value, never zero. */
export function numberOf(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** A non-empty text, or undefined. */
export function textOf(value: unknown): string | undefined {
  return typeof value === "string" && value !== "" ? value : undefined;
}

/**
 * Find the climate entity and the diagnostics sensor of a thermostat.
 *
 * The sensor is the `sensor` of the SmartPI platform on the device of the thermostat. When the registries do not give it, the
 * thermostat publishes its entity id in `specific_states.regulation_diagnostics`.
 *
 * @param hass - The state of Home Assistant.
 * @param thermostatId - The configuration entry of the thermostat (not its `climate` entity).
 */
export function findSmartPiEntities(hass: Hass, thermostatId: string): SmartPiEntities {
  const entry = getEntryEntities(hass, thermostatId);
  const fromRegistry = entry.entities.find((entity) => entity.domain === "sensor" && entity.platform === SMARTPI_PLATFORM)?.entityId;
  if (fromRegistry !== undefined) {
    return { climate: entry.climate, sensor: fromRegistry };
  }
  const specific = recordOf(hass.states[entry.climate ?? ""]?.attributes["specific_states"]);
  return { climate: entry.climate, sensor: textOf(specific?.["regulation_diagnostics"]) };
}

/** The visibility condition of the widgets: the thermostat uses SmartPI and its diagnostics sensor is found. */
export function isSmartPiVisible(hass: Hass, thermostatId: string, values: ConfigValues | undefined): boolean {
  return isSmartPiThermostat(values) && findSmartPiEntities(hass, thermostatId).sensor !== undefined;
}

/**
 * Read the published diagnostics from the state of the diagnostics sensor.
 *
 * @returns Undefined when the sensor is `inactive`, `unknown`, `unavailable`, absent, or has no `live` attribute.
 */
export function readDiagnostics(state: HassState | undefined): SmartPiDiagnostics | undefined {
  if (state === undefined || NO_DATA_STATES.has(state.state)) {
    return undefined;
  }
  const live = recordOf(state.attributes["live"]);
  if (live === undefined) {
    return undefined;
  }
  const summary = recordOf(live["summary"]);
  const learning = recordOf(live["learning"]);
  const power = recordOf(live["power"]);
  const temperature = recordOf(live["temperature"]);
  const calibration = recordOf(live["calibration"]);
  return {
    step: textOf(summary?.["step"]),
    progress: numberOf(summary?.["step_progress_percent"]),
    activity: textOf(summary?.["activity"]),
    waitingFor: textOf(summary?.["waiting_for"]),
    stage: textOf(learning?.["stage"]),
    pulsesDone: numberOf(recordOf(learning?.["start"])?.["pulses_done"]),
    powerPercent: numberOf(power?.["applied_percent"]),
    indoor: numberOf(temperature?.["indoor"]),
    setpoint: numberOf(temperature?.["setpoint"]),
    calibrationState: textOf(calibration?.["state"]),
    calibrationAutomatic: typeof calibration?.["automatic"] === "boolean" ? calibration["automatic"] : undefined,
    calibrationWaitingReason: textOf(calibration?.["waiting_reason"]),
  };
}
