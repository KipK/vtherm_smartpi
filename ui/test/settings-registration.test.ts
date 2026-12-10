/**
 * The registration of the two settings sections and of the analysis page, as the dashboard validates and places them: ids, hooks,
 * group, placement, save actions and visibility. The native plugins around them are stand-ins.
 */

import { defineTranslations } from "@vtherm/dashboard-sdk";
import type { UiPluginDefinition } from "@vtherm/dashboard-sdk";
import { createFakeHost } from "@vtherm/dashboard-sdk/testing";
import type { FakeHost } from "@vtherm/dashboard-sdk/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { THERMOSTAT_ID } from "./helpers.js";

const PLUGIN_ID = "vtherm_smartpi";

/** The native plugin: the widget that the status widget is placed after, and the overview and main tab of a thermostat. */
const core: UiPluginDefinition = {
  id: "core",
  translations: defineTranslations({ title: "Title" }),
  contributions: {
    thermostat_widget: [{ id: "core.widget.alerts", component: "core-alerts" }],
    thermostat_config: [
      { id: "core.page.thermostat_overview", title: "title", component: "core-overview" },
      { id: "core.tab.main", title: "title", component: "core-main" },
    ],
  },
};

/** The native TPI plugin, with a section of a thermostat, one of the general configuration and a section after it. */
const coreTpi: UiPluginDefinition = {
  id: "core_tpi",
  translations: defineTranslations({ title: "Title" }),
  contributions: {
    thermostat_config: [
      { id: "core_tpi.tab.main", title: "title", component: "core-tpi-tab" },
      { id: "core_tpi.tab.second", title: "title", component: "core-tpi-second" },
    ],
    general_config: [
      { id: "core_tpi.general.main", title: "title", component: "core-tpi-general" },
      { id: "core_tpi.general.second", title: "title", component: "core-tpi-general-second" },
    ],
  },
};

let host: FakeHost;

beforeEach(async () => {
  host = createFakeHost({ knownPlugins: ["core", "core_tpi", PLUGIN_ID] });
  host.registerPlugin(core);
  host.registerPlugin(coreTpi, { requires: ["core"] });
  host.install();
  vi.resetModules();
  await import("../src/main.js");
});

afterEach(() => {
  host.uninstall();
  document.body.replaceChildren();
});

const entry = (hook: "thermostat_config" | "general_config", id: string) => host.resolved(hook).find((candidate) => candidate.id === id);

describe("the section of a thermostat", () => {
  it("registers without any problem", () => {
    expect(host.issues()).toEqual([]);
  });

  it("is a configuration section of the menu of a thermostat, with its title, icon, group and component", () => {
    const section = entry("thermostat_config", `${PLUGIN_ID}.tab.main`);
    expect(section?.pluginId).toBe(PLUGIN_ID);
    expect(section?.contribution).toMatchObject({
      title: "section.title",
      icon: "mdi:brain",
      group: "menu.group",
      component: "vtherm-smartpi-settings",
    });
  });

  it("is placed last, after the native sections, with the analysis page right under the overview", () => {
    const ids = host.resolved("thermostat_config").map((candidate) => candidate.id);
    expect(ids).toEqual([
      "core.page.thermostat_overview",
      `${PLUGIN_ID}.tab.analysis`,
      "core.tab.main",
      "core_tpi.tab.main",
      "core_tpi.tab.second",
      `${PLUGIN_ID}.tab.main`,
    ]);
  });

  it("draws its own save actions, and has neither a status nor a feature switch", () => {
    const contribution = entry("thermostat_config", `${PLUGIN_ID}.tab.main`)?.contribution as unknown as Record<string, unknown>;
    expect(contribution["save_actions"]).toBe("component");
    expect(contribution["status"]).toBeUndefined();
    expect(contribution["feature"]).toBeUndefined();
  });

  it("is visible only for a thermostat that regulates with SmartPI", () => {
    const sections = host.resolved("thermostat_config").filter((candidate) => candidate.id === `${PLUGIN_ID}.tab.main`);
    const context = (values: Record<string, unknown>) => ({ hass: host.hass, thermostatId: THERMOSTAT_ID, thermostatType: "over_climate" as const, values, centralValues: {} });
    expect(host.visible(sections, context({ proportional_function: "smartpi" }))).toHaveLength(1);
    expect(host.visible(sections, context({ proportional_function: "tpi" }))).toHaveLength(0);
    expect(host.visible(sections, context({}))).toHaveLength(0);
    expect(host.issues()).toEqual([]);
  });
});

describe("the section of the defaults", () => {
  it("is a section of the general configuration, with its title, icon, group and the same component", () => {
    const section = entry("general_config", `${PLUGIN_ID}.general.main`);
    expect(section?.pluginId).toBe(PLUGIN_ID);
    expect(section?.contribution).toMatchObject({
      title: "section.defaults_title",
      icon: "mdi:brain",
      group: "menu.group",
      component: "vtherm-smartpi-settings",
    });
  });

  it("is placed last, after the native sections", () => {
    const ids = host.resolved("general_config").map((candidate) => candidate.id);
    expect(ids.at(-1)).toBe(`${PLUGIN_ID}.general.main`);
    expect(ids.indexOf(`${PLUGIN_ID}.general.main`)).toBeGreaterThan(ids.indexOf("core_tpi.general.second"));
  });

  it("draws its own save actions and is always visible", () => {
    const section = entry("general_config", `${PLUGIN_ID}.general.main`);
    expect((section?.contribution as unknown as Record<string, unknown>)["save_actions"]).toBe("component");
    expect(host.visible(section === undefined ? [] : [section], { hass: host.hass, values: {} })).toHaveLength(1);
    expect(host.visible(section === undefined ? [] : [section], { hass: host.hass, values: { proportional_function: "tpi" } })).toHaveLength(1);
  });

  it("defines the element, once, for both sections", () => {
    expect(customElements.get("vtherm-smartpi-settings")).toBeDefined();
  });
});
