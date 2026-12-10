import { createFakeHass } from "@vtherm/dashboard-sdk/testing";
import { describe, expect, it } from "vitest";

import { findSmartPiEntities, isSmartPiThermostat, isSmartPiVisible, readDiagnostics } from "../src/entities.js";
import { CLIMATE, SENSOR, THERMOSTAT_ID, liveBlock, registerThermostat } from "./helpers.js";

describe("the SmartPI thermostat", () => {
  it("is recognized by its proportional function", () => {
    expect(isSmartPiThermostat({ proportional_function: "smartpi" })).toBe(true);
    expect(isSmartPiThermostat({ proportional_function: "tpi" })).toBe(false);
    expect(isSmartPiThermostat({})).toBe(false);
    expect(isSmartPiThermostat(undefined)).toBe(false);
  });
});

describe("the discovery of the entities", () => {
  it("finds the diagnostics sensor of the SmartPI platform on the device of the thermostat", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    // Another sensor of the device, and a SmartPI sensor of another device, must not be taken.
    hass.setEntity({ entity_id: "sensor.living_room_power", platform: "versatile_thermostat", device_id: "device-1" });
    hass.setDevice({ id: "device-2", identifiers: [["versatile_thermostat", "entry-2"]] });
    hass.setEntity({ entity_id: "sensor.bedroom_smartpi_diagnostics", platform: "vtherm_smartpi", device_id: "device-2" });
    expect(findSmartPiEntities(hass, THERMOSTAT_ID)).toEqual({ climate: CLIMATE, sensor: SENSOR });
  });

  it("does not take a sensor of another platform, whatever its name", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    hass.setEntity({ entity_id: SENSOR, platform: "other_platform", device_id: "device-1" });
    expect(findSmartPiEntities(hass, THERMOSTAT_ID).sensor).toBeUndefined();
  });

  it("falls back to the entity published in the attributes of the climate entity", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    hass.setEntity({ entity_id: SENSOR, platform: "other_platform", device_id: "device-1" });
    hass.setState(CLIMATE, "heat", { specific_states: { regulation_diagnostics: SENSOR } });
    expect(findSmartPiEntities(hass, THERMOSTAT_ID).sensor).toBe(SENSOR);
  });

  it("ignores a fallback attribute that is not an entity id", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    hass.setEntity({ entity_id: SENSOR, platform: "other_platform", device_id: "device-1" });
    hass.setState(CLIMATE, "heat", { specific_states: { regulation_diagnostics: 42 } });
    expect(findSmartPiEntities(hass, THERMOSTAT_ID).sensor).toBeUndefined();
  });

  it("gives empty values, without an error, when the registries are missing", () => {
    const hass = createFakeHass();
    expect(findSmartPiEntities(hass, THERMOSTAT_ID)).toEqual({ climate: undefined, sensor: undefined });
    expect(isSmartPiVisible(hass, THERMOSTAT_ID, { proportional_function: "smartpi" })).toBe(false);
  });

  it("gives empty values for an entry that the registries do not have", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    expect(findSmartPiEntities(hass, "entry-unknown")).toEqual({ climate: undefined, sensor: undefined });
  });
});

describe("the visibility", () => {
  it("needs SmartPI and the sensor", () => {
    const hass = createFakeHass();
    registerThermostat(hass);
    expect(isSmartPiVisible(hass, THERMOSTAT_ID, { proportional_function: "smartpi" })).toBe(true);
    expect(isSmartPiVisible(hass, THERMOSTAT_ID, { proportional_function: "tpi" })).toBe(false);
  });
});

describe("the reading of the diagnostics", () => {
  const state = (value: string, attributes: Record<string, unknown>) => ({ state: value, attributes });

  it("reads the published fields", () => {
    expect(readDiagnostics(state("learning", { live: liveBlock() }))).toEqual({
      step: "learning",
      progress: 40,
      activity: "approaching setpoint",
      waitingFor: undefined,
      stage: "learning",
      pulsesDone: 3,
      powerPercent: 35,
      indoor: 19.8,
      setpoint: 20,
    });
  });

  it.each(["inactive", "unknown", "unavailable"])("gives nothing for the state %s", (value) => {
    expect(readDiagnostics(state(value, { live: liveBlock() }))).toBeUndefined();
  });

  it("gives nothing without a state or without the live attribute", () => {
    expect(readDiagnostics(undefined)).toBeUndefined();
    expect(readDiagnostics(state("learning", {}))).toBeUndefined();
    expect(readDiagnostics(state("learning", { live: "text" }))).toBeUndefined();
  });

  it("keeps a missing or invalid value undefined, never zero", () => {
    const read = readDiagnostics(state("learning", { live: { summary: { step_progress_percent: null }, power: { applied_percent: "35" } } }));
    expect(read?.progress).toBeUndefined();
    expect(read?.powerPercent).toBeUndefined();
    expect(read?.indoor).toBeUndefined();
    expect(read?.pulsesDone).toBeUndefined();
  });
});
