/**
 * The calls of the settings sections: the three commands of the integration, and the translations of its own Home Assistant catalog.
 *
 * The commands are admin commands of the WebSocket (`dashboard_api.py`). A refusal of a command (not an administrator, unknown
 * thermostat) is a rejection with a `code`; a refused save is not: it is an answer with `saved: false` and the errors by field.
 */

import type { Hass } from "@vtherm/dashboard-sdk";

/** The domain of the integration: the prefix of its commands and of its translation keys. */
export const DOMAIN = "vtherm_smartpi";

/** Where the settings of a thermostat come from. */
export type Scope = "global" | "dedicated";

/** The kind of a setting, as the server describes it. */
export type FieldKind = "number" | "boolean" | "select" | "entity";

/** One setting, as `SettingField.public()` describes it. A key that does not apply is absent. */
export interface SettingsField {
  readonly key: string;
  readonly kind: FieldKind | string;
  readonly section: string;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  /** `temperature` means the unit of temperature of Home Assistant. */
  readonly unit?: string;
  readonly options?: readonly string[];
  readonly domains?: readonly string[];
  readonly device_class?: string;
  /** The key of the boolean setting that shows this one. */
  readonly visible_when?: string;
}

/** What the three commands answer. */
export interface SettingsState {
  readonly thermostat: string | null;
  readonly scope: Scope;
  readonly entry_id: string | null;
  readonly is_valve: boolean;
  readonly values: Readonly<Record<string, unknown>>;
  readonly fields: readonly SettingsField[];
  /** Thermostat only. */
  readonly climate_entity_id?: string;
  readonly name?: string;
  /** Defaults only. */
  readonly thermostats_using_defaults?: number;
  /** A save only. */
  readonly saved?: boolean;
  readonly errors?: Readonly<Record<string, string>>;
}

/** The code of a rejected command, `undefined` for an error that has none (a lost connection). */
export function errorCodeOf(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

/** The message of an error, empty when it has none. */
export function errorMessageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message: unknown }).message;
    return typeof message === "string" ? message : "";
  }
  return "";
}

/** The target of a command: the thermostat, or nothing for the defaults. */
function target(thermostat: string | undefined): Record<string, unknown> {
  return thermostat === undefined || thermostat === "" ? {} : { thermostat };
}

/** Read the settings of a thermostat, or the defaults. */
export function readSettings(hass: Hass, thermostat: string | undefined): Promise<SettingsState> {
  return hass.callWS<SettingsState>({ type: `${DOMAIN}/config/get`, ...target(thermostat) });
}

/** Save a patch: only the keys that changed. */
export function saveSettings(hass: Hass, thermostat: string | undefined, values: Readonly<Record<string, unknown>>): Promise<SettingsState> {
  return hass.callWS<SettingsState>({ type: `${DOMAIN}/config/save`, ...target(thermostat), values });
}

/** Give a thermostat its own settings, or return it to the defaults. */
export function switchScope(hass: Hass, thermostat: string, scope: Scope): Promise<SettingsState> {
  return hass.callWS<SettingsState>({ type: `${DOMAIN}/config/scope`, thermostat, scope });
}

/** The labels of the settings, read from the Home Assistant catalog of the integration, by translation key. */
export interface SettingsLabels {
  /** The full keys of `frontend/get_translations`, such as `component.vtherm_smartpi.options.step.init.data.<key>`. */
  readonly resources: Readonly<Record<string, string>>;
}

interface TranslationsAnswer {
  readonly resources?: Readonly<Record<string, string>>;
}

const cache = new Map<string, Promise<SettingsLabels>>();

/** Forget the labels read so far (the tests). */
export function clearLabelCache(): void {
  cache.clear();
}

async function category(hass: Hass, language: string, name: string): Promise<Record<string, string>> {
  const answer = await hass.callWS<TranslationsAnswer>({ type: "frontend/get_translations", language, category: name, integration: [DOMAIN] });
  return { ...answer.resources };
}

/**
 * Read the labels once per language. They are an enrichment: when the call fails, the labels are empty and a setting shows its key,
 * and the failure is not kept so that the next draw tries again.
 */
export function readLabels(hass: Hass): Promise<SettingsLabels> {
  const language = hass.language;
  const known = cache.get(language);
  if (known !== undefined) {
    return known;
  }
  const pending = Promise.all([category(hass, language, "options"), category(hass, language, "selector")]).then(
    ([options, selector]): SettingsLabels => ({ resources: { ...options, ...selector } }),
    (): SettingsLabels => {
      cache.delete(language);
      return { resources: {} };
    },
  );
  cache.set(language, pending);
  return pending;
}
