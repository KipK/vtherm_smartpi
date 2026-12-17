/**
 * The two widgets, drawn from the state of a fake Home Assistant.
 *
 * What matters to a user: a published value is shown, a missing one is shown as a dash and never as zero, an unknown code is shown
 * as it is, and the resume button calls the service.
 */

import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import type { FakeHass } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SmartPiHeatingWidget } from "../src/heating-widget.js";
import { clearHistoryCache } from "../src/history.js";
import { SmartPiStatusWidget } from "../src/status-widget.js";
import { translations } from "../src/translations.js";
import { CLIMATE, SENSOR, liveBlock, mount, registerThermostat, settle, textOf } from "./helpers.js";

const STATUS = "vtherm-smartpi-status-widget";
const HEATING = "vtherm-smartpi-heating-widget";

if (customElements.get(STATUS) === undefined) {
  customElements.define(STATUS, SmartPiStatusWidget);
}
if (customElements.get(HEATING) === undefined) {
  customElements.define(HEATING, SmartPiHeatingWidget);
}

let hass: FakeHass;

beforeEach(async () => {
  hass = createFakeHass();
  clearHistoryCache();
  await translations.setLanguage("en");
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** A `live` block with the summary replaced. */
function withSummary(summary: Record<string, unknown>, learning: Record<string, unknown> = { stage: "learning", start: { pulses_done: 3 } }) {
  return liveBlock({ summary: { step: "learning", step_progress_percent: null, activity: "at setpoint", waiting_for: null, ...summary }, learning });
}

describe("the status widget", () => {
  it("shows the three steps with the current one marked", async () => {
    registerThermostat(hass);
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    const steps = [...(element.shadowRoot?.querySelectorAll("ol.steps li") ?? [])];
    expect(steps.map((step) => step.textContent?.replace(/\s+/g, " ").trim())).toEqual(["Discovery", "Learning (current step)", "Mastered"]);
    expect(steps.map((step) => step.getAttribute("aria-current"))).toEqual([null, "step", null]);
    // The step that is done shows a check, the current one its own icon.
    expect(steps.map((step) => step.querySelector("ha-icon")?.getAttribute("icon"))).toEqual(["mdi:check", "mdi:school-outline", "mdi:check-decagram-outline"]);
    expect(textOf(element)).toContain("SmartPI regulates and refines its model of the room with each valid measurement.");
  });

  it("shows the bootstrap discovery with its progress bar", async () => {
    registerThermostat(hass, withSummary({ step: "discovery", step_progress_percent: 25 }, { stage: "bootstrap" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("SmartPI heats on/off to observe how the room responds.");
    const bar = element.shadowRoot?.querySelector('[role="progressbar"]');
    expect(bar?.getAttribute("aria-valuenow")).toBe("25");
    expect(textOf(element)).toContain("25 %");
    expect(element.shadowRoot?.querySelector('li[aria-current="step"]')?.textContent).toContain("Discovery");
  });

  it("shows the pulses done, and no bar, during the measurement pulses", async () => {
    registerThermostat(hass, withSummary({ step: "discovery", step_progress_percent: 80 }, { stage: "measurement pulses", start: { pulses_done: 2 } }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("SmartPI regulates and sends short heating pulses to measure the room.");
    expect(textOf(element)).toContain("Pulses done: 2");
    expect(element.shadowRoot?.querySelector('[role="progressbar"]')).toBeNull();
  });

  it("shows a dash, not zero, for pulses that are not published", async () => {
    registerThermostat(hass, withSummary({ step: "discovery" }, { stage: "measurement pulses" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("Pulses done: —");
    expect(textOf(element)).not.toContain("Pulses done: 0");
  });

  it("shows no bar when the step has no progress", async () => {
    registerThermostat(hass, withSummary({ step: "learning", step_progress_percent: null }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(element.shadowRoot?.querySelector('[role="progressbar"]')).toBeNull();
    expect(textOf(element)).not.toContain("0 %");
  });

  it("shows the mastered step", async () => {
    registerThermostat(hass, withSummary({ step: "ready" }, { stage: "monitoring" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(element.shadowRoot?.querySelector('li[aria-current="step"]')?.textContent).toContain("Mastered");
    expect(textOf(element)).toContain("The room model is reliable; SmartPI monitors it and adjusts it if the room changes.");
  });

  it("shows the third step as to be confirmed, with a warning tone and an icon", async () => {
    registerThermostat(hass, withSummary({ step: "to confirm" }, { stage: "degraded" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    const current = element.shadowRoot?.querySelector('li[aria-current="step"]');
    expect(current?.textContent).toContain("Mastered, to confirm");
    expect(current?.classList.contains("warning")).toBe(true);
    expect(current?.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:alert-circle-outline");
    expect(textOf(element)).toContain("The model is complete; SmartPI still waits for a few consistent measurements to confirm it.");
  });

  it("shows an unknown step code as it is, without a highlighted step", async () => {
    registerThermostat(hass, withSummary({ step: "brand new step" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("brand new step");
    expect(element.shadowRoot?.querySelector('li[aria-current="step"]')).toBeNull();
  });

  it.each([
    ["off", "Thermostat off"],
    ["waiting for the room temperature", "Waiting for the room temperature"],
    ["calibration pulse", "Calibration in progress"],
    ["measurement pulse", "Measurement pulse in progress"],
    ["discovery cycle", "On/off heating (discovery)"],
    ["power cut", "Heating cut: the room is above the setpoint"],
    ["full power", "Full power to reach the setpoint"],
    ["at setpoint", "At the setpoint, holding"],
    ["approaching setpoint", "Moving toward the setpoint"],
  ])("says what SmartPI does now: %s", async (code, text) => {
    registerThermostat(hass, withSummary({ activity: code }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("Right now");
    expect(textOf(element)).toContain(text);
  });

  it("shows an unknown activity code as it is", async () => {
    registerThermostat(hass, withSummary({ activity: "doing something new" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(textOf(element)).toContain("doing something new");
    expect(element.shadowRoot?.querySelector(".activity.unknown")).not.toBeNull();
  });

  it("shows a dash for an activity that is not published", async () => {
    registerThermostat(hass, withSummary({ activity: null }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(element.shadowRoot?.querySelector(".activity")?.textContent).toContain("—");
  });

  it("shows no waiting block when SmartPI waits for nothing", async () => {
    registerThermostat(hass);
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    expect(element.shadowRoot?.querySelector(".waiting")).toBeNull();
    expect(textOf(element)).not.toContain("What SmartPI is waiting for");
  });

  it.each([
    ["disturbance", "Disturbance reported", "warning"],
    ["heating unavailable", "Heating unavailable", "warning"],
    ["water temperature missing", "Water temperature missing", "warning"],
    ["waiting for water sample", "Waiting for the first water sample", "info"],
    ["outdoor temperature", "No outdoor temperature", "warning"],
    ["larger temperature changes", "Clearer temperature changes", "info"],
    ["clearer heating response", "Clearer heating response", "info"],
    ["night or cloudy period", "A night or a cloudy period", "info"],
    ["room settling", "Room settling", "info"],
    ["confirming measurement", "A confirming measurement", "info"],
    ["larger indoor-outdoor difference", "Colder weather", "info"],
    ["steady setpoint", "A steady setpoint", "info"],
    ["steady heating", "Steady heating", "info"],
    ["setpoint changes", "Setpoint changes", "info"],
    ["consistent measurements", "Consistent measurements", "info"],
    ["hotter water", "Hotter heating water", "info"],
    ["next heating stop", "The next heating stop", "info"],
  ])("says what the learning waits for: %s", async (code, title, tone) => {
    registerThermostat(hass, withSummary({ waiting_for: code }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    const block = element.shadowRoot?.querySelector(".waiting");
    expect(block?.querySelector(".title")?.textContent).toContain(title);
    expect(block?.querySelector(".hint")?.textContent?.trim()).not.toBe("");
    expect(block?.classList.contains("warning")).toBe(tone === "warning");
    expect(block?.querySelector("button")).toBeNull();
  });

  it("shows an unknown waiting code as it is, in a neutral tone", async () => {
    registerThermostat(hass, withSummary({ waiting_for: "constructor" }));
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    const block = element.shadowRoot?.querySelector(".waiting");
    expect(block?.querySelector(".title")?.textContent).toContain("constructor");
    expect(block?.classList.contains("warning")).toBe(false);
    expect(block?.querySelector(".hint")).toBeNull();
  });

  describe("the resume button", () => {
    it("is drawn for a paused learning, in a warning tone", async () => {
      registerThermostat(hass, withSummary({ waiting_for: "paused" }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      const block = element.shadowRoot?.querySelector(".waiting");
      expect(block?.classList.contains("warning")).toBe(true);
      expect(block?.querySelector(".title")?.textContent).toContain("Learning paused");
      expect(block?.querySelector("button")?.textContent).toBe("Resume learning");
    });

    it("calls the service for the climate entity of the thermostat", async () => {
      registerThermostat(hass, withSummary({ waiting_for: "paused" }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      element.shadowRoot?.querySelector("button")?.click();
      await settle(element);
      expect(hass.serviceCalls).toEqual([{ domain: "vtherm_smartpi", service: "set_smartpi_learning", data: { learning_enabled: true, entity_id: CLIMATE } }]);
      expect(element.shadowRoot?.querySelector(".error")).toBeNull();
    });

    it("is disabled while the call runs", async () => {
      registerThermostat(hass, withSummary({ waiting_for: "paused" }));
      let release: () => void = () => undefined;
      vi.spyOn(hass, "callService").mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      const button = () => element.shadowRoot?.querySelector("button") as HTMLButtonElement;
      button().click();
      await element.updateComplete;
      expect(button().disabled).toBe(true);
      button().click();
      expect(hass.callService).toHaveBeenCalledTimes(1);
      release();
      await settle(element);
      expect(button().disabled).toBe(false);
    });

    it("shows the error of a failed call inline", async () => {
      registerThermostat(hass, withSummary({ waiting_for: "paused" }));
      vi.spyOn(hass, "callService").mockRejectedValue(new Error("service not found"));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      element.shadowRoot?.querySelector("button")?.click();
      await settle(element);
      const error = element.shadowRoot?.querySelector('.error[role="alert"]');
      expect(error?.textContent).toBe("Learning could not be resumed. service not found");
      expect((element.shadowRoot?.querySelector("button") as HTMLButtonElement).disabled).toBe(false);
    });
  });

  describe("without diagnostics", () => {
    it.each(["inactive", "unknown", "unavailable"])("says that the diagnostics are unavailable for the state %s", async (state) => {
      registerThermostat(hass, liveBlock(), state);
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(textOf(element)).toBe("SmartPI Diagnostics unavailable");
      expect(element.shadowRoot?.querySelector("ol.steps")).toBeNull();
    });

    it("says it when the sensor has no live attribute", async () => {
      registerThermostat(hass, null);
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(textOf(element)).toBe("SmartPI Diagnostics unavailable");
    });

    it("says it when the sensor is not found", async () => {
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(textOf(element)).toBe("SmartPI Diagnostics unavailable");
    });
  });

  it("follows the language of the user", async () => {
    registerThermostat(hass, withSummary({ step: "to confirm", waiting_for: "paused" }, { stage: "degraded" }));
    hass.setLanguage("fr");
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    await settle(element);
    expect(textOf(element)).toContain("Maîtrisé, à confirmer");
    expect(textOf(element)).toContain("Reprendre l'apprentissage");
    hass.setLanguage("de");
    element.hass = { ...hass, language: "de" } as FakeHass;
    await settle(element);
    expect(textOf(element)).toContain("Beherrscht, zu bestätigen");
    expect(textOf(element)).toContain("Lernen fortsetzen");
  });

  it("draws again only when the sensor, the climate entity, the unit or the language change", async () => {
    registerThermostat(hass);
    const render = vi.spyOn(SmartPiStatusWidget.prototype as unknown as { render: () => unknown }, "render");
    const element = await mount<SmartPiStatusWidget>(STATUS, hass);
    const base = render.mock.calls.length;
    // Another entity changes: a new `hass`, the same states of the thermostat.
    hass.setState("light.hall", "on", {});
    element.hass = { ...hass } as FakeHass;
    await element.updateComplete;
    expect(render.mock.calls.length).toBe(base);
    // The sensor changes.
    hass.setState(SENSOR, "learning", { live: withSummary({ activity: "full power" }) });
    element.hass = { ...hass } as FakeHass;
    await element.updateComplete;
    expect(render.mock.calls.length).toBe(base + 1);
    expect(textOf(element)).toContain("Full power to reach the setpoint");
    // The climate entity changes.
    hass.setState(CLIMATE, "off", {});
    element.hass = { ...hass } as FakeHass;
    await element.updateComplete;
    expect(render.mock.calls.length).toBe(base + 2);
    // The unit changes.
    element.hass = { ...hass, config: { unit_system: { temperature: "°F" } } } as FakeHass;
    await element.updateComplete;
    expect(render.mock.calls.length).toBe(base + 3);
  });

  describe("the calibration indicator", () => {
    const calibrationLive = (calibration: Record<string, unknown> | undefined, activity = "at setpoint") =>
      liveBlock({
        summary: { step: "ready", step_progress_percent: null, activity, waiting_for: null },
        ...(calibration === undefined ? {} : { calibration }),
      });

    it.each([
      [true, "waiting", "Automatic calibration: waiting between two pulses"],
      [true, "rest", "Automatic calibration: resting before a pulse"],
      [true, "full power", "Automatic calibration: full power pulse"],
      [true, "stop", "Automatic calibration: heating stopped"],
      [false, "waiting", "Calibration requested: waiting between two pulses"],
      [false, "rest", "Calibration requested: resting before a pulse"],
      [false, "full power", "Calibration requested: full power pulse"],
      [false, "stop", "Calibration requested: heating stopped"],
    ])("shows a calibration with automatic=%s in the %s state", async (automatic, state, text) => {
      registerThermostat(hass, calibrationLive({ state, automatic }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      const indicator = element.shadowRoot?.querySelector(".calibration");
      expect(indicator?.textContent?.replace(/\s+/g, " ").trim()).toBe(text);
      expect(indicator?.querySelector("ha-icon")?.getAttribute("icon")).toBe("mdi:tune-vertical");
    });

    it.each([
      ["heating cut expected", "Automatic calibration: waiting between two pulses (heating cut expected)"],
      ["quiet night", "Automatic calibration: waiting between two pulses (waiting for a quiet night)"],
      ["learning blocked", "Automatic calibration: waiting between two pulses (learning blocked)"],
      ["some new reason", "Automatic calibration: waiting between two pulses (some new reason)"],
    ])("adds why the calibration waits (%s)", async (reason, text) => {
      registerThermostat(hass, calibrationLive({ state: "waiting", automatic: true, waiting_reason: reason }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(element.shadowRoot?.querySelector(".calibration")?.textContent?.replace(/\s+/g, " ").trim()).toBe(text);
    });

    it("shows it between two pulses, where the activity does not name the calibration", async () => {
      registerThermostat(hass, calibrationLive({ state: "waiting", automatic: true }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(textOf(element)).toContain("At the setpoint, holding");
      expect(element.shadowRoot?.querySelector(".calibration")).not.toBeNull();
    });

    it("keeps the activity line during a pulse", async () => {
      registerThermostat(hass, calibrationLive({ state: "full power", automatic: false }, "calibration pulse"));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(textOf(element)).toContain("Calibration in progress");
      expect(element.shadowRoot?.querySelector(".calibration")).not.toBeNull();
    });

    it("is hidden when the calibration is idle, absent or not published", async () => {
      for (const calibration of [{ state: "idle", automatic: false }, { state: null }, undefined]) {
        document.body.replaceChildren();
        registerThermostat(hass, calibrationLive(calibration));
        const element = await mount<SmartPiStatusWidget>(STATUS, hass);
        expect(element.shadowRoot?.querySelector(".calibration")).toBeNull();
      }
    });

    it("says only `Calibration` when the origin is not published, and shows an unknown step as it is", async () => {
      registerThermostat(hass, calibrationLive({ state: "cooling", automatic: null }));
      const element = await mount<SmartPiStatusWidget>(STATUS, hass);
      expect(element.shadowRoot?.querySelector(".calibration")?.textContent?.replace(/\s+/g, " ").trim()).toBe("Calibration: cooling");
    });
  });
});

/** The rows of the recorder for `hours` hours of a settled thermostat, one every 30 minutes, ending now. */
function settledRows(hours: number, indoor: number, setpoint: number, extra: Record<string, unknown> = {}) {
  const now = Date.now() / 1000;
  const rows = [];
  for (let step = hours * 2; step >= 0; step--) {
    rows.push({ s: "learning", lu: now - step * 1800, a: { history: { temperature: { indoor, setpoint, integral_mode: "I:RUN", ...extra }, control: { phase: "PI" } } } });
  }
  return rows;
}

describe("the heating widget", () => {
  it("shows the power, the signed deviation and the summary of the last 24 hours", async () => {
    registerThermostat(hass, liveBlock({ power: { applied_percent: 35 }, temperature: { indoor: 20.3, setpoint: 20 } }));
    hass.setWebSocketHandler(() => ({ [SENSOR]: settledRows(6, 20.1, 20) }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    const text = textOf(element);
    expect(text).toMatch(/Heating power\s*35 %/);
    expect(element.shadowRoot?.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow")).toBe("35");
    expect(text).toMatch(/Deviation from setpoint\s*\+0\.3 °C/);
    expect(text).toContain("Typical deviation (24 h)");
    expect(text).toContain("±0.10 °C");
    expect(text).toContain("Largest overshoot (24 h)");
    expect(text).toContain("+0.1 °C");
  });

  it("asks the recorder for the attributes of the diagnostics sensor over 24 hours, once", async () => {
    registerThermostat(hass);
    const handler = vi.fn((_message: Readonly<Record<string, unknown>>) => ({ [SENSOR]: settledRows(3, 20, 20) }));
    hass.setWebSocketHandler(handler);
    const first = await mount<SmartPiHeatingWidget>(HEATING, hass);
    const second = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(first);
    await settle(second);
    expect(handler).toHaveBeenCalledTimes(1);
    const message = handler.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(message).toMatchObject({ type: "history/history_during_period", entity_ids: [SENSOR], minimal_response: false, no_attributes: false });
    const span = Date.parse(String(message["end_time"])) - Date.parse(String(message["start_time"]));
    expect(span).toBe(24 * 3600 * 1000);
  });

  it("shows a negative deviation signed, and uses the unit of Home Assistant", async () => {
    registerThermostat(hass, liveBlock({ temperature: { indoor: 67.5, setpoint: 68 } }));
    hass.setWebSocketHandler(() => ({ [SENSOR]: [] }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass, { hass: { ...hass, config: { unit_system: { temperature: "°F" } } } });
    expect(textOf(element)).toMatch(/Deviation from setpoint\s*-0\.5 °F/);
  });

  it("shows a dash, not zero, for the values that are not published", async () => {
    registerThermostat(hass, liveBlock({ power: {}, temperature: { indoor: 19.8 } }));
    hass.setWebSocketHandler(() => ({ [SENSOR]: [] }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    const text = textOf(element);
    expect(text).toMatch(/Heating power\s*—/);
    expect(text).toMatch(/Deviation from setpoint\s*—/);
    expect(text).not.toMatch(/0 %|0\.0 °C/);
    expect(element.shadowRoot?.querySelector('[role="progressbar"]')).toBeNull();
  });

  it("does not read the history, and says so, during the discovery", async () => {
    registerThermostat(hass, withSummary({ step: "discovery" }, { stage: "bootstrap" }));
    const handler = vi.fn(() => ({}));
    hass.setWebSocketHandler(handler);
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toContain("Summary available after the discovery");
    expect(handler).not.toHaveBeenCalled();
  });

  it("says that the history is unavailable when it cannot be read", async () => {
    registerThermostat(hass);
    hass.setWebSocketHandler(() => {
      throw new Error("recorder down");
    });
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toContain("History unavailable");
    expect(textOf(element)).toMatch(/Heating power\s*35 %/);
  });

  it("says that there is not enough settled time yet", async () => {
    registerThermostat(hass);
    // Half an hour of data: under the hour that the summary needs.
    hass.setWebSocketHandler(() => ({ [SENSOR]: settledRows(0.5, 20.1, 20) }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toContain("Not enough settled time yet");
    expect(textOf(element)).not.toContain("±");
  });

  it("says that there is no overshoot when the room stays under the setpoint", async () => {
    registerThermostat(hass);
    hass.setWebSocketHandler(() => ({ [SENSOR]: settledRows(6, 19.8, 20) }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toMatch(/Largest overshoot \(24 h\)\s*none/);
    expect(textOf(element)).toContain("±0.20 °C");
  });

  it("counts the overshoot the other way round when the thermostat cools", async () => {
    registerThermostat(hass);
    hass.setState(CLIMATE, "cool", {});
    hass.setWebSocketHandler(() => ({ [SENSOR]: settledRows(6, 19.7, 20) }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toMatch(/Largest overshoot \(24 h\)\s*\+0\.3 °C/);
  });

  it("gives the two summary values a tooltip that the keyboard reaches", async () => {
    registerThermostat(hass);
    hass.setWebSocketHandler(() => ({ [SENSOR]: settledRows(6, 20.1, 20) }));
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    const hints = [...(element.shadowRoot?.querySelectorAll(".info") ?? [])];
    expect(hints).toHaveLength(2);
    for (const hint of hints) {
      expect(hint.getAttribute("tabindex")).toBe("0");
      expect(hint.getAttribute("title")).toBe("Outside setpoint changes, until the room reaches the new setpoint");
    }
  });

  it("says that the diagnostics are unavailable without a published block", async () => {
    registerThermostat(hass, liveBlock(), "unavailable");
    const handler = vi.fn(() => ({}));
    hass.setWebSocketHandler(handler);
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    expect(textOf(element)).toBe("Heating Diagnostics unavailable");
    expect(handler).not.toHaveBeenCalled();
  });

  it("is translated", async () => {
    registerThermostat(hass, withSummary({ step: "discovery" }, { stage: "bootstrap" }));
    hass.setLanguage("de");
    const element = await mount<SmartPiHeatingWidget>(HEATING, hass);
    await settle(element);
    expect(textOf(element)).toContain("Heizung");
    expect(textOf(element)).toContain("Bilanz nach der Erkundung verfügbar");
  });
});
