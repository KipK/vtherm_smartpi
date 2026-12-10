/**
 * The settings section, drawn from a fake server and the simulated components of Home Assistant.
 *
 * What matters to a user: every state stays inside one card, the fields are the ones the server describes, a save sends only what
 * changed and a refusal keeps the draft, the switch of scope and the risky actions ask first, and the dashboard's own draft is never
 * touched.
 */

import { createFakeHass, defineHaControlMocks } from "@vtherm/dashboard-sdk/testing";
import type { FakeHass, MockHaElement } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { clearLabelCache } from "../src/settings-api.js";
import { SmartPiSettingsCard } from "../src/settings-card.js";
import { translations } from "../src/translations.js";
import { CLIMATE, THERMOSTAT_ID, mount, settle, textOf } from "./helpers.js";
import { TAG, defaultsState, deferred, globalThermostatState, installServer, rejection, thermostatState } from "./settings-helpers.js";
import type { FakeServer } from "./settings-helpers.js";

let hass: FakeHass;
let server: FakeServer;

beforeAll(() => {
  defineHaControlMocks();
  if (customElements.get(TAG) === undefined) {
    customElements.define(TAG, SmartPiSettingsCard);
  }
});

beforeEach(async () => {
  hass = createFakeHass();
  hass.setState(CLIMATE, "heat", {});
  server = installServer(hass);
  clearLabelCache();
  await translations.setLanguage("en");
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** Draw the section of a thermostat, or of the defaults with an empty identifier, once its answer is in. */
async function open(props: Record<string, unknown> = {}): Promise<SmartPiSettingsCard> {
  const element = await mount<SmartPiSettingsCard>(TAG, hass, props);
  await settle(element);
  return element;
}

const root = (element: HTMLElement): ShadowRoot => element.shadowRoot as ShadowRoot;
const selector = (element: HTMLElement, key: string): MockHaElement => root(element).querySelector(`[data-key="${key}"] ha-selector`) as MockHaElement;
const button = (element: HTMLElement, name: string): MockHaElement => root(element).querySelector(`.${name}`) as MockHaElement;
const keysShown = (element: HTMLElement): string[] => [...root(element).querySelectorAll("[data-key]")].map((node) => node.getAttribute("data-key") as string);

describe("the frame and the states", () => {
  it("draws every state inside the same single card, with its actions beside the content", async () => {
    const answer = deferred<unknown>();
    server.get = () => answer.promise;
    const element = await mount<SmartPiSettingsCard>(TAG, hass);
    await settle(element);
    const loading = root(element).querySelector("ha-card") as HTMLElement;
    expect(textOf(element)).toContain("Loading the settings…");
    expect(root(element).querySelectorAll("ha-card")).toHaveLength(1);
    answer.resolve(thermostatState());
    await settle(element);
    expect(root(element).querySelectorAll("ha-card")).toHaveLength(1);
    expect(root(element).querySelector("ha-card")).toBe(loading);
    expect(loading.querySelector("ha-card")).toBeNull();
    const content = loading.querySelector(":scope > .card-content");
    const actions = loading.querySelector(":scope > .card-actions");
    expect(content).not.toBeNull();
    expect(actions).not.toBeNull();
    expect(content?.contains(actions as Node)).toBe(false);
  });

  it("draws the frame of the dashboard on the card, with the variables of the theme", async () => {
    const element = await open();
    const style = (root(element).querySelector("ha-card") as HTMLElement).getAttribute("style") ?? "";
    expect(style).toContain("var(--vtherm-surface, var(--card-background-color))");
    expect(style).toContain("1px solid var(--vtherm-border, var(--divider-color))");
    expect(style).toContain("var(--ha-card-border-radius, 12px)");
    // Like the native pages, the card fills the width of the page.
    expect(style).not.toContain("max-width");
  });

  it("marks the card as narrow on a narrow screen", async () => {
    const element = await open({ narrow: true });
    expect(root(element).querySelector("ha-card")?.classList.contains("narrow")).toBe(true);
  });

  it("shows the error inside the card with a Retry that reads again", async () => {
    server.get = () => {
      throw rejection("home_assistant_error", "The server is busy");
    };
    const element = await open();
    expect(root(element).querySelectorAll("ha-card")).toHaveLength(1);
    expect(textOf(element)).toContain("Settings unavailable");
    expect(textOf(element)).toContain("The server is busy");
    expect(root(element).querySelector("ha-selector")).toBeNull();
    server.get = () => thermostatState();
    button(element, "retry").click();
    await settle(element);
    expect(root(element).querySelector("ha-selector")).not.toBeNull();
    expect(textOf(element)).not.toContain("Settings unavailable");
    expect(server.of("vtherm_smartpi/config/get")).toHaveLength(2);
  });

  it("says that only an administrator can change the settings, without any action", async () => {
    server.get = () => {
      throw rejection("unauthorized", "Unauthorized");
    };
    const element = await open();
    expect(root(element).querySelectorAll("ha-card")).toHaveLength(1);
    expect(textOf(element)).toContain("Only an administrator can change these settings.");
    expect(root(element).querySelector("ha-selector")).toBeNull();
    expect(root(element).querySelector(".card-actions")).toBeNull();
    expect(root(element).querySelector("ha-button, ha-progress-button")).toBeNull();
  });
});

describe("the fields", () => {
  it("are the ones of the server, in its order, grouped by section", async () => {
    const element = await open();
    expect(keysShown(element)).toEqual([
      "smart_pi_deadband",
      "smart_pi_learning_start",
      "smart_pi_disturbance_entity",
      "smart_pi_enable_valve_linearization",
      "smart_pi_water_curve",
      "smart_pi_hysteresis_on",
      "smart_pi_deadband_integral",
      "smart_pi_debug",
    ]);
    const headings = [...root(element).querySelectorAll("section > h3")].map((node) => node.textContent);
    expect(headings).toEqual(["Essentials", "Suspend the learning when…", "Valve", "Hot-water heating", "Actions"]);
    const advanced = root(element).querySelector("ha-expansion-panel") as MockHaElement;
    expect(advanced.header).toBe("Advanced settings");
    expect(advanced.expanded).toBe(false);
    expect(advanced.querySelectorAll("ha-selector")).toHaveLength(3);
  });

  it("show the label and the help of the integration, and the key without them", async () => {
    const element = await open();
    expect(selector(element, "smart_pi_deadband").label).toBe("Deadband");
    expect(selector(element, "smart_pi_deadband").helper).toBe("Temperature gap around the setpoint where the integral holds.");
    expect(selector(element, "smart_pi_learning_start").helper).toBe("");
    expect(selector(element, "smart_pi_debug").label).toBe("smart_pi_debug");
  });

  it("describe each control with the selector built from the field", async () => {
    hass = Object.assign(createFakeHass(), { config: { unit_system: { temperature: "°F" } } });
    hass.setState(CLIMATE, "heat", {});
    server = installServer(hass);
    const element = await open();
    expect(selector(element, "smart_pi_deadband").selector).toEqual({ number: { min: 0, max: 2, step: 0.01, mode: "box", unit_of_measurement: "°F" } });
    expect(selector(element, "smart_pi_deadband_integral").selector).toMatchObject({ number: { mode: "slider", unit_of_measurement: "%" } });
    expect(selector(element, "smart_pi_enable_valve_linearization").selector).toEqual({ boolean: {} });
    expect(selector(element, "smart_pi_learning_start").selector).toEqual({
      select: { options: [{ value: "bootstrap", label: "Bootstrap" }, { value: "direct", label: "Direct start" }], mode: "dropdown" },
    });
    expect(selector(element, "smart_pi_disturbance_entity").selector).toEqual({ entity: { filter: [{ domain: ["binary_sensor", "input_boolean"] }] } });
    expect(selector(element, "smart_pi_deadband").value).toBe(0.05);
    expect(selector(element, "smart_pi_deadband").hass).toBe(hass);
  });

  it("keep the value of a hidden field, and show the fields that depend on a boolean only while it is on", async () => {
    const element = await open();
    expect(keysShown(element)).not.toContain("smart_pi_min_valve");
    selector(element, "smart_pi_enable_valve_linearization").change(true);
    await settle(element);
    expect(keysShown(element)).toEqual(expect.arrayContaining(["smart_pi_min_valve", "smart_pi_knee_valve", "smart_pi_max_valve"]));
    expect(selector(element, "smart_pi_min_valve").value).toBe(7);
    selector(element, "smart_pi_water_curve").change(true);
    await settle(element);
    expect(keysShown(element)).toContain("smart_pi_water_emitter");
    expect(keysShown(element)).not.toContain("smart_pi_water_sensor");
    selector(element, "smart_pi_water_use_sensor").change(true);
    await settle(element);
    expect(keysShown(element)).toContain("smart_pi_water_sensor");
    // Turning the switch off again hides the field and keeps what it held.
    selector(element, "smart_pi_enable_valve_linearization").change(false);
    await settle(element);
    expect(keysShown(element)).not.toContain("smart_pi_min_valve");
  });

  it("do not let the event of a change reach the dashboard", async () => {
    const element = await open();
    const heard = vi.fn();
    document.body.addEventListener("value-changed", heard);
    element.addEventListener("value-changed", heard);
    selector(element, "smart_pi_deadband").change(0.2);
    selector(element, "smart_pi_debug").change(true);
    await settle(element);
    document.body.removeEventListener("value-changed", heard);
    expect(heard).not.toHaveBeenCalled();
    expect(selector(element, "smart_pi_deadband").value).toBe(0.2);
  });

  it("never call the draft of the dashboard", async () => {
    const proposeChanges = vi.fn();
    const draft = { dirty: true, saving: false, messages: [], save: vi.fn(), discard: vi.fn() };
    const element = await open({ proposeChanges, draft, values: {}, errors: {} });
    selector(element, "smart_pi_deadband").change(0.2);
    button(element, "save").click();
    await settle(element);
    expect(proposeChanges).not.toHaveBeenCalled();
    expect(draft.save).not.toHaveBeenCalled();
    expect(draft.discard).not.toHaveBeenCalled();
  });

  it("show the labels of the integration in the language of the user, and the texts of the plugin", async () => {
    hass = createFakeHass({ language: "fr" });
    hass.setState(CLIMATE, "heat", {});
    server = installServer(hass);
    const element = await open();
    await settle(element);
    expect(server.of("frontend/get_translations").map((command) => command["language"])).toEqual(["fr", "fr"]);
    expect(textOf(element)).toContain("Enregistrer");
    expect(textOf(element)).toContain("Actions");
    expect(textOf(element)).toContain("Ce thermostat a ses propres réglages SmartPI.");
    await translations.setLanguage("en");
  });
});

describe("the translations of the integration", () => {
  it("are read once per language, in the two categories, for the integration only", async () => {
    await open();
    await open();
    const asked = server.of("frontend/get_translations");
    expect(asked).toHaveLength(2);
    expect(asked.map((command) => command["category"]).sort()).toEqual(["options", "selector"]);
    expect(asked.every((command) => JSON.stringify(command["integration"]) === '["vtherm_smartpi"]' && command["language"] === "en")).toBe(true);
  });

  it("fall back to the keys and the values when they cannot be read, and are read again later", async () => {
    server.translations = () => {
      throw rejection("failed", "No translations");
    };
    const element = await open();
    expect(selector(element, "smart_pi_deadband").label).toBe("smart_pi_deadband");
    expect(selector(element, "smart_pi_learning_start").selector).toEqual({
      select: { options: [{ value: "bootstrap", label: "bootstrap" }, { value: "direct", label: "direct" }], mode: "dropdown" },
    });
    expect(root(element).querySelector("ha-selector")).not.toBeNull();
    server.translations = (message) => ({ resources: message["category"] === "options" ? { "component.vtherm_smartpi.options.step.init.data.smart_pi_deadband": "Deadband" } : {} });
    const next = await open();
    expect(selector(next, "smart_pi_deadband").label).toBe("Deadband");
  });
});

describe("the draft", () => {
  it("is clean at first, dirty after a change with a note, and discarded to the snapshot", async () => {
    const element = await open();
    expect(button(element, "save").disabled).toBe(true);
    expect(button(element, "discard").disabled).toBe(true);
    expect(textOf(element)).not.toContain("Saving reloads the thermostat(s) concerned (a few seconds).");
    selector(element, "smart_pi_deadband").change(0.2);
    await settle(element);
    expect(button(element, "save").disabled).toBe(false);
    expect(button(element, "discard").disabled).toBe(false);
    expect(textOf(element)).toContain("Saving reloads the thermostat(s) concerned (a few seconds).");
    // A change back to the saved value is no change.
    selector(element, "smart_pi_deadband").change(0.05);
    await settle(element);
    expect(button(element, "save").disabled).toBe(true);
    selector(element, "smart_pi_deadband").change(0.2);
    selector(element, "smart_pi_learning_start").change("direct");
    await settle(element);
    button(element, "discard").click();
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.05);
    expect(selector(element, "smart_pi_learning_start").value).toBe("bootstrap");
    expect(button(element, "save").disabled).toBe(true);
    expect(server.of("vtherm_smartpi/config/save")).toHaveLength(0);
  });

  it("draws Discard (plain, with the restore icon) and Save (filled), both on the right of the card actions", async () => {
    const element = await open();
    const actions = root(element).querySelector(".card-actions") as HTMLElement;
    const [discard, save] = [...actions.children] as MockHaElement[];
    expect(discard?.localName).toBe("ha-button");
    expect(discard?.getAttribute("appearance")).toBe("plain");
    expect(discard?.querySelector("ha-svg-icon")).not.toBeNull();
    expect(discard?.textContent).toContain("Discard");
    expect(save?.localName).toBe("ha-progress-button");
    expect(save?.getAttribute("appearance")).toBe("filled");
    expect(save?.textContent).toContain("Save");
  });

  it("is kept when Home Assistant gives a new state", async () => {
    const element = await open();
    selector(element, "smart_pi_deadband").change(0.2);
    await settle(element);
    element.hass = Object.assign(createFakeHass(), { callWS: hass.callWS.bind(hass) }) as FakeHass;
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.2);
    expect(server.of("vtherm_smartpi/config/get")).toHaveLength(1);
  });
});

describe("the save", () => {
  it("sends the thermostat and only the keys that changed, then replaces the snapshot with the answer", async () => {
    const saved = thermostatState({ values: { smart_pi_deadband: 0.2, smart_pi_learning_start: "direct" } });
    server.save = () => ({ ...saved, saved: true, errors: {} });
    const element = await open();
    selector(element, "smart_pi_deadband").change(0.2);
    selector(element, "smart_pi_learning_start").change("direct");
    selector(element, "smart_pi_debug").change(true);
    selector(element, "smart_pi_debug").change(false);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/save")).toEqual([
      { type: "vtherm_smartpi/config/save", thermostat: THERMOSTAT_ID, values: { smart_pi_deadband: 0.2, smart_pi_learning_start: "direct" } },
    ]);
    expect(button(element, "save").result).toBe("success");
    expect(button(element, "save").progress).toBe(false);
    expect(button(element, "save").disabled).toBe(true);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.2);
    expect(textOf(element)).not.toContain("Saving reloads");
    // The snapshot is the answer: a new change is measured against it.
    selector(element, "smart_pi_deadband").change(0.05);
    await settle(element);
    expect(button(element, "save").disabled).toBe(false);
  });

  it("keeps the draft and shows the error under each refused field when the server refuses", async () => {
    server.save = () => ({ ...thermostatState(), saved: false, errors: { smart_pi_deadband: "out_of_range", smart_pi_hysteresis_on: "invalid_type" } });
    const element = await open();
    selector(element, "smart_pi_deadband").change(5);
    selector(element, "smart_pi_hysteresis_on").change(0.4);
    selector(element, "smart_pi_debug").change(true);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    expect(button(element, "save").result).toBe("error");
    expect(selector(element, "smart_pi_deadband").value).toBe(5);
    expect(selector(element, "smart_pi_debug").value).toBe(true);
    expect(root(element).querySelector('[data-key="smart_pi_deadband"] .field-error')?.textContent?.trim()).toBe("Out of the allowed range");
    expect(root(element).querySelector('[data-key="smart_pi_hysteresis_on"] .field-error')?.textContent?.trim()).toBe("Invalid value");
    expect(button(element, "save").disabled).toBe(false);
    // Correcting a field removes its error only.
    selector(element, "smart_pi_deadband").change(0.5);
    await settle(element);
    expect(root(element).querySelector('[data-key="smart_pi_deadband"] .field-error')).toBeNull();
    expect(root(element).querySelector('[data-key="smart_pi_hysteresis_on"] .field-error')).not.toBeNull();
    // The refused save is sent again whole, with every change still in the draft.
    server.save = () => ({ ...thermostatState(), saved: true, errors: {} });
    button(element, "save").click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/save")[1]?.["values"]).toEqual({ smart_pi_deadband: 0.5, smart_pi_hysteresis_on: 0.4, smart_pi_debug: true });
  });

  it("takes the text of a valve error from the integration, then from the catalog, and opens a panel that holds a refusal", async () => {
    server.save = () => ({
      ...thermostatState(),
      saved: false,
      errors: { smart_pi_min_valve: "valve_min_not_below_knee", smart_pi_knee_valve: "valve_knee_not_below_max", smart_pi_deadband_integral: "out_of_range" },
    });
    const element = await open();
    selector(element, "smart_pi_enable_valve_linearization").change(true);
    await settle(element);
    selector(element, "smart_pi_min_valve").change(40);
    selector(element, "smart_pi_deadband_integral").change(75);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    const text = (key: string) => root(element).querySelector(`[data-key="${key}"] .field-error`)?.textContent?.trim();
    expect(text("smart_pi_min_valve")).toBe("The last cold opening must be lower than the hot radiator opening.");
    expect(text("smart_pi_knee_valve")).toBe("Must be between the minimum and the maximum opening");
    expect((root(element).querySelector("ha-expansion-panel") as MockHaElement).expanded).toBe(true);
  });

  it("shows an error that no visible field carries, and the failure of the call", async () => {
    server.save = () => ({ ...thermostatState(), saved: false, errors: { base: "invalid_valve_curve", smart_pi_water_sensor: "required" } });
    const element = await open();
    selector(element, "smart_pi_debug").change(true);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    const alerts = [...root(element).querySelectorAll(".general-errors ha-alert")].map((node) => node.textContent?.trim());
    // The rule about several fields has no key of a field: its text is the integration's own, and a field that is hidden is named.
    expect(alerts).toEqual(["The valve curve must satisfy last cold opening < hot radiator opening < maximum opening.", "smart_pi_water_sensor: Required"]);
  });

  it("keeps the draft and says so when the call fails", async () => {
    server.save = () => {
      throw rejection("unknown_error", "Connection lost");
    };
    const element = await open();
    selector(element, "smart_pi_deadband").change(0.3);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    expect(button(element, "save").result).toBe("error");
    expect(selector(element, "smart_pi_deadband").value).toBe(0.3);
    expect(root(element).querySelector(".inline-error")?.textContent).toContain("The operation failed. Connection lost");
  });

  it("disables the fields and the buttons while the save runs", async () => {
    const answer = deferred<unknown>();
    server.save = () => answer.promise;
    const element = await open();
    selector(element, "smart_pi_deadband").change(0.3);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    expect(button(element, "save").progress).toBe(true);
    expect(selector(element, "smart_pi_deadband").disabled).toBe(true);
    expect(button(element, "discard").disabled).toBe(true);
    answer.resolve({ ...thermostatState({ values: { smart_pi_deadband: 0.3 } }), saved: true, errors: {} });
    await settle(element);
    expect(selector(element, "smart_pi_deadband").disabled).toBe(false);
  });
});

describe("the scope of a thermostat", () => {
  it("says that a thermostat uses the defaults, shows the fields read-only and customizes at once", async () => {
    server.get = () => globalThermostatState();
    server.scope = () => thermostatState();
    const element = await open();
    expect(textOf(element)).toContain("This thermostat uses the SmartPI defaults.");
    expect(root(element).querySelector("ha-alert")?.getAttribute("alert-type")).toBe("info");
    expect(keysShown(element)).toEqual(["smart_pi_deadband", "smart_pi_learning_start", "smart_pi_hysteresis_on", "smart_pi_deadband_integral", "smart_pi_debug"]);
    expect([...root(element).querySelectorAll("ha-selector")].every((node) => (node as MockHaElement).disabled)).toBe(true);
    expect(button(element, "save").disabled).toBe(true);
    expect(button(element, "use-defaults")).toBeNull();
    button(element, "customize").click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/scope")).toEqual([{ type: "vtherm_smartpi/config/scope", thermostat: THERMOSTAT_ID, scope: "dedicated" }]);
    expect(textOf(element)).toContain("This thermostat has its own SmartPI settings.");
    expect(keysShown(element)).toContain("smart_pi_disturbance_entity");
    expect([...root(element).querySelectorAll("ha-selector")].some((node) => (node as MockHaElement).disabled)).toBe(false);
    expect(root(element).querySelector(".confirm")).toBeNull();
  });

  it("replaces the draft with the answer when the scope changes", async () => {
    server.get = () => globalThermostatState();
    server.scope = () => thermostatState({ values: { smart_pi_deadband: 0.07 } });
    const element = await open();
    button(element, "customize").click();
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.07);
    expect(button(element, "save").disabled).toBe(true);
  });

  it("asks before it returns a thermostat to the defaults, and does nothing if the user cancels", async () => {
    server.scope = () => globalThermostatState();
    const element = await open();
    expect(textOf(element)).toContain("This thermostat has its own SmartPI settings.");
    expect(button(element, "customize")).toBeNull();
    button(element, "use-defaults").click();
    await settle(element);
    const dialog = root(element).querySelector("ha-dialog") as MockHaElement;
    expect(dialog.open).toBe(true);
    expect(dialog.heading).toBe("Use the defaults");
    expect(dialog.textContent).toContain("Its own settings are deleted and the defaults apply; they may differ.");
    expect(server.of("vtherm_smartpi/config/scope")).toHaveLength(0);
    (dialog.querySelector(".cancel") as HTMLElement).click();
    await settle(element);
    expect(root(element).querySelector("ha-dialog")).toBeNull();
    expect(server.of("vtherm_smartpi/config/scope")).toHaveLength(0);
  });

  it("returns the thermostat to the defaults once the user confirms", async () => {
    server.scope = () => globalThermostatState();
    const element = await open();
    button(element, "use-defaults").click();
    await settle(element);
    (root(element).querySelector("ha-dialog .confirm") as HTMLElement).click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/scope")).toEqual([{ type: "vtherm_smartpi/config/scope", thermostat: THERMOSTAT_ID, scope: "global" }]);
    expect(root(element).querySelector("ha-dialog")).toBeNull();
    expect(textOf(element)).toContain("This thermostat uses the SmartPI defaults.");
    expect(button(element, "customize")).not.toBeNull();
  });

  it("shows the failure of a switch and keeps the state", async () => {
    server.get = () => globalThermostatState();
    server.scope = () => {
      throw rejection("create_failed", "Could not create");
    };
    const element = await open();
    button(element, "customize").click();
    await settle(element);
    expect(root(element).querySelector(".inline-error")?.textContent).toContain("The operation failed. Could not create");
    expect(textOf(element)).toContain("This thermostat uses the SmartPI defaults.");
  });
});

describe("the defaults", () => {
  it("are read without a thermostat, with the number of thermostats that use them and neither scope nor actions", async () => {
    server.get = () => defaultsState(3);
    const element = await open({ thermostatId: "" });
    expect(server.of("vtherm_smartpi/config/get")).toEqual([{ type: "vtherm_smartpi/config/get" }]);
    expect(textOf(element)).toContain("Used by 3 thermostat(s)");
    expect(root(element).querySelector(".scope")).toBeNull();
    expect(root(element).querySelector(".actions-block")).toBeNull();
    expect([...root(element).querySelectorAll("ha-selector")].some((node) => (node as MockHaElement).disabled)).toBe(false);
  });

  it("are saved without a thermostat", async () => {
    server.get = () => defaultsState(1);
    server.save = () => ({ ...defaultsState(1), saved: true, errors: {} });
    const element = await open({ thermostatId: "" });
    selector(element, "smart_pi_deadband").change(0.1);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/save")).toEqual([{ type: "vtherm_smartpi/config/save", values: { smart_pi_deadband: 0.1 } }]);
  });
});

describe("a change of thermostat", () => {
  it("ignores the answer of the previous thermostat that comes late, and reads the new one", async () => {
    const late = deferred<unknown>();
    server.get = (message) => (message["thermostat"] === "entry-a" ? late.promise : thermostatState({ thermostat: "entry-b", values: { smart_pi_deadband: 0.11 } }));
    const element = await mount<SmartPiSettingsCard>(TAG, hass, { thermostatId: "entry-a" });
    await settle(element);
    expect(textOf(element)).toContain("Loading the settings…");
    element.thermostatId = "entry-b";
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.11);
    late.resolve(thermostatState({ thermostat: "entry-a", values: { smart_pi_deadband: 0.99 } }));
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.11);
    expect(server.of("vtherm_smartpi/config/get").map((command) => command["thermostat"])).toEqual(["entry-a", "entry-b"]);
  });

  it("drops the draft of the previous thermostat", async () => {
    const element = await open({ thermostatId: "entry-a" });
    selector(element, "smart_pi_deadband").change(0.3);
    await settle(element);
    element.thermostatId = "entry-b";
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.05);
    expect(button(element, "save").disabled).toBe(true);
  });

  it("ignores the answer of a save that comes after the change", async () => {
    const answer = deferred<unknown>();
    server.save = () => answer.promise;
    const element = await open({ thermostatId: "entry-a" });
    selector(element, "smart_pi_deadband").change(0.3);
    await settle(element);
    button(element, "save").click();
    await settle(element);
    server.get = () => thermostatState({ thermostat: "entry-b", values: { smart_pi_deadband: 0.12 } });
    element.thermostatId = "entry-b";
    await settle(element);
    answer.resolve({ ...thermostatState({ values: { smart_pi_deadband: 0.3 } }), saved: true, errors: {} });
    await settle(element);
    expect(selector(element, "smart_pi_deadband").value).toBe(0.12);
  });
});

describe("the actions on a thermostat", () => {
  const pause = (paused: boolean) => hass.setState(CLIMATE, "heat", { specific_states: { smartpi_learning_enabled: !paused } });

  it("show the resume only while the learning is paused", async () => {
    const element = await open();
    expect(button(element, "resume")).toBeNull();
    expect(button(element, "calibrate")).not.toBeNull();
    expect(button(element, "reset")).not.toBeNull();
    pause(true);
    element.requestUpdate();
    await settle(element);
    expect(button(element, "resume")).not.toBeNull();
    expect(button(element, "resume").textContent).toContain("Resume the learning");
    pause(false);
    element.requestUpdate();
    await settle(element);
    expect(button(element, "resume")).toBeNull();
  });

  it("draws again when Home Assistant gives the new state of the climate entity", async () => {
    const element = await open();
    pause(true);
    // Home Assistant gives a new object at each change of state.
    element.hass = { ...hass } as FakeHass;
    await settle(element);
    expect(button(element, "resume")).not.toBeNull();
  });

  it("resume the learning with the entity in the data of the service, and disable the button while it runs", async () => {
    pause(true);
    const answer = deferred<unknown>();
    const call = vi.spyOn(hass, "callService").mockImplementation(() => answer.promise);
    const element = await open();
    button(element, "resume").click();
    await settle(element);
    expect(call).toHaveBeenCalledWith("vtherm_smartpi", "set_smartpi_learning", { learning_enabled: true, entity_id: CLIMATE });
    expect(button(element, "resume").disabled).toBe(true);
    button(element, "resume").click();
    answer.resolve(undefined);
    await settle(element);
    expect(call).toHaveBeenCalledTimes(1);
    expect(button(element, "resume").disabled).toBe(false);
  });

  it("ask before a calibration, and call the service only once the user confirms", async () => {
    const element = await open();
    button(element, "calibrate").click();
    await settle(element);
    const dialog = root(element).querySelector("ha-dialog") as MockHaElement;
    expect(dialog.textContent).toContain("SmartPI will run measurement pulses; the room temperature may move a little.");
    expect(hass.serviceCalls).toHaveLength(0);
    (dialog.querySelector(".confirm") as HTMLElement).click();
    await settle(element);
    expect(hass.serviceCalls).toEqual([{ domain: "vtherm_smartpi", service: "force_smartpi_calibration", data: { entity_id: CLIMATE } }]);
    expect(root(element).querySelector("ha-dialog")).toBeNull();
  });

  it("ask before the reset, and do nothing when the user cancels", async () => {
    const element = await open();
    button(element, "reset").click();
    await settle(element);
    const dialog = root(element).querySelector("ha-dialog") as MockHaElement;
    expect(dialog.heading).toBe("Reset the learning");
    expect(dialog.textContent).toContain("Everything SmartPI learned about this room is erased and the learning starts again from the beginning. This cannot be undone.");
    (dialog.querySelector(".cancel") as HTMLElement).click();
    await settle(element);
    expect(hass.serviceCalls).toHaveLength(0);
    button(element, "reset").click();
    await settle(element);
    (root(element).querySelector("ha-dialog .confirm") as HTMLElement).click();
    await settle(element);
    expect(hass.serviceCalls).toEqual([{ domain: "vtherm_smartpi", service: "reset_smartpi_learning", data: { entity_id: CLIMATE } }]);
  });

  it("show the failure of a service inline", async () => {
    vi.spyOn(hass, "callService").mockRejectedValue(new Error("Service refused"));
    const element = await open();
    button(element, "calibrate").click();
    await settle(element);
    (root(element).querySelector("ha-dialog .confirm") as HTMLElement).click();
    await settle(element);
    expect(root(element).querySelector(".actions-block .inline-error")?.textContent).toContain("The operation failed. Service refused");
    expect(button(element, "calibrate").disabled).toBe(false);
  });
});
