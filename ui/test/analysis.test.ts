/**
 * The analysis page: its entry in the menu of a thermostat, the values it reads, the configuration of its charts and its drawing.
 *
 * The history element is not defined here: the page sets its properties, which the tests read, without fetching any history.
 */

import { defineTranslations } from "@vtherm/dashboard-sdk";
import { createFakeHass, createFakeHost } from "@vtherm/dashboard-sdk/testing";
import type { FakeHass, FakeHost } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { HISTORY_HOURS, analysisCharts, readAnalysis } from "../src/analysis.js";
import { SmartPiAnalysisPage } from "../src/analysis-page.js";
import { translations } from "../src/translations.js";
import { SENSOR, THERMOSTAT_ID, liveBlock, mount, registerThermostat, textOf } from "./helpers.js";

const PLUGIN_ID = "vtherm_smartpi";
const PAGE = "vtherm-smartpi-analysis";

if (customElements.get(PAGE) === undefined) {
  customElements.define(PAGE, SmartPiAnalysisPage);
}

/** A `live` block with the room model and the learning counts. A and B are published per minute. */
function modelLive(learning: Record<string, unknown> = {}, model: Record<string, unknown> = {}, calibration?: Record<string, unknown>): Record<string, unknown> {
  return liveBlock({
    ...(calibration === undefined ? {} : { calibration }),
    model: { a: 0.03, b: 0.0005, tau_min: 2000, tau_reliable: true, dead_time_s: 600, response_time_constant_s: 7200, ...model },
    learning: {
      stage: "learning",
      block_reason: null,
      accepted_updates_a: 12,
      accepted_updates_b: 40,
      history_target: 31,
      emea_samples_a: 3,
      emea_samples_b: 5,
      bootstrap_target_a: 5,
      bootstrap_target_b: 5,
      ...learning,
    },
  });
}

const state = (live: Record<string, unknown> | undefined) => ({ entity_id: SENSOR, state: "learning", attributes: live === undefined ? {} : { live } });

describe("the values of the page", () => {
  it("shows A and B per hour, and the time constant in hours while it is reliable", () => {
    const values = readAnalysis(state(modelLive()) as never);
    expect(values?.a).toBeCloseTo(1.8);
    expect(values?.b).toBeCloseTo(0.03);
    expect(values?.tauHours).toBeCloseTo(2000 / 60);
    expect(values?.deadTimeSeconds).toBe(600);
    expect(values?.responseSeconds).toBe(7200);
    const unreliable = readAnalysis(state(modelLive({}, { tau_min: 9999, tau_reliable: false })) as never);
    expect(unreliable?.tauHours).toBeUndefined();
    expect(unreliable?.tauReliable).toBe(false);
  });

  it("counts the bootstrap samples during the bootstrap, the accepted updates afterwards", () => {
    expect(readAnalysis(state(modelLive({ stage: "bootstrap" })) as never)).toMatchObject({ countA: 3, countB: 5, targetA: 5, targetB: 5 });
    expect(readAnalysis(state(modelLive()) as never)).toMatchObject({ countA: 12, countB: 40, targetA: 31, targetB: 31 });
  });

  it("keeps missing values missing, and gives nothing without diagnostics", () => {
    const values = readAnalysis(state(liveBlock()) as never);
    expect(values).toMatchObject({ a: undefined, b: undefined, tauHours: undefined, deadTimeSeconds: undefined, countA: undefined });
    expect(readAnalysis(state(undefined) as never)).toBeUndefined();
    expect(readAnalysis(undefined)).toBeUndefined();
  });
});

/** The value shown under a label of the page, whitespace collapsed. */
function field(element: HTMLElement, label: string): string | undefined {
  const row = [...(element.shadowRoot?.querySelectorAll("dl > div") ?? [])].find((div) => div.querySelector("dt")?.textContent === label);
  return row?.querySelector("dd")?.textContent?.replace(/\s+/g, " ").trim();
}

/** A `calibration` block of a calibration that confirmed the response. */
const CALIBRATION = {
  state: "idle",
  automatic: true,
  result: "response confirmed",
  response_confirmed: true,
  responses_read: 2,
  heating_rate_reading: "agree",
  pulses_done: 2,
  interruptions: [
    { reason: "setpoint change", at: "2026-12-10T22:15:00" },
    { reason: "something new", at: "2026-12-10T23:30:00" },
  ],
  automatic_status: "not needed",
  last_time: "2026-12-11T03:20:00",
};

describe("the calibration values", () => {
  it("reads every published field", () => {
    const values = readAnalysis(state(modelLive({}, {}, CALIBRATION)) as never);
    expect(values?.calibration).toEqual({
      result: "response confirmed",
      responseConfirmed: true,
      responsesRead: 2,
      heatingRateReading: "agree",
      pulsesDone: 2,
      interruptions: [
        { reason: "setpoint change", at: "2026-12-10T22:15:00" },
        { reason: "something new", at: "2026-12-10T23:30:00" },
      ],
      automaticStatus: "not needed",
      lastTime: "2026-12-11T03:20:00",
    });
  });

  it("keeps null and absent fields missing, never zero or false", () => {
    const nulls = { result: null, response_confirmed: null, responses_read: null, heating_rate_reading: null, interruptions: null, last_time: null };
    for (const block of [nulls, undefined]) {
      expect(readAnalysis(state(modelLive({}, {}, block)) as never)?.calibration).toEqual({
        result: undefined,
        responseConfirmed: undefined,
        responsesRead: undefined,
        heatingRateReading: undefined,
        pulsesDone: undefined,
        interruptions: undefined,
        automaticStatus: undefined,
        lastTime: undefined,
      });
    }
  });
});

describe("the charts", () => {
  const labels = { a: "A", b: "B", stage: "Stage", block: "Block", kp: "Kp", ki: "Ki", integral: "Integral" };
  const charts = analysisCharts(SENSOR, labels);

  it("cover 24 hours, as charts only, without date picker or tools", () => {
    for (const chart of Object.values(charts)) {
      expect(chart.hours).toBe(HISTORY_HOURS);
      expect(chart).toMatchObject({
        showDatePicker: false,
        showEntityPicker: false,
        showImportButton: false,
        showExportButton: false,
        showTimeRangeSelector: false,
        showLineModeButtons: false,
      });
    }
  });

  it("read recorded leaves of the history attribute that SmartPI publishes", () => {
    // The leaves of the recorded `history` attribute, built by `smartpi/diagnostic_history.py` (the tests run from `ui/`).
    const publisher = readFileSync(resolve(process.cwd(), "../custom_components/vtherm_smartpi/smartpi/diagnostic_history.py"), "utf8");
    for (const chart of Object.values(charts)) {
      for (const series of chart.series ?? []) {
        expect(series.entity).toBe(SENSOR);
        const path = series.attribute as string[];
        expect(path[0]).toBe("history");
        expect(path).toHaveLength(3);
        expect(publisher).toContain(`"${path[2]}":`);
      }
    }
  });

  it("show A and B per hour on one panel with the learning bands, Kp and Ki together, the integral alone", () => {
    expect(charts.model.series?.map((series) => [series.attribute, series.group, series.multiplier])).toEqual([
      [["history", "model", "a"], "coefficients", 60],
      [["history", "model", "b"], "coefficients", 60],
      [["history", "learning", "stage"], "coefficients", undefined],
      [["history", "learning", "block_reason"], "coefficients", undefined],
    ]);
    expect(charts.gains.series?.map((series) => series.attribute)).toEqual([
      ["history", "control", "kp"],
      ["history", "control", "ki"],
    ]);
    expect(charts.integral.series?.map((series) => [series.attribute, series.unit])).toEqual([[["history", "temperature", "integral_error"], "°C·min"]]);
  });
});

describe("the page", () => {
  let hass: FakeHass;

  beforeEach(async () => {
    hass = createFakeHass();
    await translations.setLanguage("en");
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("shows the two widgets of the overview at the top, with the thermostat", async () => {
    registerThermostat(hass, modelLive());
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    const summary = element.shadowRoot?.querySelector(".summary");
    for (const tag of ["vtherm-smartpi-status-widget", "vtherm-smartpi-heating-widget"]) {
      const widget = summary?.querySelector(tag) as unknown as { thermostatId: string; hass: unknown } | null;
      expect(widget?.thermostatId).toBe(THERMOSTAT_ID);
      expect(widget?.hass).toBe(hass);
    }
    expect(element.shadowRoot?.querySelector("h1")?.textContent).toBe("SmartPI regulation");
    // The summary comes first, before the room model.
    expect(element.shadowRoot?.querySelector(".cards")?.firstElementChild?.classList.contains("summary")).toBe(true);
  });

  it("shows the room model, the learning and three charts", async () => {
    registerThermostat(hass, modelLive());
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    const text = textOf(element);
    expect(text).toContain("1.80 °C/h");
    expect(text).toContain("0.030 h⁻¹");
    expect(text).toContain("33.3 h");
    expect(text).toContain("10 min");
    expect(text).toContain("2.0 h");
    expect(text).toContain("Active");
    expect(text).toContain("12 / 31");
    expect(text).toContain("40 / 31");
    const charts = [...(element.shadowRoot?.querySelectorAll("vtherm-smartpi-history") ?? [])] as unknown as Array<{ config: { hours: number } }>;
    expect(charts).toHaveLength(3);
    expect(charts.every((chart) => chart.config.hours === 24)).toBe(true);
    // Each card draws its own frame: the dashboard adds none around a menu page. Two widgets, the model, two chart cards.
    expect(element.shadowRoot?.querySelectorAll("ha-card")).toHaveLength(5);
  });

  it("says the time constant is not reliable yet, and names the cause of a suspended learning", async () => {
    registerThermostat(hass, modelLive({ block_reason: "disturbance" }, { tau_min: 9999, tau_reliable: false }));
    const text = textOf(await mount<SmartPiAnalysisPage>(PAGE, hass));
    expect(text).toContain("not reliable yet");
    expect(text).toContain("Disturbance reported");
  });

  it("shows the calibration block with its values in plain words", async () => {
    registerThermostat(hass, modelLive({}, {}, CALIBRATION));
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(element.shadowRoot?.querySelector("h3:last-of-type")?.textContent).toBe("Calibration");
    expect(field(element, "Response confirmed (dead time and emitter lag)")).toBe("Yes");
    expect(field(element, "Last result")).toBe("Response confirmed");
    expect(field(element, "Responses read")).toBe("2");
    expect(field(element, "Heating rate readings")).toBe("Readings agree");
    expect(field(element, "Pulses done")).toBe("2");
    expect(field(element, "Automatic calibration")).toBe("Not needed");
    const items = [...(element.shadowRoot?.querySelectorAll("dd li") ?? [])].map((item) => item.textContent?.replace(/\s+/g, " ").trim() ?? "");
    expect(items).toHaveLength(2);
    // A known reason is translated, an unknown one shown as it is; the time follows in the locale format.
    expect(items[0]).toMatch(/^Setpoint change \(.*2026.*\)$/);
    expect(items[1]).toMatch(/^something new \(.*2026.*\)$/);
    expect(field(element, "Last calibration")).toMatch(/2026/);
  });

  it("shows a response that was not confirmed, and the words of an earlier version", async () => {
    const block = { ...CALIBRATION, result: "pulses done", response_confirmed: false, heating_rate_reading: "disagree", automatic_status: "attempts used", interruptions: [] };
    registerThermostat(hass, modelLive({}, {}, block));
    let element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(field(element, "Last result")).toBe("Three pulses done, response not confirmed");
    expect(field(element, "Response confirmed (dead time and emitter lag)")).toBe("No");
    expect(field(element, "Heating rate readings")).toBe("Readings disagree");
    expect(field(element, "Interrupted pulses")).toBe("none");
    expect(field(element, "Automatic calibration")).toBe("Attempts used");
    document.body.replaceChildren();
    registerThermostat(hass, modelLive({}, {}, { ...CALIBRATION, result: "readings agree", automatic_status: "waiting: quiet night (first model not measured)" }));
    element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(field(element, "Last result")).toBe("Readings agreed");
    expect(field(element, "Automatic calibration")).toBe("Waiting for a quiet night (response not confirmed)");
  });

  it("shows the dash for a calibration that never ran, and unknown codes as they are", async () => {
    registerThermostat(hass, modelLive({}, {}, { result: null, response_confirmed: null, responses_read: null, heating_rate_reading: null, pulses_done: null, interruptions: null, automatic_status: "brand new status", last_time: null }));
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(field(element, "Last result")).toMatch(/^—/);
    expect(field(element, "Response confirmed (dead time and emitter lag)")).toMatch(/^—/);
    expect(field(element, "Responses read")).toMatch(/^—/);
    expect(field(element, "Heating rate readings")).toMatch(/^—/);
    expect(field(element, "Pulses done")).toMatch(/^—/);
    expect(field(element, "Interrupted pulses")).toMatch(/^—/);
    expect(field(element, "Last calibration")).toMatch(/^—/);
    expect(field(element, "Automatic calibration")).toBe("brand new status");
  });

  it.each([
    ["setpoint change", "Setpoint change"],
    ["thermostat stopped", "Thermostat stopped"],
    ["mode change", "Mode change"],
    ["learning paused", "Learning paused"],
    ["heating unavailable", "Heating unavailable"],
    ["disturbance", "Disturbance"],
    ["water temperature missing", "Water temperature missing"],
    ["waiting for water sample", "Waiting for a water sample"],
  ])("translates the interruption reason %s", async (reason, text) => {
    registerThermostat(hass, modelLive({}, {}, { ...CALIBRATION, interruptions: [{ reason, at: "2026-12-10T22:15:00" }] }));
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(element.shadowRoot?.querySelector("dd li")?.textContent).toContain(text);
  });

  it.each([
    ["not needed", "Not needed"],
    ["waiting: 3 days after the update", "Waiting: 3 days after the update"],
    ["waiting: quiet night", "Waiting for a quiet night"],
    ["waiting: quiet night (response not confirmed)", "Waiting for a quiet night (response not confirmed)"],
    ["in progress", "In progress"],
    ["attempts used", "Attempts used"],
    ["home position unknown", "Home location unknown"],
  ])("translates the automatic status %s", async (status, text) => {
    registerThermostat(hass, modelLive({}, {}, { ...CALIBRATION, automatic_status: status }));
    expect(field(await mount<SmartPiAnalysisPage>(PAGE, hass), "Automatic calibration")).toBe(text);
  });

  it("keeps the same chart configuration while the sensor changes, so that the history is not fetched again", async () => {
    registerThermostat(hass, modelLive());
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    const first = (element.shadowRoot?.querySelector("vtherm-smartpi-history") as unknown as { config: unknown }).config;
    hass.setState(SENSOR, "learning", { live: modelLive({ accepted_updates_a: 13 }) });
    element.hass = { ...hass } as never;
    await element.updateComplete;
    expect(textOf(element)).toContain("13 / 31");
    const second = (element.shadowRoot?.querySelector("vtherm-smartpi-history") as unknown as { config: unknown }).config;
    expect(second).toBe(first);
  });

  it("shows a framed note and no chart without diagnostics", async () => {
    registerThermostat(hass, null);
    const element = await mount<SmartPiAnalysisPage>(PAGE, hass);
    expect(element.shadowRoot?.querySelectorAll("ha-card")).toHaveLength(1);
    expect(element.shadowRoot?.querySelector("h1")?.textContent).toBe("SmartPI regulation");
    expect(element.shadowRoot?.querySelector("vtherm-smartpi-history")).toBeNull();
  });
});

describe("the entry of the menu", () => {
  let host: FakeHost;

  beforeEach(async () => {
    host = createFakeHost({ knownPlugins: ["core", PLUGIN_ID] });
    // The overview of a thermostat that the page is placed after.
    host.registerPlugin({
      id: "core",
      translations: defineTranslations({ title: "Title" }),
      contributions: { thermostat_config: [{ id: "core.page.thermostat_overview", title: "title", component: "core-overview" }] },
    });
    host.install();
    vi.resetModules();
    await import("../src/main.js");
  });

  afterEach(() => {
    host.uninstall();
  });

  it("is a read-only page of the menu of a thermostat, right under its overview and without a heading", () => {
    const entry = host.resolved("thermostat_config").find((candidate) => candidate.id === `${PLUGIN_ID}.tab.analysis`);
    expect(entry?.contribution).toMatchObject({
      title: "analysis.title",
      icon: "mdi:chart-line",
      placement: { after: "core.page.thermostat_overview" },
      component: PAGE,
      save_actions: "component",
    });
    expect((entry?.contribution as unknown as Record<string, unknown>)["group"]).toBeUndefined();
    expect(customElements.get(PAGE)).toBeDefined();
    expect(customElements.get("vtherm-smartpi-history")).toBeDefined();
  });

  it("is visible only for a SmartPI thermostat whose diagnostics sensor is found", () => {
    const entries = host.resolved("thermostat_config").filter((candidate) => candidate.id === `${PLUGIN_ID}.tab.analysis`);
    const context = (values: Record<string, unknown>) => ({ hass: host.hass, thermostatId: THERMOSTAT_ID, thermostatType: "over_switch" as const, values, centralValues: {} });
    expect(host.visible(entries, context({ proportional_function: "smartpi" }))).toHaveLength(0);
    registerThermostat(host.hass, modelLive());
    expect(host.visible(entries, context({ proportional_function: "smartpi" }))).toHaveLength(1);
    expect(host.visible(entries, context({ proportional_function: "tpi" }))).toHaveLength(0);
    // The other contributions are placed after native ones that this test does not register: only this entry is checked.
    expect(host.issues().filter((issue) => issue.contributionId === `${PLUGIN_ID}.tab.analysis`)).toEqual([]);
  });
});
