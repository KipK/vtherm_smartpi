/**
 * Pure reading of the values of the analysis page and the configuration of its charts.
 *
 * The values come from the published diagnostics (`live`), the charts from the recorded `history` attribute of the same sensor.
 * Nothing here calls the server or touches the DOM.
 */

import type { BetterHistoryConfig, SeriesConfig } from "@kipk/ha-better-history";
import type { HassState } from "@vtherm/dashboard-sdk";

import { numberOf, recordOf, textOf } from "./entities.js";

/** The charts cover the last 24 hours: no date picker is shown. */
export const HISTORY_HOURS = 24;

/** SmartPI publishes A and B per minute: the page shows them per hour, as Equinox does. */
const PER_HOUR = 60;

/** The learning stage whose counts are the bootstrap samples; the other stages count the accepted updates. */
const BOOTSTRAP_STAGE = "bootstrap";

/** A pulse of a calibration that was cut short. */
export interface CalibrationInterruption {
  readonly reason: string;
  /** When it happened, as published (a date and time), undefined when not published. */
  readonly at: string | undefined;
}

/** The last calibration. A value is undefined when it is not published. */
export interface CalibrationValues {
  /** How the last calibration ended, or `in progress`. */
  readonly result: string | undefined;
  /** Whether the response model (dead time and emitter lag) was confirmed by the calibration. */
  readonly responseConfirmed: boolean | undefined;
  /** The responses of the calibration that the response model took. */
  readonly responsesRead: number | undefined;
  /** What the readings of the heating rate said (`agree`, `disagree`, `not read`). */
  readonly heatingRateReading: string | undefined;
  readonly pulsesDone: number | undefined;
  /** The interrupted pulses, undefined when the list is not published. */
  readonly interruptions: readonly CalibrationInterruption[] | undefined;
  /** Where the automatic calibration stands. */
  readonly automaticStatus: string | undefined;
  /** When the last calibration ended, as published. */
  readonly lastTime: string | undefined;
}

/** The values of the room model and of the learning. A value is undefined when it is not published. */
export interface AnalysisValues {
  /** A, in °C per hour at full power. */
  readonly a: number | undefined;
  /** B, per hour. */
  readonly b: number | undefined;
  /** The time constant of the room in hours, undefined while SmartPI does not hold it reliable. */
  readonly tauHours: number | undefined;
  /** Whether SmartPI holds the time constant reliable. */
  readonly tauReliable: boolean;
  /** The dead time of the response model, in seconds. */
  readonly deadTimeSeconds: number | undefined;
  /** The response time constant of the response model, in seconds. */
  readonly responseSeconds: number | undefined;
  /** Why the learning is suspended, undefined while it runs. */
  readonly blockReason: string | undefined;
  /** The measurements of A and B and their target for the current stage. */
  readonly countA: number | undefined;
  readonly countB: number | undefined;
  readonly targetA: number | undefined;
  readonly targetB: number | undefined;
  /** The calibration. */
  readonly calibration: CalibrationValues;
}

/** A value per hour from a value per minute. */
function perHour(value: number | undefined): number | undefined {
  return value === undefined ? undefined : value * PER_HOUR;
}

/** Read the calibration block of `live`; an entry of the interruptions without a reason is dropped. */
function readCalibration(block: Readonly<Record<string, unknown>> | undefined): CalibrationValues {
  const list = block?.["interruptions"];
  const interruptions = Array.isArray(list)
    ? list.flatMap((item): CalibrationInterruption[] => {
        const entry = recordOf(item);
        const reason = textOf(entry?.["reason"]);
        return reason === undefined ? [] : [{ reason, at: textOf(entry?.["at"]) }];
      })
    : undefined;
  return {
    result: textOf(block?.["result"]),
    responseConfirmed: typeof block?.["response_confirmed"] === "boolean" ? block["response_confirmed"] : undefined,
    responsesRead: numberOf(block?.["responses_read"]),
    heatingRateReading: textOf(block?.["heating_rate_reading"]),
    pulsesDone: numberOf(block?.["pulses_done"]),
    interruptions,
    automaticStatus: textOf(block?.["automatic_status"]),
    lastTime: textOf(block?.["last_time"]),
  };
}

/**
 * Read the values of the page from the state of the diagnostics sensor.
 *
 * @returns Undefined when the sensor has no `live` attribute.
 */
export function readAnalysis(state: HassState | undefined): AnalysisValues | undefined {
  const live = recordOf(state?.attributes["live"]);
  if (live === undefined) {
    return undefined;
  }
  const model = recordOf(live["model"]);
  const learning = recordOf(live["learning"]);
  const tauReliable = model?.["tau_reliable"] === true;
  const tauMinutes = numberOf(model?.["tau_min"]);
  const bootstrap = textOf(learning?.["stage"]) === BOOTSTRAP_STAGE;
  return {
    a: perHour(numberOf(model?.["a"])),
    b: perHour(numberOf(model?.["b"])),
    tauHours: tauReliable && tauMinutes !== undefined ? tauMinutes / 60 : undefined,
    tauReliable,
    deadTimeSeconds: numberOf(model?.["dead_time_s"]),
    responseSeconds: numberOf(model?.["response_time_constant_s"]),
    blockReason: textOf(learning?.["block_reason"]),
    countA: numberOf(learning?.[bootstrap ? "emea_samples_a" : "accepted_updates_a"]),
    countB: numberOf(learning?.[bootstrap ? "emea_samples_b" : "accepted_updates_b"]),
    targetA: numberOf(learning?.[bootstrap ? "bootstrap_target_a" : "history_target"]),
    targetB: numberOf(learning?.[bootstrap ? "bootstrap_target_b" : "history_target"]),
    calibration: readCalibration(recordOf(live["calibration"])),
  };
}

/** The labels of the series, translated by the caller. */
export interface SeriesLabels {
  readonly a: string;
  readonly b: string;
  readonly stage: string;
  readonly block: string;
  readonly kp: string;
  readonly ki: string;
  readonly integral: string;
}

/** The three charts of the page. */
export interface AnalysisCharts {
  readonly model: BetterHistoryConfig;
  readonly gains: BetterHistoryConfig;
  readonly integral: BetterHistoryConfig;
}

/** A chart of the last 24 hours without date picker or tools: the chart only, as in Equinox. */
function chart(series: SeriesConfig[]): BetterHistoryConfig {
  return {
    hours: HISTORY_HOURS,
    showDatePicker: false,
    showEntityPicker: false,
    showImportButton: false,
    showExportButton: false,
    showTimeRangeSelector: false,
    showLineModeButtons: false,
    showLegend: true,
    showTooltip: true,
    showScale: true,
    showGrid: true,
    series,
  };
}

/** A series of a leaf of the recorded `history` attribute of the diagnostics sensor. */
function leaf(sensor: string, path: string, label: string, group: string, extra: Partial<SeriesConfig> = {}): SeriesConfig {
  return { entity: sensor, attribute: ["history", ...path.split("/")], label, group, forced: true, ...extra };
}

/**
 * The charts of the page for one diagnostics sensor.
 *
 * A and B share one panel with their two units, with the learning stage and the cause of a suspension as text bands. Kp and Ki
 * share a second chart; the integral, in °C·min, has its own.
 */
export function analysisCharts(sensor: string, labels: SeriesLabels): AnalysisCharts {
  return {
    model: chart([
      leaf(sensor, "model/a", labels.a, "coefficients", { unit: "°C/h", multiplier: PER_HOUR }),
      leaf(sensor, "model/b", labels.b, "coefficients", { unit: "h⁻¹", multiplier: PER_HOUR }),
      leaf(sensor, "learning/stage", labels.stage, "coefficients"),
      leaf(sensor, "learning/block_reason", labels.block, "coefficients"),
    ]),
    gains: chart([
      leaf(sensor, "control/kp", labels.kp, "gains", { unit: "1/°C" }),
      leaf(sensor, "control/ki", labels.ki, "gains", { unit: "1/(°C·min)" }),
    ]),
    integral: chart([leaf(sensor, "temperature/integral_error", labels.integral, "integral", { unit: "°C·min" })]),
  };
}
