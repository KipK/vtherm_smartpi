import { describe, expect, it } from "vitest";

import { MIN_KEPT_SECONDS, parseHistory, summarize } from "../src/regulation-summary.js";
import type { HistorySample } from "../src/regulation-summary.js";

const HOUR = 3600;
/** The end of the window of every test: 24 hours after the first sample. */
const END = 24 * HOUR;

/** A sample at `hours` after the start of the window. */
function sample(hours: number, indoor: number | undefined, setpoint: number | undefined, extra: Partial<HistorySample> = {}): HistorySample {
  return { time: hours * HOUR, indoor, setpoint, integralMode: undefined, phase: undefined, ...extra };
}

describe("the summary of the regulation", () => {
  it("is the deviation of the settled time", () => {
    const summary = summarize([sample(0, 20.1, 20)], { end: END });
    expect(summary.enough).toBe(true);
    expect(summary.keptSeconds).toBe(END);
    expect(summary.typicalDeviation).toBeCloseTo(0.1);
    expect(summary.largestOvershoot).toBeCloseTo(0.1);
  });

  it("excludes the rise after a setpoint change, until the room reaches the new setpoint", () => {
    const samples = [
      sample(0, 18, 18), // settled for 2 hours
      sample(2, 18, 20), // the setpoint goes up: the rise starts
      sample(3, 19, 20), // still rising, a large error that must not count
      sample(4, 20, 20), // reaches the setpoint: the rise ends, this sample is kept
      sample(5, 20.2, 20),
    ];
    const summary = summarize(samples, { end: 7 * HOUR, start: 0 });
    // Kept: 0-2 h (error 0), 4-5 h (error 0), 5-7 h (error 0.2).
    expect(summary.keptSeconds).toBe(5 * HOUR);
    expect(summary.typicalDeviation).toBeCloseTo(0);
    expect(summary.largestOvershoot).toBeCloseTo(0.2);
  });

  it("ends the rise when the room crosses the new setpoint, and counts its overshoot afterwards", () => {
    const samples = [sample(0, 18, 18), sample(1, 18, 20), sample(2, 19.5, 20), sample(3, 20.4, 20), sample(4, 20.1, 20)];
    const summary = summarize(samples, { end: 6 * HOUR, start: 0 });
    // Kept: 0-1 h, then 3-4 h (0.4) and 4-6 h (0.1).
    expect(summary.keptSeconds).toBe(4 * HOUR);
    expect(summary.largestOvershoot).toBeCloseTo(0.4);
  });

  it("excludes the descent after a setpoint drop until the room reaches the new setpoint", () => {
    const samples = [sample(0, 20, 20), sample(1, 20, 18), sample(2, 19, 18), sample(3, 17.9, 18), sample(4, 18, 18)];
    const summary = summarize(samples, { end: 5 * HOUR, start: 0 });
    // Kept: 0-1 h, 3-4 h (heat overshoot of the sample: -0.1), 4-5 h.
    expect(summary.keptSeconds).toBe(3 * HOUR);
    expect(summary.largestOvershoot).toBeCloseTo(0);
  });

  it("does not take a setpoint step smaller than 0.05 for a change", () => {
    const summary = summarize([sample(0, 20, 20), sample(1, 21, 20.04)], { end: 3 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBe(3 * HOUR);
  });

  it("excludes the time the thermostat is off", () => {
    const samples = [sample(0, 20.1, 20), sample(2, 15, 20, { integralMode: "I:FREEZE(hvac_off)" }), sample(10, 20.1, 20)];
    const summary = summarize(samples, { end: 12 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBe(4 * HOUR);
    expect(summary.largestOvershoot).toBeCloseTo(0.1);
  });

  it.each(["Hysteresis", "Calibration"])("excludes the phase %s", (phase) => {
    const samples = [sample(0, 20.1, 20), sample(2, 22, 20, { phase }), sample(4, 20.1, 20)];
    const summary = summarize(samples, { end: 6 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBe(4 * HOUR);
    expect(summary.largestOvershoot).toBeCloseTo(0.1);
  });

  it("excludes a sample without a temperature or without a setpoint", () => {
    const samples = [sample(0, 20.1, 20), sample(2, undefined, 20), sample(3, 20.1, undefined), sample(4, 20.1, 20)];
    const summary = summarize(samples, { end: 6 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBe(4 * HOUR);
  });

  it("weights the median by time", () => {
    // 0.1 for 1 h, 0.3 for 1 h, 0.5 for 3 h: the median of the samples is 0.3, the median of the time is 0.5.
    const samples = [sample(0, 20.1, 20), sample(1, 20.3, 20), sample(2, 20.5, 20)];
    const summary = summarize(samples, { end: 5 * HOUR, start: 0 });
    expect(summary.typicalDeviation).toBeCloseTo(0.5);
  });

  it("takes the absolute deviation for the typical value", () => {
    const samples = [sample(0, 19.7, 20), sample(2, 20.3, 20)];
    expect(summarize(samples, { end: 4 * HOUR, start: 0 }).typicalDeviation).toBeCloseTo(0.3);
  });

  it("gives a negative overshoot when the room stays under the setpoint while heating", () => {
    const summary = summarize([sample(0, 19.7, 20)], { end: END });
    expect(summary.largestOvershoot).toBeCloseTo(-0.3);
  });

  it("counts the overshoot the other way round when the thermostat cools", () => {
    const below = summarize([sample(0, 19.7, 20)], { end: END, cool: true });
    expect(below.largestOvershoot).toBeCloseTo(0.3);
    const above = summarize([sample(0, 20.3, 20)], { end: END, cool: true });
    expect(above.largestOvershoot).toBeCloseTo(-0.3);
  });

  it("gives no values below one hour of kept time", () => {
    const summary = summarize([sample(0, 20.1, 20), sample(0.9, 25, 20, { integralMode: "I:FREEZE(hvac_off)" })], { end: 5 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBeCloseTo(0.9 * HOUR);
    expect(summary.enough).toBe(false);
    expect(summary.typicalDeviation).toBeUndefined();
    expect(summary.largestOvershoot).toBeUndefined();
  });

  it("keeps the values from exactly one hour of kept time", () => {
    const summary = summarize([sample(0, 20.1, 20)], { end: MIN_KEPT_SECONDS, start: 0 });
    expect(summary.enough).toBe(true);
  });

  it("gives nothing without samples", () => {
    const summary = summarize([], { end: END });
    expect(summary.enough).toBe(false);
    expect(summary.keptSeconds).toBe(0);
  });

  it("holds the last sample until the end of the window and ignores the time before its start", () => {
    const summary = summarize([sample(-5, 20.2, 20)], { end: 3 * HOUR, start: 0 });
    expect(summary.keptSeconds).toBe(3 * HOUR);
  });

  it("does not depend on the order of the samples", () => {
    const samples = [sample(2, 20.5, 20), sample(0, 20.1, 20)];
    expect(summarize(samples, { end: 5 * HOUR, start: 0 })).toEqual(summarize([...samples].reverse(), { end: 5 * HOUR, start: 0 }));
  });
});

describe("the reading of the history rows", () => {
  it("reads the attributes of the recorder", () => {
    const rows = [{ s: "learning", lu: 1000, a: { history: { temperature: { indoor: 19.5, setpoint: 20, integral_mode: "I:RUN" }, control: { phase: "Hysteresis" } } } }];
    expect(parseHistory(rows)).toEqual([{ time: 1000, indoor: 19.5, setpoint: 20, integralMode: "I:RUN", phase: "Hysteresis" }]);
  });

  it("keeps a missing value undefined and drops a row without a time", () => {
    const rows = [{ lu: 5, a: { history: { temperature: { indoor: null, setpoint: "20" } } } }, { s: "x", a: {} }, null, { lu: 6 }];
    expect(parseHistory(rows)).toEqual([
      { time: 5, indoor: undefined, setpoint: undefined, integralMode: undefined, phase: undefined },
      { time: 6, indoor: undefined, setpoint: undefined, integralMode: undefined, phase: undefined },
    ]);
  });

  it("gives nothing for an answer that is not a list", () => {
    expect(parseHistory(undefined)).toEqual([]);
    expect(parseHistory({})).toEqual([]);
  });
});
