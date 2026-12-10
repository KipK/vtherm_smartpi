/** Shared helpers of the tests: a generic SmartPI thermostat in the fake registries, and a way to draw an element. */

import type { FakeHass } from "@vtherm/dashboard-sdk/testing";

/** The configuration entry of the thermostat used in every test. */
export const THERMOSTAT_ID = "entry-1";
export const CLIMATE = "climate.living_room";
export const SENSOR = "sensor.living_room_smartpi_diagnostics";

/** A `live` block of a thermostat that is learning. Every field a widget reads is given. */
export function liveBlock(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    summary: { step: "learning", step_progress_percent: 40, activity: "approaching setpoint", waiting_for: null },
    learning: { stage: "learning", start: { pulses_done: 3 } },
    power: { applied_percent: 35 },
    temperature: { indoor: 19.8, setpoint: 20, outdoor: 5 },
    ...overrides,
  };
}

/** Register a SmartPI thermostat (device, climate and diagnostics sensor), and set the state of the sensor. */
export function registerThermostat(hass: FakeHass, live: Record<string, unknown> | null = liveBlock(), sensorState = "learning"): void {
  hass.setDevice({ id: "device-1", identifiers: [["versatile_thermostat", THERMOSTAT_ID]], name: "Living room" });
  hass.setEntity({ entity_id: CLIMATE, platform: "versatile_thermostat", device_id: "device-1", translation_key: "thermostat" });
  hass.setEntity({ entity_id: SENSOR, platform: "vtherm_smartpi", device_id: "device-1" });
  hass.setState(CLIMATE, "heat", {});
  hass.setState(SENSOR, sensorState, live === null ? {} : { live });
}

/** Draw an element of the plugin in the page and wait for its first render. */
export async function mount<T extends HTMLElement>(tag: string, hass: FakeHass, props: Record<string, unknown> = {}): Promise<T> {
  const element = document.createElement(tag) as T & { updateComplete: Promise<unknown> };
  Object.assign(element, { hass, thermostatId: THERMOSTAT_ID, ...props });
  document.body.append(element);
  await element.updateComplete;
  return element;
}

/** Let the pending promises run, then wait for the element to draw again. */
export async function settle(element: HTMLElement): Promise<void> {
  const target = element as HTMLElement & { updateComplete: Promise<unknown> };
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await target.updateComplete;
  }
}

/** The text of an element, whitespace collapsed. */
export function textOf(element: HTMLElement): string {
  return (element.shadowRoot?.textContent ?? "").replace(/\s+/g, " ").trim();
}
