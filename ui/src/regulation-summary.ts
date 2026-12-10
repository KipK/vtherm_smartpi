/**
 * The 24 hour summary of the regulation, computed from the recorded history of the diagnostics sensor.
 *
 * The functions are pure: they read samples and return numbers. A sample holds until the next one. The time that does not say how
 * well the regulation holds the setpoint is left out: the thermostat off, the discovery cycles and the calibration pulses, a sample
 * without a temperature or a setpoint, and the rise after a setpoint change, which lasts until the room reaches the new setpoint.
 */

/** The integral mode that the regulation publishes while the thermostat is off. */
export const MODE_OFF = "I:FREEZE(hvac_off)";

/** The phases of the regulation that do not hold a setpoint: the discovery on/off cycles and the calibration pulses. */
export const EXCLUDED_PHASES: ReadonlySet<string> = new Set(["Hysteresis", "Calibration"]);

/** A setpoint step smaller than this (in degrees) is not a setpoint change. */
export const SETPOINT_CHANGE = 0.05;

/** The settled time needed before the summary means something, in seconds. */
export const MIN_KEPT_SECONDS = 3600;

/** The length of the summary window, in seconds. */
export const WINDOW_SECONDS = 24 * 3600;

/** One recorded state of the diagnostics sensor. */
export interface HistorySample {
  /** When the state was written, in seconds since the epoch. */
  readonly time: number;
  readonly indoor: number | undefined;
  readonly setpoint: number | undefined;
  readonly integralMode: string | undefined;
  readonly phase: string | undefined;
}

/** What `summarize` gives. */
export interface RegulationSummary {
  /** The time kept after the exclusions, in seconds. */
  readonly keptSeconds: number;
  /** Whether enough settled time was kept (at least one hour) for the two values to mean something. */
  readonly enough: boolean;
  /** The time-weighted median of the absolute deviation, undefined when not enough time was kept. */
  readonly typicalDeviation: number | undefined;
  /** The largest overshoot over the kept time, negative when the room never passed the setpoint; undefined when not enough time was kept. */
  readonly largestOvershoot: number | undefined;
}

/** What `summarize` is given besides the samples. */
export interface SummaryOptions {
  /** The end of the window, in seconds since the epoch: the last sample holds until then. */
  readonly end: number;
  /** The start of the window; the time before it is ignored. Defaults to 24 hours before `end`. */
  readonly start?: number;
  /** Whether the thermostat cools: the overshoot is then the setpoint minus the room temperature. */
  readonly cool?: boolean;
}

/** A finite number or undefined. */
function finite(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** A plain object, or undefined. */
function record(value: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof value === "object" && value !== null ? (value as Readonly<Record<string, unknown>>) : undefined;
}

/**
 * Turn the rows of the history of Home Assistant (`history/history_during_period` with the attributes) into samples.
 *
 * A row without a time (`lu`, in seconds) is dropped. A missing or non-numeric value stays undefined, never zero.
 */
export function parseHistory(rows: unknown): HistorySample[] {
  if (!Array.isArray(rows)) {
    return [];
  }
  const samples: HistorySample[] = [];
  for (const row of rows) {
    const entry = record(row);
    const time = finite(entry?.["lu"]);
    if (entry === undefined || time === undefined) {
      continue;
    }
    const history = record(record(entry["a"])?.["history"]);
    const temperature = record(history?.["temperature"]);
    const mode = temperature?.["integral_mode"];
    const phase = record(history?.["control"])?.["phase"];
    samples.push({
      time,
      indoor: finite(temperature?.["indoor"]),
      setpoint: finite(temperature?.["setpoint"]),
      integralMode: typeof mode === "string" ? mode : undefined,
      phase: typeof phase === "string" ? phase : undefined,
    });
  }
  return samples;
}

/** The sign of a number: -1, 0 or 1. */
function signOf(value: number): -1 | 0 | 1 {
  return value > 0 ? 1 : value < 0 ? -1 : 0;
}

/** A piece of kept time: how long and how far the room was from the setpoint. */
interface Kept {
  readonly seconds: number;
  /** indoor - setpoint. */
  readonly error: number;
}

/**
 * The samples with the time they hold and whether that time is kept, in order.
 *
 * A transition starts at a sample whose setpoint differs from the previous setpoint by at least `SETPOINT_CHANGE`, and ends at
 * the first sample where the sign of `indoor - setpoint` differs from the sign it had at the start: the room reaches the new
 * setpoint (the difference becomes zero) or crosses it. The sample that ends it is kept. When the room is already at the new
 * setpoint at the start, there is no transition.
 */
function keptPieces(samples: readonly HistorySample[], start: number, end: number): Kept[] {
  const ordered = [...samples].sort((a, b) => a.time - b.time);
  const pieces: Kept[] = [];
  let previousSetpoint: number | undefined;
  let inTransition = false;
  // The sign of the error when the transition started; undefined while the first temperature of the transition is awaited.
  let startSign: -1 | 0 | 1 | undefined;
  ordered.forEach((sample, index) => {
    const { indoor, setpoint } = sample;
    if (setpoint !== undefined) {
      if (previousSetpoint !== undefined && Math.abs(setpoint - previousSetpoint) >= SETPOINT_CHANGE - 1e-9) {
        inTransition = true;
        startSign = undefined;
      }
      previousSetpoint = setpoint;
    }
    let transitionEnds = false;
    if (inTransition && indoor !== undefined && setpoint !== undefined) {
      const sign = signOf(indoor - setpoint);
      if (startSign === undefined) {
        startSign = sign;
        transitionEnds = sign === 0;
      } else {
        transitionEnds = sign !== startSign;
      }
      if (transitionEnds) {
        inTransition = false;
      }
    }
    const from = Math.max(sample.time, start);
    const to = Math.min(ordered[index + 1]?.time ?? end, end);
    const seconds = to - from;
    const usable =
      seconds > 0 &&
      indoor !== undefined &&
      setpoint !== undefined &&
      sample.integralMode !== MODE_OFF &&
      !(sample.phase !== undefined && EXCLUDED_PHASES.has(sample.phase)) &&
      !inTransition;
    if (usable) {
      pieces.push({ seconds, error: (indoor as number) - (setpoint as number) });
    }
  });
  return pieces;
}

/** The time-weighted median of the values: the smallest value at which half of the total time is reached. */
function weightedMedian(values: readonly { readonly value: number; readonly seconds: number }[]): number | undefined {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const total = sorted.reduce((sum, item) => sum + item.seconds, 0);
  if (total <= 0) {
    return undefined;
  }
  let accumulated = 0;
  for (const item of sorted) {
    accumulated += item.seconds;
    if (accumulated >= total / 2) {
      return item.value;
    }
  }
  return sorted[sorted.length - 1]?.value;
}

/**
 * Summarize how the regulation held the setpoint over the window.
 *
 * @param samples - The recorded states, in any order.
 * @param options - The end of the window and whether the thermostat cools.
 */
export function summarize(samples: readonly HistorySample[], options: SummaryOptions): RegulationSummary {
  const start = options.start ?? options.end - WINDOW_SECONDS;
  const pieces = keptPieces(samples, start, options.end);
  const keptSeconds = pieces.reduce((sum, piece) => sum + piece.seconds, 0);
  if (keptSeconds < MIN_KEPT_SECONDS) {
    return { keptSeconds, enough: false, typicalDeviation: undefined, largestOvershoot: undefined };
  }
  const sign = options.cool === true ? -1 : 1;
  const typicalDeviation = weightedMedian(pieces.map((piece) => ({ value: Math.abs(piece.error), seconds: piece.seconds })));
  let largestOvershoot = Number.NEGATIVE_INFINITY;
  for (const piece of pieces) {
    largestOvershoot = Math.max(largestOvershoot, sign * piece.error);
  }
  return { keptSeconds, enough: true, typicalDeviation, largestOvershoot };
}
