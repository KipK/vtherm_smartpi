/**
 * The settings section without the components of Home Assistant: the plain controls keep the settings editable, and the
 * confirmation falls back to the one of the browser. This file defines none of the simulated components.
 */

import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import type { FakeHass } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { clearLabelCache } from "../src/settings-api.js";
import { SmartPiSettingsCard } from "../src/settings-card.js";
import { translations } from "../src/translations.js";
import { CLIMATE, mount, settle, textOf } from "./helpers.js";
import { TAG, installServer, thermostatState } from "./settings-helpers.js";
import type { FakeServer } from "./settings-helpers.js";

let hass: FakeHass;
let server: FakeServer;

beforeAll(() => {
  customElements.define(TAG, SmartPiSettingsCard);
});

beforeEach(async () => {
  hass = createFakeHass();
  hass.setState(CLIMATE, "heat", {});
  server = installServer(hass, thermostatState({ values: { smart_pi_enable_valve_linearization: true } }));
  clearLabelCache();
  await translations.setLanguage("en");
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function open(): Promise<SmartPiSettingsCard> {
  const element = await mount<SmartPiSettingsCard>(TAG, hass);
  await settle(element);
  return element;
}

const root = (element: HTMLElement): ShadowRoot => element.shadowRoot as ShadowRoot;
const control = <T extends HTMLElement>(element: HTMLElement, key: string, tag: string): T => root(element).querySelector(`[data-key="${key}"] ${tag}`) as T;

describe("without the components of Home Assistant", () => {
  it("draws a plain control for each kind of field, with the label and the help", async () => {
    const element = await open();
    expect(root(element).querySelector("ha-selector")).toBeNull();
    const number = control<HTMLInputElement>(element, "smart_pi_deadband", "input");
    expect(number.type).toBe("number");
    expect(number.value).toBe("0.05");
    expect(number.min).toBe("0");
    expect(number.max).toBe("2");
    expect(number.step).toBe("0.01");
    expect(root(element).querySelector('[data-key="smart_pi_deadband"] label')?.textContent).toContain("Deadband");
    expect(root(element).querySelector('[data-key="smart_pi_deadband"] .help')?.textContent).toBe("Temperature gap around the setpoint where the integral holds.");
    const select = control<HTMLSelectElement>(element, "smart_pi_learning_start", "select");
    expect([...select.options].map((option) => option.textContent?.trim())).toEqual(["Bootstrap", "Direct start"]);
    expect(control<HTMLInputElement>(element, "smart_pi_debug", "input").type).toBe("checkbox");
    expect(control<HTMLInputElement>(element, "smart_pi_disturbance_entity", "input").type).toBe("text");
  });

  it("keeps the settings editable, and sends only what changed", async () => {
    server.save = () => ({ ...thermostatState(), saved: true, errors: {} });
    const element = await open();
    const number = control<HTMLInputElement>(element, "smart_pi_deadband", "input");
    number.value = "0.2";
    number.dispatchEvent(new Event("input"));
    const select = control<HTMLSelectElement>(element, "smart_pi_learning_start", "select");
    select.value = "direct";
    select.dispatchEvent(new Event("change"));
    const checkbox = control<HTMLInputElement>(element, "smart_pi_debug", "input");
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change"));
    const entity = control<HTMLInputElement>(element, "smart_pi_disturbance_entity", "input");
    entity.value = "binary_sensor.window";
    entity.dispatchEvent(new Event("change"));
    await settle(element);
    (root(element).querySelector("button.save") as HTMLButtonElement).click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/save")[0]?.["values"]).toEqual({
      smart_pi_deadband: 0.2,
      smart_pi_learning_start: "direct",
      smart_pi_debug: true,
      smart_pi_disturbance_entity: "binary_sensor.window",
    });
  });

  it("clears an entity with an empty text, and shows the refusal of an emptied number", async () => {
    server.get = () => thermostatState({ values: { smart_pi_disturbance_entity: "binary_sensor.window" } });
    server.save = () => ({ ...thermostatState(), saved: false, errors: { smart_pi_deadband: "invalid_type" } });
    const element = await open();
    const entity = control<HTMLInputElement>(element, "smart_pi_disturbance_entity", "input");
    expect(entity.value).toBe("binary_sensor.window");
    entity.value = "";
    entity.dispatchEvent(new Event("change"));
    const number = control<HTMLInputElement>(element, "smart_pi_deadband", "input");
    number.value = "";
    number.dispatchEvent(new Event("input"));
    await settle(element);
    (root(element).querySelector("button.save") as HTMLButtonElement).click();
    await settle(element);
    expect(server.of("vtherm_smartpi/config/save")[0]?.["values"]).toEqual({ smart_pi_disturbance_entity: null, smart_pi_deadband: null });
    expect(root(element).querySelector('[data-key="smart_pi_deadband"] .field-error')?.textContent?.trim()).toBe("Invalid value");
  });

  it("draws the frame, the scope and the advanced settings with plain elements", async () => {
    const element = await open();
    expect(root(element).querySelectorAll("ha-card")).toHaveLength(1);
    expect(root(element).querySelector("div.alert")?.textContent).toContain("This thermostat has its own SmartPI settings.");
    const advanced = root(element).querySelector("details.advanced") as HTMLDetailsElement;
    expect(advanced.open).toBe(false);
    expect(advanced.querySelector("summary")?.textContent).toBe("Advanced settings");
    expect(textOf(element)).toContain("Discard");
  });

  it("asks with the confirmation of the browser before the reset", async () => {
    // happy-dom has no dialogs: the test supplies the confirmation of the browser.
    const confirm = vi.fn((_message?: string) => false);
    vi.stubGlobal("confirm", confirm);
    const element = await open();
    (root(element).querySelector("button.reset") as HTMLButtonElement).click();
    await settle(element);
    expect(confirm).toHaveBeenCalledWith("Everything SmartPI learned about this room is erased and the learning starts again from the beginning. This cannot be undone.");
    expect(hass.serviceCalls).toHaveLength(0);
    confirm.mockReturnValue(true);
    (root(element).querySelector("button.reset") as HTMLButtonElement).click();
    await settle(element);
    expect(hass.serviceCalls).toEqual([{ domain: "vtherm_smartpi", service: "reset_smartpi_learning", data: { entity_id: CLIMATE } }]);
  });
});
