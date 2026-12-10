/** The pure rules of the settings: grouping, visibility, selectors, labels, draft and conversion of a value. */

import type { Hass } from "@vtherm/dashboard-sdk";
import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import { describe, expect, it } from "vitest";

import type { SettingsField, SettingsLabels } from "../src/settings-api.js";
import { changedValues, coerceValue, deepEqual, groupFields, helpOf, isHidden, labelOf, optionLabelOf, selectorFor } from "../src/settings-fields.js";
import { OPTIONS_RESOURCES, SELECTOR_RESOURCES, THERMOSTAT_FIELDS } from "./settings-helpers.js";

const field = (key: string): SettingsField => THERMOSTAT_FIELDS.find((candidate) => candidate.key === key) as SettingsField;
const labels: SettingsLabels = { resources: { ...OPTIONS_RESOURCES, ...SELECTOR_RESOURCES } };
const hass = (unit?: string): Hass => {
  const fake = createFakeHass();
  return unit === undefined ? fake : ({ ...fake, config: { unit_system: { temperature: unit } } } as Hass);
};

describe("the groups", () => {
  it("follow the order of the sections, and keep the order of the server inside one", () => {
    const shuffled = [field("smart_pi_debug"), field("smart_pi_water_curve"), field("smart_pi_deadband"), field("smart_pi_min_valve"), field("smart_pi_learning_start")];
    expect(groupFields(shuffled).map((group) => [group.section, group.fields.map((item) => item.key)])).toEqual([
      ["essential", ["smart_pi_deadband", "smart_pi_learning_start"]],
      ["valve", ["smart_pi_min_valve"]],
      ["water", ["smart_pi_water_curve"]],
      ["advanced", ["smart_pi_debug"]],
    ]);
  });

  it("keep a section that the plugin does not know, after the known ones", () => {
    const extra: SettingsField = { key: "smart_pi_future", kind: "boolean", section: "future" };
    expect(groupFields([extra, field("smart_pi_deadband")]).map((group) => group.section)).toEqual(["essential", "future"]);
  });
});

describe("the visibility", () => {
  it("hides a field while the boolean it depends on is off, and shows a field without condition", () => {
    expect(isHidden(field("smart_pi_min_valve"), { smart_pi_enable_valve_linearization: false })).toBe(true);
    expect(isHidden(field("smart_pi_min_valve"), { smart_pi_enable_valve_linearization: true })).toBe(false);
    expect(isHidden(field("smart_pi_min_valve"), {})).toBe(true);
    expect(isHidden(field("smart_pi_deadband"), {})).toBe(false);
  });
});

describe("the selectors", () => {
  it("describe a temperature in the unit of Home Assistant, in a box", () => {
    expect(selectorFor(field("smart_pi_deadband"), hass("°F"), (value) => value)).toEqual({
      number: { min: 0, max: 2, step: 0.01, mode: "box", unit_of_measurement: "°F" },
    });
  });

  it("leave the unit out when Home Assistant gives none", () => {
    expect(selectorFor(field("smart_pi_deadband"), hass(), (value) => value)).toEqual({ number: { min: 0, max: 2, step: 0.01, mode: "box" } });
  });

  it("describe a percentage with its own unit, and a coarse step as a slider", () => {
    expect(selectorFor(field("smart_pi_min_valve"), hass("°C"), (value) => value)).toEqual({
      number: { min: 0, max: 100, step: 1, mode: "box", unit_of_measurement: "%" },
    });
    expect(selectorFor(field("smart_pi_deadband_integral"), hass("°C"), (value) => value)).toEqual({
      number: { min: 0, max: 100, step: 25, mode: "slider", unit_of_measurement: "%" },
    });
  });

  it("describe a boolean, and a choice with the labels of its options in a drop-down list", () => {
    expect(selectorFor(field("smart_pi_debug"), hass(), (value) => value)).toEqual({ boolean: {} });
    expect(selectorFor(field("smart_pi_learning_start"), hass(), (value) => optionLabelOf(labels, field("smart_pi_learning_start"), value))).toEqual({
      select: {
        options: [
          { value: "bootstrap", label: "Bootstrap" },
          { value: "direct", label: "Direct start" },
        ],
        mode: "dropdown",
      },
    });
  });

  it("describe an entity with the filter of the SDK: the domains, and the class for the domains that have one", () => {
    expect(selectorFor(field("smart_pi_water_sensor"), hass(), (value) => value)).toEqual({ entity: { filter: [{ domain: ["sensor"], device_class: ["temperature"] }] } });
    expect(selectorFor(field("smart_pi_disturbance_entity"), hass(), (value) => value)).toEqual({ entity: { filter: [{ domain: ["binary_sensor", "input_boolean"] }] } });
  });
});

describe("the labels", () => {
  it("come from the step of the options flow that holds the setting, and the other steps are tried too", () => {
    expect(labelOf(labels, field("smart_pi_deadband"))).toBe("Deadband");
    expect(labelOf(labels, field("smart_pi_min_valve"))).toBe("Last cold opening");
    expect(labelOf(labels, field("smart_pi_water_emitter"))).toBe("Emitter");
    const moved: SettingsLabels = { resources: { "component.vtherm_smartpi.options.step.water_curve.data.smart_pi_deadband": "Found elsewhere" } };
    expect(labelOf(moved, field("smart_pi_deadband"))).toBe("Found elsewhere");
  });

  it("fall back to the key, and the help is absent when the integration gives none", () => {
    expect(labelOf({ resources: {} }, field("smart_pi_deadband"))).toBe("smart_pi_deadband");
    expect(helpOf(labels, field("smart_pi_deadband"))).toBe("Temperature gap around the setpoint where the integral holds.");
    expect(helpOf(labels, field("smart_pi_learning_start"))).toBeUndefined();
    expect(optionLabelOf({ resources: {} }, field("smart_pi_learning_start"), "direct")).toBe("direct");
  });
});

describe("the draft", () => {
  it("compares values deeply, and lists only what changed", () => {
    expect(deepEqual({ a: [1, 2] }, { a: [1, 2] })).toBe(true);
    expect(deepEqual({ a: [1, 2] }, { a: [1, 3] })).toBe(false);
    expect(deepEqual(null, undefined)).toBe(false);
    expect(changedValues({ a: 1, b: "x", c: [1] }, { a: 1, b: "y", c: [1] })).toEqual({ b: "y" });
  });

  it("converts what a control gives to the type the server validates", () => {
    expect(coerceValue(field("smart_pi_deadband"), "0.2")).toBe(0.2);
    expect(coerceValue(field("smart_pi_deadband"), 0.3)).toBe(0.3);
    expect(coerceValue(field("smart_pi_deadband"), "abc")).toBeNull();
    expect(coerceValue(field("smart_pi_deadband"), undefined)).toBeNull();
    expect(coerceValue(field("smart_pi_disturbance_entity"), "")).toBeNull();
    expect(coerceValue(field("smart_pi_disturbance_entity"), "binary_sensor.window")).toBe("binary_sensor.window");
    expect(coerceValue(field("smart_pi_debug"), true)).toBe(true);
    expect(coerceValue(field("smart_pi_learning_start"), "direct")).toBe("direct");
  });
});
