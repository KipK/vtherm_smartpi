/**
 * The settings section of SmartPI in the dashboard, used by two contributions: the section of a thermostat and the section of the
 * defaults. It is the same element; an empty `thermostatId` means the defaults.
 *
 * The settings do not live in the configuration entry of the thermostat that the dashboard saves: they are in the SmartPI entries,
 * which three admin commands read and write. So the section writes by itself, ignores the draft of the dashboard and draws its own
 * Discard and Save at the foot of its own card. It keeps its edits in a draft of its own and sends only the keys that changed.
 */

import { ensureHaControls } from "@vtherm/dashboard-sdk";
import type { HaControlsResult, Hass } from "@vtherm/dashboard-sdk";
import { css, html, nothing } from "lit";
import type { TemplateResult } from "lit";

import { SmartPiElement, sharedStyles } from "./base.js";
import { errorCodeOf, errorMessageOf, readLabels, readSettings, saveSettings, switchScope } from "./settings-api.js";
import type { Scope, SettingsField, SettingsLabels, SettingsState } from "./settings-api.js";
import {
  ADVANCED_SECTION,
  ERROR_KEYS,
  SECTION_TITLES,
  changedValues,
  coerceValue,
  groupFields,
  helpOf,
  integrationError,
  isHidden,
  labelOf,
  optionLabelOf,
  selectorFor,
  unitOf,
} from "./settings-fields.js";
import type { FieldGroup, SectionName } from "./settings-fields.js";
import { t } from "./translations.js";
import type { TranslationKey } from "./translations.js";

/** The icon of Home Assistant for "discard" (mdiRestore), copied to avoid a dependency on @mdi/js. */
const RESTORE_ICON =
  "M13,3A9,9 0 0,0 4,12H1L4.89,15.89L4.96,16.03L9,12H6A7,7 0 0,1 13,5A7,7 0 0,1 20,12A7,7 0 0,1 13,19C11.07,19 9.32,18.21 8.06,16.94L6.64,18.36C8.27,20 10.5,21 13,21A9,9 0 0,0 22,12A9,9 0 0,0 13,3Z";

/** The frame of the card: it is drawn here because the dashboard adds no card around a section of a plugin. */
const FRAME =
  "background-color: var(--vtherm-surface, var(--card-background-color)); border: 1px solid var(--vtherm-border, var(--divider-color)); border-radius: var(--ha-card-border-radius, 12px); max-width: 1240px; display: block";

/** The services of the actions on a thermostat. */
const SERVICE_DOMAIN = "vtherm_smartpi";

/** The actions of the block under the fields. */
type ActionName = "resume" | "calibrate" | "reset";

interface ActionSpec {
  readonly service: string;
  readonly data: Readonly<Record<string, unknown>>;
}

const ACTIONS: Readonly<Record<ActionName, ActionSpec>> = {
  resume: { service: "set_smartpi_learning", data: { learning_enabled: true } },
  calibrate: { service: "force_smartpi_calibration", data: {} },
  reset: { service: "reset_smartpi_learning", data: {} },
};

/** The state of the card: what it shows instead of the fields until they are read. */
type Phase = "loading" | "ready" | "unauthorized" | "error";

/** A question that the user must answer before a change that is hard to undo. */
interface Confirmation {
  readonly title: string;
  readonly body: string;
  readonly run: () => void | Promise<void>;
}

/** The progress button of Home Assistant, as the actions use it. */
type ProgressButton = HTMLElement & { progress: boolean; actionSuccess?: () => void; actionError?: () => void };

/** Whether a component of Home Assistant is defined: a missing one is replaced by a plain element. */
function defined(tag: string): boolean {
  return customElements.get(tag) !== undefined;
}

/** The settings section of SmartPI, for a thermostat or for the defaults. */
export class SmartPiSettingsCard extends SmartPiElement {
  static override properties = {
    ...SmartPiElement.properties,
    _phase: { state: true },
    _state: { state: true },
    _draft: { state: true },
    _errors: { state: true },
    _labels: { state: true },
    _controls: { state: true },
    _loadMessage: { state: true },
    _notice: { state: true },
    _saving: { state: true },
    _switching: { state: true },
    _running: { state: true },
    _actionError: { state: true },
    _confirm: { state: true },
  };

  static override styles = [
    sharedStyles,
    css`
      ha-card {
        display: block;
        max-width: 1240px;
      }
      .card-content {
        padding: 16px;
      }
      .card-actions {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        padding: 8px 16px 16px;
      }
      .progress {
        display: flex;
        align-items: center;
        gap: 12px;
        color: var(--secondary-text-color);
      }
      ha-alert,
      .alert {
        display: block;
        margin-bottom: 12px;
      }
      .alert {
        padding: 8px 12px;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
      }
      .alert.error {
        color: var(--error-color);
        border-color: var(--error-color);
      }
      .scope-actions {
        margin-top: 8px;
      }
      .used-by {
        margin-bottom: 12px;
        color: var(--secondary-text-color);
      }
      .fields {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
        column-gap: 16px;
        align-items: start;
      }
      .narrow .fields {
        grid-template-columns: minmax(0, 1fr);
      }
      .field {
        margin-bottom: 12px;
        min-width: 0;
      }
      ha-selector {
        display: block;
      }
      .plain-field label {
        display: block;
        margin-bottom: 4px;
      }
      .plain-field input[type="number"],
      .plain-field input[type="text"],
      .plain-field select {
        box-sizing: border-box;
        max-width: 100%;
        font: inherit;
      }
      .help {
        display: block;
        margin-top: 2px;
        font-size: 0.8125rem;
        color: var(--secondary-text-color);
      }
      .field-error {
        margin-top: 4px;
        font-size: 0.875rem;
        color: var(--error-color);
      }
      ha-expansion-panel,
      details.advanced {
        display: block;
        margin: 12px 0;
      }
      details.advanced summary {
        min-height: 48px;
        display: flex;
        align-items: center;
        cursor: pointer;
        font-weight: 500;
      }
      .action-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .inline-error {
        margin-top: 8px;
        font-size: 0.875rem;
        color: var(--error-color);
      }
      .saving-note {
        margin-top: 8px;
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      .overlay {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.4);
      }
    `,
  ];

  /** What the card shows: the state of the load. */
  declare _phase: Phase;
  /** The settings as the server last answered: the snapshot that the draft is compared with. */
  declare _state: SettingsState | undefined;
  /** The values being edited. */
  declare _draft: Record<string, unknown>;
  /** The codes of the last refused save, by key. */
  declare _errors: Readonly<Record<string, string>>;
  /** The labels and help read from the translations of the integration. */
  declare _labels: SettingsLabels;
  /** Which components of Home Assistant are defined, known once the loader has answered. */
  declare _controls: HaControlsResult | undefined;
  /** The message of a failed load. */
  declare _loadMessage: string | undefined;
  /** The message of a failed save or switch of scope. */
  declare _notice: string | undefined;
  /** Whether a save is running. */
  declare _saving: boolean;
  /** Whether a switch of scope is running. */
  declare _switching: boolean;
  /** The actions whose call is running. */
  declare _running: ReadonlySet<ActionName>;
  /** The message of the last failed action. */
  declare _actionError: string | undefined;
  /** The question waiting for an answer. */
  declare _confirm: Confirmation | undefined;

  /** The target of the last load: the thermostat, empty for the defaults. Undefined before the first load. */
  private _target: string | undefined;
  /** Counts the loads, so that the answer of a previous target is ignored. */
  private _request = 0;
  /** The language of the labels that were asked for. */
  private _labelsLanguage: string | undefined;
  /** The state of the climate entity drawn last, to draw again when the learning is paused or resumed. */
  private _seenClimate: unknown;

  constructor() {
    super();
    this._phase = "loading";
    this._state = undefined;
    this._draft = {};
    this._errors = {};
    this._labels = { resources: {} };
    this._controls = undefined;
    this._loadMessage = undefined;
    this._notice = undefined;
    this._saving = false;
    this._switching = false;
    this._running = new Set();
    this._actionError = undefined;
    this._confirm = undefined;
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void ensureHaControls().then((controls) => {
      this._controls = controls;
    });
  }

  // ---------------------------------------------------------------------------------------------------------------------------
  // Loading
  // ---------------------------------------------------------------------------------------------------------------------------

  protected override shouldUpdate(changed: Map<PropertyKey, unknown>): boolean {
    const base = super.shouldUpdate(changed);
    const climate = this._climateObject();
    const moved = climate !== this._seenClimate;
    this._seenClimate = climate;
    return base || moved;
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
    super.willUpdate(changed);
    const hass = this.hass;
    if (hass === undefined) {
      return;
    }
    if (this._target === undefined || this._target !== this.thermostatId) {
      this._start(this.thermostatId);
    } else if (this._labelsLanguage !== hass.language) {
      this._labelsLanguage = hass.language;
      const request = this._request;
      void readLabels(hass).then((labels) => {
        if (request === this._request) {
          this._labels = labels;
        }
      });
    }
  }

  /** Read the settings of a target. The answer of an earlier target, that comes late, is ignored. */
  private _start(target: string): void {
    const hass = this.hass;
    if (hass === undefined) {
      return;
    }
    const request = ++this._request;
    this._target = target;
    this._labelsLanguage = hass.language;
    this._phase = "loading";
    this._state = undefined;
    this._draft = {};
    this._errors = {};
    this._loadMessage = undefined;
    this._notice = undefined;
    this._actionError = undefined;
    this._confirm = undefined;
    void Promise.all([readSettings(hass, target === "" ? undefined : target), readLabels(hass)]).then(
      ([state, labels]) => {
        if (request !== this._request) {
          return;
        }
        this._labels = labels;
        this._adopt(state);
        this._phase = "ready";
      },
      (error: unknown) => {
        if (request !== this._request) {
          return;
        }
        this._phase = errorCodeOf(error) === "unauthorized" ? "unauthorized" : "error";
        this._loadMessage = errorMessageOf(error);
      },
    );
  }

  /** Adopt an answer of the server: it becomes the snapshot and the draft. */
  private _adopt(state: SettingsState): void {
    this._state = state;
    this._draft = { ...state.values };
    this._errors = {};
  }

  private readonly _retry = (): void => {
    this._start(this.thermostatId);
  };

  // ---------------------------------------------------------------------------------------------------------------------------
  // Draft
  // ---------------------------------------------------------------------------------------------------------------------------

  private get _changes(): Record<string, unknown> {
    return this._state === undefined ? {} : changedValues(this._state.values, this._draft);
  }

  private get _dirty(): boolean {
    return Object.keys(this._changes).length > 0;
  }

  /** The settings of a thermostat that uses the defaults are shown, not edited: customizing it is the way to edit them. */
  private get _readOnly(): boolean {
    return this._state !== undefined && this.thermostatId !== "" && this._state.scope === "global";
  }

  private get _busy(): boolean {
    return this._saving || this._switching;
  }

  private _onChange(field: SettingsField, event: Event): void {
    // The dashboard saves its own draft on `value-changed`: this section must never reach it.
    event.stopPropagation();
    this._setValue(field, (event as CustomEvent<{ value: unknown }>).detail?.value);
  }

  private _setValue(field: SettingsField, raw: unknown): void {
    this._draft = { ...this._draft, [field.key]: coerceValue(field, raw) };
    if (this._errors[field.key] !== undefined) {
      const { [field.key]: _removed, ...rest } = this._errors;
      this._errors = rest;
    }
    this._notice = undefined;
  }

  private readonly _discard = (): void => {
    if (this._state === undefined) {
      return;
    }
    this._adopt(this._state);
    this._notice = undefined;
  };

  /** Save the keys that changed. A refusal keeps the draft and shows the errors; an answer that saved replaces the snapshot. */
  private async _save(): Promise<"success" | "error"> {
    const hass = this.hass;
    if (hass === undefined || this._state === undefined || this._busy) {
      return "error";
    }
    const patch = this._changes;
    if (Object.keys(patch).length === 0) {
      return "success";
    }
    const request = this._request;
    this._saving = true;
    this._notice = undefined;
    try {
      const answer = await saveSettings(hass, this.thermostatId === "" ? undefined : this.thermostatId, patch);
      if (request !== this._request) {
        return "error";
      }
      if (answer.saved === true) {
        this._adopt(answer);
        return "success";
      }
      this._errors = answer.errors ?? {};
      return "error";
    } catch (error) {
      if (request === this._request) {
        this._notice = this._failure(error);
      }
      return "error";
    } finally {
      this._saving = false;
    }
  }

  private _failure(error: unknown): string {
    const detail = errorMessageOf(error);
    return detail === "" ? t("settings.operation_failed") : `${t("settings.operation_failed")} ${detail}`;
  }

  private readonly _onSave = async (event: Event): Promise<void> => {
    const button = event.currentTarget as ProgressButton;
    if (!this._dirty || this._busy || this._readOnly) {
      return;
    }
    const progress = typeof button.actionSuccess === "function";
    if (progress) {
      button.progress = true;
    }
    const result = await this._save();
    if (progress) {
      button.progress = false;
      if (result === "success") {
        button.actionSuccess?.();
      } else {
        button.actionError?.();
      }
    }
  };

  // ---------------------------------------------------------------------------------------------------------------------------
  // Scope
  // ---------------------------------------------------------------------------------------------------------------------------

  private async _switchTo(scope: Scope): Promise<void> {
    const hass = this.hass;
    if (hass === undefined || this.thermostatId === "" || this._switching) {
      return;
    }
    const request = this._request;
    this._switching = true;
    this._notice = undefined;
    try {
      const answer = await switchScope(hass, this.thermostatId, scope);
      if (request === this._request) {
        // The switch is not part of the draft: the answer replaces it.
        this._adopt(answer);
      }
    } catch (error) {
      if (request === this._request) {
        this._notice = this._failure(error);
      }
    } finally {
      this._switching = false;
    }
  }

  private readonly _customize = (): void => {
    void this._switchTo("dedicated");
  };

  private readonly _useDefaults = (): void => {
    this._ask(t("settings.scope.use_defaults"), t("settings.scope.confirm"), () => this._switchTo("global"));
  };

  // ---------------------------------------------------------------------------------------------------------------------------
  // Actions on the thermostat
  // ---------------------------------------------------------------------------------------------------------------------------

  /** The state object of the climate entity that the server named. */
  private _climateObject(): unknown {
    const climate = this._state?.climate_entity_id;
    return climate === undefined ? undefined : this.hass?.states[climate];
  }

  /** Whether the learning is paused: the only case where it can be resumed. */
  private get _paused(): boolean {
    const climate = this._climateObject() as { attributes?: { specific_states?: { smartpi_learning_enabled?: unknown } } } | undefined;
    return climate?.attributes?.specific_states?.smartpi_learning_enabled === false;
  }

  private async _run(name: ActionName): Promise<void> {
    const hass = this.hass;
    const climate = this._state?.climate_entity_id;
    if (hass === undefined || climate === undefined || this._running.has(name)) {
      return;
    }
    const spec = ACTIONS[name];
    this._running = new Set(this._running).add(name);
    this._actionError = undefined;
    try {
      // The entity goes in the data of the call: the `callService` of the SDK has no separate target.
      await hass.callService(SERVICE_DOMAIN, spec.service, { ...spec.data, entity_id: climate });
    } catch (error) {
      this._actionError = this._failure(error);
    } finally {
      const next = new Set(this._running);
      next.delete(name);
      this._running = next;
    }
  }

  private _ask(title: string, body: string, run: () => void | Promise<void>): void {
    if (defined("ha-dialog")) {
      this._confirm = { title, body, run };
      return;
    }
    // fallback: ha-dialog is not defined, the question is the one of the browser.
    if (window.confirm(body)) {
      void run();
    }
  }

  private readonly _cancelConfirm = (): void => {
    this._confirm = undefined;
  };

  private readonly _acceptConfirm = (): void => {
    const confirmation = this._confirm;
    this._confirm = undefined;
    if (confirmation !== undefined) {
      void confirmation.run();
    }
  };

  // ---------------------------------------------------------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------------------------------------------------------

  protected override render(): TemplateResult {
    return html`<ha-card style=${FRAME} class=${this.narrow ? "narrow" : ""}>${this._renderBody()}${this._renderConfirm()}</ha-card>`;
  }

  private _renderBody(): TemplateResult {
    if (this.hass === undefined || this._phase === "loading" || this._controls === undefined) {
      return this._renderLoading();
    }
    if (this._phase === "unauthorized") {
      return html`<div class="card-content">${this._alert("warning", t("settings.unauthorized"))}</div>`;
    }
    if (this._phase === "error" || this._state === undefined) {
      const detail = this._loadMessage === undefined || this._loadMessage === "" ? nothing : html` ${this._loadMessage}`;
      return html`<div class="card-content">${this._alert("error", html`${t("settings.unavailable")}${detail}`)}</div>
        <div class="card-actions">${this._button(t("settings.retry"), this._retry, { className: "retry" })}</div>`;
    }
    return this._renderSettings(this._state);
  }

  private _renderLoading(): TemplateResult {
    const label = t("settings.loading");
    const spinner = defined("ha-spinner")
      ? html`<ha-spinner size="small" aria-label=${label}></ha-spinner>`
      : defined("ha-circular-progress")
        ? html`<ha-circular-progress indeterminate size="small" aria-label=${label}></ha-circular-progress>`
        : nothing;
    return html`<div class="card-content"><div class="progress" role="status">${spinner}<span>${label}</span></div></div>`;
  }

  private _renderSettings(state: SettingsState): TemplateResult {
    const groups = groupFields(state.fields);
    const shown = new Set(groups.flatMap((group) => group.fields.filter((field) => !isHidden(field, this._draft)).map((field) => field.key)));
    return html`<div class="card-content">
        ${this._renderScope(state)} ${groups.map((group) => this._renderSection(group))} ${this._renderGeneralErrors(state, shown)}
        ${this._renderActions(state)}
        ${this._notice === undefined ? nothing : html`<p class="inline-error" role="alert">${this._notice}</p>`}
        ${this._dirty ? html`<p class="saving-note">${t("settings.saving_note")}</p>` : nothing}
      </div>
      <div class="card-actions">${this._renderDiscard()} ${this._renderSave()}</div>`;
  }

  /** Where the settings come from, with the switch, for a thermostat; how many thermostats use them, for the defaults. */
  private _renderScope(state: SettingsState): TemplateResult | typeof nothing {
    if (this.thermostatId === "") {
      const users = state.thermostats_using_defaults;
      return users === undefined ? nothing : html`<p class="used-by">${t("settings.used_by", { n: users })}</p>`;
    }
    const global = state.scope === "global";
    const button = global
      ? this._button(t("settings.scope.customize"), this._customize, { className: "customize", disabled: this._busy })
      : this._button(t("settings.scope.use_defaults"), this._useDefaults, { className: "use-defaults", disabled: this._busy, plain: true });
    return html`<div class="scope">
      ${this._alert("info", t(global ? "settings.scope.global" : "settings.scope.dedicated"))}
      <div class="scope-actions">${button}</div>
    </div>`;
  }

  private _renderSection(group: FieldGroup): TemplateResult | typeof nothing {
    const visible = group.fields.filter((field) => !isHidden(field, this._draft));
    if (visible.length === 0) {
      return nothing;
    }
    const title = Object.hasOwn(SECTION_TITLES, group.section) ? t(SECTION_TITLES[group.section as SectionName]) : group.section;
    const fields = html`<div class="fields">${visible.map((field) => this._renderField(field))}</div>`;
    if (group.section !== ADVANCED_SECTION) {
      return html`<section class="section" data-section=${group.section}><h3>${title}</h3>${fields}</section>`;
    }
    // A refused value is never left in a closed panel.
    const failed = visible.some((field) => this._errors[field.key] !== undefined);
    if (defined("ha-expansion-panel")) {
      return html`<ha-expansion-panel class="advanced" data-section=${group.section} outlined .header=${title} .expanded=${failed}>${fields}</ha-expansion-panel>`;
    }
    // fallback: a disclosure of HTML, when ha-expansion-panel is not defined.
    return html`<details class="advanced" data-section=${group.section} ?open=${failed}><summary>${title}</summary>${fields}</details>`;
  }

  private _renderField(field: SettingsField): TemplateResult {
    const hass = this.hass;
    if (hass === undefined) {
      return html``;
    }
    const value = this._draft[field.key];
    const label = labelOf(this._labels, field);
    const help = helpOf(this._labels, field);
    const disabled = this._readOnly || this._busy;
    const code = this._errors[field.key];
    const error = code === undefined ? nothing : html`<div class="field-error" role="alert">${this._errorText(code)}</div>`;
    if (this._controls?.loaded === true) {
      const selector = selectorFor(field, hass, (option) => optionLabelOf(this._labels, field, option));
      return html`<div class="field" data-key=${field.key}>
        <ha-selector
          .hass=${hass}
          .selector=${selector}
          .value=${value ?? undefined}
          .label=${label}
          .helper=${help ?? ""}
          .disabled=${disabled}
          @value-changed=${(event: Event) => this._onChange(field, event)}
        ></ha-selector>
        ${error}
      </div>`;
    }
    return html`<div class="field plain-field" data-key=${field.key}>${this._renderPlain(hass, field, value, label, disabled)}${help === undefined ? nothing : html`<span class="help">${help}</span>`}${error}</div>`;
  }

  /** The plain control of a field, for a Home Assistant that does not define `ha-selector`. */
  private _renderPlain(hass: Hass, field: SettingsField, value: unknown, label: string, disabled: boolean): TemplateResult {
    const id = `field-${field.key}`;
    switch (field.kind) {
      case "boolean":
        // fallback: ha-selector (boolean selector, a switch) is not defined.
        return html`<label><input type="checkbox" id=${id} .checked=${value === true} ?disabled=${disabled} @change=${(event: Event) => this._setValue(field, (event.target as HTMLInputElement).checked)} /> ${label}</label>`;
      case "number": {
        const unit = unitOf(field, hass);
        // fallback: ha-selector (number selector) is not defined.
        return html`<label for=${id}>${label}${unit === undefined ? nothing : html` (${unit})`}</label>
          <input
            type="number"
            id=${id}
            min=${field.min === undefined ? nothing : String(field.min)}
            max=${field.max === undefined ? nothing : String(field.max)}
            step=${field.step === undefined ? "any" : String(field.step)}
            .value=${value === null || value === undefined ? "" : String(value)}
            ?disabled=${disabled}
            @input=${(event: Event) => this._setValue(field, (event.target as HTMLInputElement).value)}
          />`;
      }
      case "select":
        // fallback: ha-selector (select selector, a drop-down list) is not defined.
        return html`<label for=${id}>${label}</label>
          <select id=${id} ?disabled=${disabled} @change=${(event: Event) => this._setValue(field, (event.target as HTMLSelectElement).value)}>
            ${(field.options ?? []).map((option) => html`<option value=${option} ?selected=${option === value}>${optionLabelOf(this._labels, field, option)}</option>`)}
          </select>`;
      default:
        // fallback: ha-selector (entity selector, an entity picker with a clear button) is not defined: an empty text clears the entity.
        return html`<label for=${id}>${label}</label>
          <input type="text" id=${id} .value=${typeof value === "string" ? value : ""} ?disabled=${disabled} @change=${(event: Event) => this._setValue(field, (event.target as HTMLInputElement).value.trim())} />`;
    }
  }

  /** The text of a code of error: the integration's own when it has one, then the catalog of the plugin, then the code. */
  private _errorText(code: string): string {
    const own = integrationError(this._labels, code);
    if (own !== undefined) {
      return own;
    }
    return Object.hasOwn(ERROR_KEYS, code) ? t(ERROR_KEYS[code] as TranslationKey) : code;
  }

  /** The errors of a refused save that no visible field shows: a hidden field, or a rule about several of them. */
  private _renderGeneralErrors(state: SettingsState, shown: ReadonlySet<string>): TemplateResult | typeof nothing {
    const rest = Object.entries(this._errors).filter(([key]) => !shown.has(key));
    if (rest.length === 0) {
      return nothing;
    }
    return html`<div class="general-errors">
      ${rest.map(([key, code]) => {
        const field = state.fields.find((candidate) => candidate.key === key);
        const prefix = key === "base" ? "" : `${field === undefined ? key : labelOf(this._labels, field)}: `;
        return this._alert("error", `${prefix}${this._errorText(code)}`);
      })}
    </div>`;
  }

  /** The actions on the thermostat: resume the learning when it is paused, calibrate, reset. */
  private _renderActions(state: SettingsState): TemplateResult | typeof nothing {
    if (this.thermostatId === "" || state.climate_entity_id === undefined) {
      return nothing;
    }
    const running = this._running;
    const resume = this._paused
      ? this._button(t("settings.action.resume"), () => void this._run("resume"), { className: "resume", disabled: running.has("resume"), plain: true })
      : nothing;
    const calibrate = this._button(
      t("settings.action.calibrate"),
      () => this._ask(t("settings.action.calibrate"), t("settings.action.calibrate_confirm"), () => this._run("calibrate")),
      { className: "calibrate", disabled: running.has("calibrate"), plain: true },
    );
    const reset = this._button(
      t("settings.action.reset"),
      () => this._ask(t("settings.action.reset").replace(/…$/, ""), t("settings.action.reset_confirm"), () => this._run("reset")),
      { className: "reset", disabled: running.has("reset"), plain: true, danger: true },
    );
    return html`<section class="actions-block">
      <h3>${t("settings.section.actions")}</h3>
      <div class="action-buttons">${resume}${calibrate}${reset}</div>
      ${this._actionError === undefined ? nothing : html`<p class="inline-error" role="alert">${this._actionError}</p>`}
    </section>`;
  }

  private _renderDiscard(): TemplateResult {
    const disabled = !this._dirty || this._busy;
    if (defined("ha-button")) {
      const icon = defined("ha-svg-icon") ? html`<ha-svg-icon slot="start" .path=${RESTORE_ICON}></ha-svg-icon>` : nothing;
      return html`<ha-button class="discard" appearance="plain" .disabled=${disabled} @click=${this._discard}>${icon}${t("settings.discard")}</ha-button>`;
    }
    // fallback: ha-button is not defined.
    return html`<button class="discard" ?disabled=${disabled} @click=${this._discard}>${t("settings.discard")}</button>`;
  }

  private _renderSave(): TemplateResult {
    const disabled = !this._dirty || this._busy || this._readOnly;
    if (defined("ha-progress-button")) {
      return html`<ha-progress-button class="save" appearance="filled" .disabled=${disabled} @click=${this._onSave}>${t("settings.save")}</ha-progress-button>`;
    }
    // fallback: ha-progress-button is not defined, the button only goes disabled while the save runs.
    if (defined("ha-button")) {
      return html`<ha-button class="save" appearance="filled" .disabled=${disabled} @click=${this._onSave}>${t("settings.save")}</ha-button>`;
    }
    return html`<button class="save" ?disabled=${disabled} @click=${this._onSave}>${t("settings.save")}</button>`;
  }

  private _button(label: string, onClick: () => void, options: { className: string; disabled?: boolean; plain?: boolean; danger?: boolean; slot?: string }): TemplateResult {
    const disabled = options.disabled === true;
    if (defined("ha-button")) {
      return html`<ha-button
        class=${options.className}
        slot=${options.slot ?? nothing}
        appearance=${options.plain === true ? "plain" : "accent"}
        variant=${options.danger === true ? "danger" : "brand"}
        .disabled=${disabled}
        @click=${() => !disabled && onClick()}
        >${label}</ha-button
      >`;
    }
    // fallback: ha-button is not defined.
    return html`<button class=${options.className} slot=${options.slot ?? nothing} ?disabled=${disabled} @click=${() => !disabled && onClick()}>${label}</button>`;
  }

  private _alert(type: "info" | "warning" | "error", content: unknown): TemplateResult {
    if (defined("ha-alert")) {
      return html`<ha-alert alert-type=${type}>${content}</ha-alert>`;
    }
    // fallback: ha-alert is not defined.
    return html`<div class="alert ${type}" role=${type === "error" ? "alert" : "status"}>${content}</div>`;
  }

  private _renderConfirm(): TemplateResult | typeof nothing {
    const confirmation = this._confirm;
    if (confirmation === undefined) {
      return nothing;
    }
    const buttons = html`${this._button(t("settings.cancel"), this._cancelConfirm, { className: "cancel", plain: true, slot: "secondaryAction" })}${this._button(t("settings.confirm"), this._acceptConfirm, { className: "confirm", slot: "primaryAction" })}`;
    return html`<ha-dialog .open=${true} header-title=${confirmation.title} .heading=${confirmation.title} @closed=${this._cancelConfirm}>
      <p class="confirm-text">${confirmation.body}</p>
      ${defined("ha-dialog-footer") ? html`<ha-dialog-footer slot="footer">${buttons}</ha-dialog-footer>` : buttons}
    </ha-dialog>`;
  }
}
