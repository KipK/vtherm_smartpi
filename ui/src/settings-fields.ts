/**
 * The pure part of the settings sections: grouping of the fields, visibility, the selector of each field, labels, and the draft.
 *
 * Nothing here touches the DOM, so each rule is tested on its own.
 */

import { selectorOf } from "@vtherm/dashboard-sdk";
import type { FieldDefinition, HaSelector, Hass } from "@vtherm/dashboard-sdk";

import type { SettingsField, SettingsLabels } from "./settings-api.js";
import { DOMAIN } from "./settings-api.js";
import type { TranslationKey } from "./translations.js";

/** The sections of the settings, in the order they are shown. */
export const SECTIONS = ["essential", "learning_block", "valve", "water", "advanced"] as const;

/** A section of the settings. */
export type SectionName = (typeof SECTIONS)[number];

/** The title of each section. */
export const SECTION_TITLES: Readonly<Record<SectionName, TranslationKey>> = {
  essential: "settings.section.essential",
  learning_block: "settings.section.learning_block",
  valve: "settings.section.valve",
  water: "settings.section.water",
  advanced: "settings.section.advanced",
};

/** The section that is closed until the user opens it. */
export const ADVANCED_SECTION: SectionName = "advanced";

/** A step of the options flow of the integration: its translations hold the labels. */
type Step = "init" | "valve_curve" | "water_curve";

const STEPS: readonly Step[] = ["init", "valve_curve", "water_curve"];

/** The settings whose labels are not in the step `init` of the options flow. */
const STEP_OF: Readonly<Record<string, Step>> = {
  smart_pi_min_valve: "valve_curve",
  smart_pi_knee_valve: "valve_curve",
  smart_pi_max_valve: "valve_curve",
  smart_pi_water_emitter: "water_curve",
  smart_pi_water_use_sensor: "water_curve",
  smart_pi_water_sensor: "water_curve",
};

/** The texts of the codes of a refused save that the plugin knows. */
export const ERROR_KEYS: Readonly<Record<string, TranslationKey>> = {
  invalid_type: "settings.error.invalid_type",
  out_of_range: "settings.error.out_of_range",
  unknown_field: "settings.error.unknown_field",
  not_available: "settings.error.not_available",
  required: "settings.error.required",
  valve_min_not_below_knee: "settings.error.valve_min_not_below_knee",
  valve_knee_not_below_max: "settings.error.valve_knee_not_below_max",
};

/** A group of fields: the section, and its fields in the order of the server. */
export interface FieldGroup {
  readonly section: string;
  readonly fields: readonly SettingsField[];
}

/**
 * Group the fields by section. The known sections come first, in their order; a section the plugin does not know follows, in the
 * order of the server, so that a setting added by the integration is shown rather than lost.
 */
export function groupFields(fields: readonly SettingsField[]): FieldGroup[] {
  const bySection = new Map<string, SettingsField[]>();
  for (const field of fields) {
    const list = bySection.get(field.section) ?? [];
    list.push(field);
    bySection.set(field.section, list);
  }
  const known: readonly string[] = SECTIONS;
  const order = [...known.filter((section) => bySection.has(section)), ...[...bySection.keys()].filter((section) => !known.includes(section))];
  return order.map((section) => ({ section, fields: bySection.get(section) ?? [] }));
}

/** Whether a field is hidden: it depends on a boolean setting that is off in the draft. The value stays in the draft. */
export function isHidden(field: SettingsField, draft: Readonly<Record<string, unknown>>): boolean {
  return field.visible_when !== undefined && !draft[field.visible_when];
}

/** Compare two values, arrays and objects included. */
export function deepEqual(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) {
    return true;
  }
  if (Array.isArray(left) && Array.isArray(right)) {
    return left.length === right.length && left.every((item, index) => deepEqual(item, right[index]));
  }
  if (typeof left === "object" && typeof right === "object" && left !== null && right !== null && !Array.isArray(left) && !Array.isArray(right)) {
    const a = left as Record<string, unknown>;
    const b = right as Record<string, unknown>;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && deepEqual(a[key], b[key]));
  }
  return false;
}

/** The values of the draft that differ from the snapshot: what a save sends. */
export function changedValues(snapshot: Readonly<Record<string, unknown>>, draft: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(draft)) {
    if (!deepEqual(value, snapshot[key])) {
      changes[key] = value;
    }
  }
  return changes;
}

/**
 * Give the value of a control the type that the server validates. A cleared control gives `null`, which the server refuses for a
 * number or a choice and accepts for an entity: the refusal is shown under the field, not hidden by a made-up value.
 */
export function coerceValue(field: SettingsField, raw: unknown): unknown {
  if (raw === undefined || raw === null || raw === "") {
    return null;
  }
  if (field.kind === "number") {
    const number = typeof raw === "string" ? Number(raw.trim()) : raw;
    return typeof number === "number" && Number.isFinite(number) ? number : null;
  }
  if (field.kind === "boolean") {
    return raw === true;
  }
  return raw;
}

/** The unit shown after a number: the unit of temperature of Home Assistant, or the unit of the field. */
export function unitOf(field: SettingsField, hass: Hass): string | undefined {
  return field.unit === "temperature" ? hass.config?.unit_system?.temperature : field.unit;
}

/** The step from which a number is a slider: a coarse step is a choice among a few values, not a measure to type. */
const SLIDER_STEP = 25;

/**
 * The selector of Home Assistant of a field, from the contract of the SDK (`selectorOf`), so that a number, a choice and an entity
 * are described as the dashboard describes its own.
 */
export function selectorFor(field: SettingsField, hass: Hass, optionLabel: (value: string) => string): HaSelector {
  switch (field.kind) {
    case "number": {
      const unit = unitOf(field, hass);
      const definition: FieldDefinition = {
        type: "number",
        key: field.key,
        ...(field.min === undefined ? {} : { min: field.min }),
        ...(field.max === undefined ? {} : { max: field.max }),
        ...(field.step === undefined ? {} : { step: field.step }),
        ...(unit === undefined ? {} : { unit }),
      };
      const selector = selectorOf(definition);
      if ("number" in selector && field.step !== undefined && field.step >= SLIDER_STEP) {
        return { number: { ...selector.number, mode: "slider" } };
      }
      return selector;
    }
    case "select":
      return selectorOf({ type: "select", key: field.key, options: (field.options ?? []).map((value) => ({ value, label: optionLabel(value) })), mode: "dropdown" });
    case "entity":
      return selectorOf({
        type: "entity",
        key: field.key,
        ...(field.domains === undefined ? {} : { domains: field.domains }),
        ...(field.device_class === undefined ? {} : { device_classes: [field.device_class] }),
      });
    default:
      return selectorOf({ type: "boolean", key: field.key });
  }
}

/** The text of a key of the translations of the integration, in the step that holds it (the expected one first). */
function fromSteps(labels: SettingsLabels, field: SettingsField, part: "data" | "data_description"): string | undefined {
  const expected = STEP_OF[field.key] ?? "init";
  for (const step of [expected, ...STEPS.filter((candidate) => candidate !== expected)]) {
    const text = labels.resources[`component.${DOMAIN}.options.step.${step}.${part}.${field.key}`];
    if (text !== undefined && text !== "") {
      return text;
    }
  }
  return undefined;
}

/** The label of a setting; its key until the translations are read, or when they do not have it. */
export function labelOf(labels: SettingsLabels, field: SettingsField): string {
  return fromSteps(labels, field, "data") ?? field.key;
}

/** The help of a setting, `undefined` when the integration gives none. */
export function helpOf(labels: SettingsLabels, field: SettingsField): string | undefined {
  return fromSteps(labels, field, "data_description");
}

/** The label of an option of a choice; the value itself when the integration has no label. */
export function optionLabelOf(labels: SettingsLabels, field: SettingsField, value: string): string {
  return labels.resources[`component.${DOMAIN}.selector.${field.key}.options.${value}`] ?? value;
}

/** The text that the integration gives to a code of error, if it has one. */
export function integrationError(labels: SettingsLabels, code: string): string | undefined {
  return labels.resources[`component.${DOMAIN}.options.error.${code}`];
}
