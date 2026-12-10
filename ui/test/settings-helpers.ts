/** Shared helpers of the tests of the settings sections: the answers of the server, and a fake server that records the commands. */

import type { FakeHass } from "@vtherm/dashboard-sdk/testing";
import { vi } from "vitest";

import type { SettingsField, SettingsState } from "../src/settings-api.js";
import { CLIMATE, THERMOSTAT_ID } from "./helpers.js";

export const TAG = "vtherm-smartpi-settings";

/** The fields of a thermostat with its own settings, over a valve, as `SettingField.public()` describes them. */
export const THERMOSTAT_FIELDS: readonly SettingsField[] = [
  { key: "smart_pi_deadband", kind: "number", section: "essential", min: 0, max: 2, step: 0.01, unit: "temperature" },
  { key: "smart_pi_learning_start", kind: "select", section: "essential", options: ["bootstrap", "direct"] },
  { key: "smart_pi_disturbance_entity", kind: "entity", section: "learning_block", domains: ["binary_sensor", "input_boolean"] },
  { key: "smart_pi_enable_valve_linearization", kind: "boolean", section: "valve" },
  { key: "smart_pi_min_valve", kind: "number", section: "valve", min: 0, max: 100, step: 1, unit: "%", visible_when: "smart_pi_enable_valve_linearization" },
  { key: "smart_pi_knee_valve", kind: "number", section: "valve", min: 0, max: 100, step: 1, unit: "%", visible_when: "smart_pi_enable_valve_linearization" },
  { key: "smart_pi_max_valve", kind: "number", section: "valve", min: 0, max: 100, step: 1, unit: "%", visible_when: "smart_pi_enable_valve_linearization" },
  { key: "smart_pi_water_curve", kind: "boolean", section: "water" },
  { key: "smart_pi_water_emitter", kind: "select", section: "water", options: ["radiator", "floor"], visible_when: "smart_pi_water_curve" },
  { key: "smart_pi_water_use_sensor", kind: "boolean", section: "water", visible_when: "smart_pi_water_curve" },
  { key: "smart_pi_water_sensor", kind: "entity", section: "water", domains: ["sensor"], device_class: "temperature", visible_when: "smart_pi_water_use_sensor" },
  { key: "smart_pi_hysteresis_on", kind: "number", section: "advanced", min: 0, max: 2, step: 0.01, unit: "temperature" },
  { key: "smart_pi_deadband_integral", kind: "number", section: "advanced", min: 0, max: 100, step: 25, unit: "%" },
  { key: "smart_pi_debug", kind: "boolean", section: "advanced" },
];

/** The values that go with the fields. */
export const THERMOSTAT_VALUES: Readonly<Record<string, unknown>> = {
  smart_pi_deadband: 0.05,
  smart_pi_learning_start: "bootstrap",
  smart_pi_disturbance_entity: null,
  smart_pi_enable_valve_linearization: false,
  smart_pi_min_valve: 7,
  smart_pi_knee_valve: 30,
  smart_pi_max_valve: 100,
  smart_pi_water_curve: false,
  smart_pi_water_emitter: "radiator",
  smart_pi_water_use_sensor: false,
  smart_pi_water_sensor: null,
  smart_pi_hysteresis_on: 0.3,
  smart_pi_deadband_integral: 50,
  smart_pi_debug: false,
};

/** The answer for a thermostat, with its own settings by default. */
export function thermostatState(overrides: Partial<SettingsState> & { values?: Record<string, unknown> } = {}): SettingsState {
  const { values, ...rest } = overrides;
  return {
    thermostat: THERMOSTAT_ID,
    scope: "dedicated",
    entry_id: "entry-own",
    is_valve: true,
    values: { ...THERMOSTAT_VALUES, ...values },
    fields: THERMOSTAT_FIELDS,
    climate_entity_id: CLIMATE,
    name: "Living room",
    ...rest,
  };
}

/** The answer for a thermostat that uses the defaults: the fields that are not dedicated only. */
export function globalThermostatState(): SettingsState {
  const keys = new Set(["smart_pi_deadband", "smart_pi_learning_start", "smart_pi_hysteresis_on", "smart_pi_deadband_integral", "smart_pi_debug"]);
  return thermostatState({
    scope: "global",
    entry_id: "entry-defaults",
    is_valve: false,
    fields: THERMOSTAT_FIELDS.filter((field) => keys.has(field.key)),
  });
}

/** The answer for the defaults. */
export function defaultsState(users = 3): SettingsState {
  const { climate_entity_id: _climate, name: _name, ...base } = globalThermostatState();
  return { ...base, thermostat: null, scope: "global", thermostats_using_defaults: users };
}

/** The translations of the integration, as `frontend/get_translations` answers them. */
export const OPTIONS_RESOURCES: Readonly<Record<string, string>> = {
  "component.vtherm_smartpi.options.step.init.data.smart_pi_deadband": "Deadband",
  "component.vtherm_smartpi.options.step.init.data_description.smart_pi_deadband": "Temperature gap around the setpoint where the integral holds.",
  "component.vtherm_smartpi.options.step.init.data.smart_pi_learning_start": "Learning start",
  "component.vtherm_smartpi.options.step.init.data.smart_pi_disturbance_entity": "Disturbance entity",
  "component.vtherm_smartpi.options.step.init.data.smart_pi_enable_valve_linearization": "Valve linearization",
  "component.vtherm_smartpi.options.step.valve_curve.data.smart_pi_min_valve": "Last cold opening",
  "component.vtherm_smartpi.options.step.valve_curve.data.smart_pi_knee_valve": "Hot radiator opening",
  "component.vtherm_smartpi.options.step.water_curve.data.smart_pi_water_emitter": "Emitter",
  "component.vtherm_smartpi.options.step.water_curve.data_description.smart_pi_water_emitter": "The kind of emitter on the water circuit.",
  "component.vtherm_smartpi.options.error.invalid_valve_curve": "The valve curve must satisfy last cold opening < hot radiator opening < maximum opening.",
  "component.vtherm_smartpi.options.error.valve_min_not_below_knee": "The last cold opening must be lower than the hot radiator opening.",
};

export const SELECTOR_RESOURCES: Readonly<Record<string, string>> = {
  "component.vtherm_smartpi.selector.smart_pi_learning_start.options.bootstrap": "Bootstrap",
  "component.vtherm_smartpi.selector.smart_pi_learning_start.options.direct": "Direct start",
};

/** A command that the fake server received. */
export type Command = Record<string, unknown>;

/** What a test can change in the fake server. */
export interface FakeServer {
  /** The commands received, in order, `frontend/get_translations` included. */
  readonly commands: Command[];
  /** The answer of `config/get`: a state, or a function that gives one or rejects. */
  get: (message: Command) => unknown;
  save: (message: Command) => unknown;
  scope: (message: Command) => unknown;
  /** The translations by category. */
  translations: (message: Command) => unknown;
  /** The commands of one type. */
  of(type: string): Command[];
}

/** Install a fake server on the fake `hass`: each command is answered by a function the test can replace. */
export function installServer(hass: FakeHass, state: SettingsState = thermostatState()): FakeServer {
  const server: FakeServer = {
    commands: [],
    get: () => state,
    save: () => ({ ...state, saved: true, errors: {} }),
    scope: () => state,
    translations: (message) => ({ resources: message["category"] === "selector" ? SELECTOR_RESOURCES : OPTIONS_RESOURCES }),
    of: (type) => server.commands.filter((command) => command["type"] === type),
  };
  hass.setWebSocketHandler((message) => {
    const command = { ...message };
    server.commands.push(command);
    const answer = (() => {
      switch (command["type"]) {
        case "vtherm_smartpi/config/get":
          return server.get(command);
        case "vtherm_smartpi/config/save":
          return server.save(command);
        case "vtherm_smartpi/config/scope":
          return server.scope(command);
        case "frontend/get_translations":
          return server.translations(command);
        default:
          throw new Error(`unexpected command ${String(command["type"])}`);
      }
    })();
    return answer;
  });
  return server;
}

/** A rejection as Home Assistant gives it: an object with a code and a message, not an Error. */
export function rejection(code: string, message: string): { code: string; message: string } {
  return { code, message };
}

/** A promise settled by the test: the answer of a command that comes when the test says so. */
export function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (reason: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

export { vi };
