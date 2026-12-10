/**
 * The registration of the plugin, as the dashboard validates and places it.
 *
 * The module is imported for real: its side effect is the registration, which the fake dashboard checks with the rules of the
 * real one. The native plugin that the widgets are placed after is a stand-in.
 */

import { defineTranslations } from "@vtherm/dashboard-sdk";
import type { UiPluginDefinition } from "@vtherm/dashboard-sdk";
import { assertCompleteTranslations, createFakeHost, findTranslationProblems } from "@vtherm/dashboard-sdk/testing";
import type { FakeHost } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { translations } from "../src/translations.js";
import { CLIMATE, SENSOR, THERMOSTAT_ID, registerThermostat } from "./helpers.js";

/** The identifier of the plugin, as Python declares it. */
const PLUGIN_ID = "vtherm_smartpi";

/** The native plugin of the dashboard that the widgets and the analysis page are placed after. */
const core: UiPluginDefinition = {
  id: "core",
  translations: defineTranslations({ title: "Title" }),
  contributions: {
    thermostat_widget: [
      { id: "core.widget.cycle", component: "core-cycle" },
      { id: "core.widget.alerts", component: "core-alerts" },
      { id: "core.widget.window", component: "core-window" },
    ],
    thermostat_config: [{ id: "core.page.thermostat_overview", title: "title", component: "core-overview" }],
  },
};

/** The native TPI plugin, a section of each menu before the settings of SmartPI. */
const coreTpi: UiPluginDefinition = {
  id: "core_tpi",
  translations: defineTranslations({ title: "Title" }),
  contributions: {
    thermostat_config: [{ id: "core_tpi.tab.main", title: "title", component: "core-tpi-tab" }],
    general_config: [{ id: "core_tpi.general.main", title: "title", component: "core-tpi-general" }],
  },
};

let host: FakeHost;

/** The context that a visibility condition receives for the thermostat. */
function context(values: Record<string, unknown>) {
  return { hass: host.hass, thermostatId: THERMOSTAT_ID, thermostatType: "over_climate" as const, values, centralValues: {} };
}

beforeEach(async () => {
  host = createFakeHost({ knownPlugins: ["core", "core_tpi", PLUGIN_ID] });
  host.registerPlugin(core);
  host.registerPlugin(coreTpi, { requires: ["core"] });
  host.install();
  // A fresh module registry, so that the entry point registers into this host and not into the one of a previous test.
  vi.resetModules();
  await import("../src/main.js");
});

afterEach(() => {
  host.uninstall();
  document.body.replaceChildren();
});

describe("the registration", () => {
  it("registers without any problem", () => {
    expect(host.issues()).toEqual([]);
  });

  it("contributes two widgets of the overview of a thermostat and the two settings sections, and nothing else", () => {
    const widgets = host.resolved("thermostat_widget").filter((entry) => entry.pluginId === PLUGIN_ID);
    expect(widgets.map((entry) => entry.id)).toEqual([`${PLUGIN_ID}.widget.status`, `${PLUGIN_ID}.widget.heating`]);
    for (const hook of ["top_tab", "tab_page", "global_page", "global_widget"] as const) {
      expect(host.resolved(hook).filter((entry) => entry.pluginId === PLUGIN_ID)).toEqual([]);
    }
  });

  it("gives each widget the component, and two rows of one column", () => {
    const [status, heating] = host.resolved("thermostat_widget").filter((entry) => entry.pluginId === PLUGIN_ID);
    expect((status?.contribution as { component?: string }).component).toBe("vtherm-smartpi-status-widget");
    expect((heating?.contribution as { component?: string }).component).toBe("vtherm-smartpi-heating-widget");
    expect(status?.size).toEqual({ columns: 1, rows: 2 });
    expect(heating?.size).toEqual({ columns: 1, rows: 2 });
  });

  it("places the status widget after the alerts of the core, then the heating widget after it", () => {
    const ids = host.resolved("thermostat_widget").map((entry) => entry.id);
    expect(ids).toEqual(["core.widget.cycle", "core.widget.alerts", `${PLUGIN_ID}.widget.status`, `${PLUGIN_ID}.widget.heating`, "core.widget.window"]);
  });

  it("defines the two elements", () => {
    expect(customElements.get("vtherm-smartpi-status-widget")).toBeDefined();
    expect(customElements.get("vtherm-smartpi-heating-widget")).toBeDefined();
  });

  it("has complete French and German catalogs", async () => {
    await assertCompleteTranslations(translations, ["fr", "de"]);
    expect(await findTranslationProblems(translations, ["fr", "de"])).toEqual([]);
  });
});

describe("the visibility", () => {
  const widgets = () => host.resolved("thermostat_widget").filter((entry) => entry.pluginId === PLUGIN_ID);

  it("shows both widgets for a SmartPI thermostat whose sensor is found", () => {
    registerThermostat(host.hass);
    expect(host.visible(widgets(), context({ proportional_function: "smartpi" }))).toHaveLength(2);
  });

  it("hides them for a thermostat that does not use SmartPI", () => {
    registerThermostat(host.hass);
    expect(host.visible(widgets(), context({ proportional_function: "tpi" }))).toHaveLength(0);
  });

  it("hides them when the sensor is missing", () => {
    registerThermostat(host.hass);
    host.hass.setEntity({ entity_id: SENSOR, platform: "other_platform", device_id: "device-1" });
    expect(host.visible(widgets(), context({ proportional_function: "smartpi" }))).toHaveLength(0);
  });

  it("shows them when the sensor is only published in the attributes of the climate entity", () => {
    registerThermostat(host.hass);
    host.hass.setEntity({ entity_id: SENSOR, platform: "other_platform", device_id: "device-1" });
    host.hass.setState(CLIMATE, "heat", { specific_states: { regulation_diagnostics: SENSOR } });
    expect(host.visible(widgets(), context({ proportional_function: "smartpi" }))).toHaveLength(2);
  });

  it("hides them, without an issue, when the registries are missing", () => {
    expect(host.visible(widgets(), context({ proportional_function: "smartpi" }))).toHaveLength(0);
    expect(host.issues()).toEqual([]);
  });

  it("draws the component of a widget with the properties of the dashboard", async () => {
    registerThermostat(host.hass);
    const [status] = widgets();
    const element = await host.render<"thermostat_widget">(status as never, { thermostatId: THERMOSTAT_ID });
    expect(element.tagName.toLowerCase()).toBe("vtherm-smartpi-status-widget");
    expect(element.shadowRoot?.textContent).toContain("SmartPI");
  });
});
