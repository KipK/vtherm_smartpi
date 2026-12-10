import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import { describe, expect, it } from "vitest";

import { MISSING, deviation, formatNumber, formatPercent, formatSpread, formatTemperature } from "../src/format.js";

const hass = createFakeHass();

describe("the formats", () => {
  it("shows a dash for a missing or non-finite value, never zero", () => {
    expect(formatNumber(undefined, hass, 1)).toBe(MISSING);
    expect(formatNumber(Number.NaN, hass, 1)).toBe(MISSING);
    expect(formatPercent(undefined, hass)).toBe(MISSING);
    expect(formatTemperature(undefined, hass, 1, true)).toBe(MISSING);
    expect(formatSpread(undefined, hass)).toBe(MISSING);
  });

  it("signs a deviation and keeps the unit of Home Assistant", () => {
    expect(formatTemperature(0.34, hass, 1, true)).toBe("+0.3 °C");
    expect(formatTemperature(-0.34, hass, 1, true)).toBe("-0.3 °C");
    expect(formatTemperature(0.01, hass, 1, true)).toBe("0.0 °C");
    const fahrenheit = { ...hass, config: { unit_system: { temperature: "°F" } } };
    expect(formatTemperature(0.4, fahrenheit, 1, true)).toBe("+0.4 °F");
  });

  it("shows a typical deviation with two decimals and a plus-minus sign", () => {
    expect(formatSpread(0.123, hass)).toBe("±0.12 °C");
    expect(formatSpread(-0.1, hass)).toBe("±0.10 °C");
  });

  it("follows the number format of the language", () => {
    expect(formatTemperature(0.3, { ...hass, language: "fr", locale: { language: "fr" } }, 1, true)).toBe("+0,3 °C");
  });

  it("computes the deviation only when both values are known", () => {
    expect(deviation(20.5, 20)).toBeCloseTo(0.5);
    expect(deviation(undefined, 20)).toBeUndefined();
    expect(deviation(20, undefined)).toBeUndefined();
  });
});
