/**
 * The base element of the two widgets: the properties the dashboard sets, the language, the discovery of the entities and the
 * decision to draw again.
 *
 * A widget is drawn again only when something it shows changes: its own properties, or the state object of the diagnostics sensor
 * or of the climate entity, or the unit or the language. Home Assistant gives a new `hass` at every state change of the instance, so
 * comparing the few state objects that matter keeps the widgets quiet.
 */

import type { Hass, HassState } from "@vtherm/dashboard-sdk";
import { LitElement, css, html, nothing } from "lit";
import type { TemplateResult } from "lit";

import { findSmartPiEntities, readDiagnostics } from "./entities.js";
import type { SmartPiDiagnostics, SmartPiEntities } from "./entities.js";
import { MISSING, temperatureUnit } from "./format.js";
import { t, translations } from "./translations.js";

/** What a draw depends on in `hass`. */
interface Snapshot {
  readonly sensor: HassState | undefined;
  readonly climate: HassState | undefined;
  readonly unit: string;
  readonly language: string;
  readonly locale: string | undefined;
}

/**
 * The frame of a card of a menu page (settings, analysis): drawn by the plugin, because the dashboard adds no card around the
 * entries of the menu of a thermostat. No maximum width: the card fills the page, as the native pages do.
 */
export const CARD_FRAME =
  "background-color: var(--vtherm-surface, var(--card-background-color)); border: 1px solid var(--vtherm-border, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); display: block";

/** The styles that the two widgets share. Only the variables of the theme: no color of its own, no frame (the dashboard draws it). */
export const sharedStyles = css`
  :host {
    display: block;
    box-sizing: border-box;
    padding: 16px;
    color: var(--primary-text-color);
    min-width: 0;
  }
  h2 {
    font-size: 1rem;
    font-weight: 500;
    margin: 0 0 12px;
  }
  h3 {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--secondary-text-color);
    margin: 12px 0 4px;
  }
  p {
    margin: 0;
  }
  .note {
    color: var(--secondary-text-color);
  }
  .missing {
    color: var(--secondary-text-color);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
  .bar {
    height: 8px;
    border-radius: 4px;
    background: var(--divider-color);
    overflow: hidden;
  }
  .bar > div {
    height: 100%;
    background: var(--vtherm-accent, var(--primary-color));
  }
  ha-icon {
    --mdc-icon-size: 20px;
    flex: none;
  }
`;

/** The base class of the widgets. */
export abstract class SmartPiElement extends LitElement {
  static override properties = {
    hass: { attribute: false },
    narrow: { attribute: false, type: Boolean },
    thermostatId: { type: String },
    // Changes with the language of the user, so that the texts are drawn again.
    language: { type: String },
  };

  /** The state of Home Assistant, given by the dashboard. */
  declare hass: Hass | undefined;
  /** Whether the dashboard is shown on a narrow screen. */
  declare narrow: boolean;
  /** The configuration entry of the thermostat, not its `climate` entity. */
  declare thermostatId: string;
  /** The language of the user, set by the dashboard. */
  declare language: string;

  private _snapshot: Snapshot | undefined;
  private _discovered: { readonly entities: unknown; readonly devices: unknown; readonly id: string; readonly result: SmartPiEntities } | undefined;

  constructor() {
    super();
    this.narrow = false;
    this.thermostatId = "";
    this.language = "";
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._syncLanguage();
  }

  /** The climate entity and the diagnostics sensor, discovered again only when the registries or the thermostat change. */
  protected get smartPiEntities(): SmartPiEntities {
    const hass = this.hass;
    if (hass === undefined || this.thermostatId === "") {
      return { climate: undefined, sensor: undefined };
    }
    const known = this._discovered;
    if (known !== undefined && known.entities === hass.entities && known.devices === hass.devices && known.id === this.thermostatId) {
      return known.result;
    }
    const result = findSmartPiEntities(hass, this.thermostatId);
    this._discovered = { entities: hass.entities, devices: hass.devices, id: this.thermostatId, result };
    return result;
  }

  /** The state of the climate entity, undefined when it is not found. */
  protected get climateState(): HassState | undefined {
    const climate = this.smartPiEntities.climate;
    return climate === undefined ? undefined : this.hass?.states[climate];
  }

  /** The published diagnostics, undefined when the sensor is missing, inactive, unavailable or has no `live` attribute. */
  protected get diagnostics(): SmartPiDiagnostics | undefined {
    const sensor = this.smartPiEntities.sensor;
    return sensor === undefined ? undefined : readDiagnostics(this.hass?.states[sensor]);
  }

  private _takeSnapshot(hass: Hass): Snapshot {
    const { sensor, climate } = this.smartPiEntities;
    return {
      sensor: sensor === undefined ? undefined : hass.states[sensor],
      climate: climate === undefined ? undefined : hass.states[climate],
      unit: temperatureUnit(hass),
      language: hass.language,
      locale: hass.locale?.language,
    };
  }

  protected override shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    const hass = this.hass;
    const onlyHass = changed.size === 1 && changed.has("hass");
    if (hass === undefined) {
      return true;
    }
    const next = this._takeSnapshot(hass);
    const previous = this._snapshot;
    this._snapshot = next;
    if (!onlyHass || previous === undefined) {
      return true;
    }
    return (
      previous.sensor !== next.sensor ||
      previous.climate !== next.climate ||
      previous.unit !== next.unit ||
      previous.language !== next.language ||
      previous.locale !== next.locale
    );
  }

  protected override updated(changed: Map<PropertyKey, unknown>): void {
    super.updated(changed);
    if (changed.has("hass")) {
      this._syncLanguage();
    }
  }

  /** Adopt the language of the dashboard, and draw again once its catalog is loaded. */
  private _syncLanguage(): void {
    const language = this.hass?.language;
    if (language === undefined || language === translations.language) {
      return;
    }
    void translations.setLanguage(language).then(() => this.requestUpdate());
  }

  /** A value that may be missing: the dash is hidden from a screen reader, which hears "unavailable" instead. */
  protected value(text: string): TemplateResult {
    return text === MISSING
      ? html`<span class="missing"><span aria-hidden="true">${MISSING}</span><span class="sr-only">${t("common.unavailable")}</span></span>`
      : html`${text}`;
  }

  /** The note shown instead of the content when the diagnostics are not available. */
  protected renderUnavailable(title: string): TemplateResult {
    return html`<h2>${title}</h2>
      <p class="note" role="status">${t("status.unavailable")}</p>`;
  }

  /** A bar that shows a percentage, or nothing when the value is missing. */
  protected renderBar(percent: number | undefined, label: string): TemplateResult | typeof nothing {
    if (percent === undefined) {
      return nothing;
    }
    const clamped = Math.min(100, Math.max(0, percent));
    return html`<div class="bar" role="progressbar" aria-label=${label} aria-valuemin="0" aria-valuemax="100" aria-valuenow=${clamped}>
      <div style=${`width: ${clamped}%`}></div>
    </div>`;
  }
}
