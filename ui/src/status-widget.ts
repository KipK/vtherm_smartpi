/**
 * The status widget of a SmartPI thermostat: where the learning stands, what SmartPI does now and what it waits for.
 *
 * It reads the plain summary that SmartPI publishes and shows no number it does not have. The only action is the resume of a paused
 * learning.
 */

import { css, html, nothing } from "lit";
import type { TemplateResult } from "lit";

import { SmartPiElement, sharedStyles } from "./base.js";
import { ACTIVITIES, CALIBRATION_IDLE, CALIBRATION_STEPS, CALIBRATION_WAIT_REASONS, STEP_ICONS, STEP_LABELS, STEP_TRACK, PULSES_STAGE, WAITING, WAIT_PAUSED, lookup, stepLineKey } from "./codes.js";
import type { TrackStep } from "./codes.js";
import type { SmartPiDiagnostics } from "./entities.js";
import { MISSING, formatNumber, formatPercent } from "./format.js";
import { t } from "./translations.js";

/** The service that resumes the learning. */
const RESUME_DOMAIN = "vtherm_smartpi";
const RESUME_SERVICE = "set_smartpi_learning";

/** The widget of the status of the learning. */
export class SmartPiStatusWidget extends SmartPiElement {
  static override properties = {
    ...SmartPiElement.properties,
    _resuming: { state: true },
    _resumeError: { state: true },
  };

  static override styles = [
    sharedStyles,
    css`
      ol.steps {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        list-style: none;
        margin: 0 0 12px;
        padding: 0;
      }
      ol.steps li {
        flex: 1 1 90px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 8px;
        border: 1px solid var(--divider-color);
        border-radius: 8px;
        color: var(--secondary-text-color);
        font-size: 0.875rem;
        min-width: 0;
        overflow-wrap: anywhere;
      }
      ol.steps li.current {
        color: var(--primary-text-color);
        font-weight: 600;
        border-color: var(--vtherm-accent, var(--primary-color));
        border-width: 2px;
      }
      ol.steps li.current.warning {
        border-color: var(--warning-color);
      }
      ol.steps li.current.warning ha-icon {
        color: var(--warning-color);
      }
      .progress {
        margin-bottom: 12px;
      }
      .progress .bar {
        margin-bottom: 4px;
      }
      .progress p {
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      .line {
        margin-bottom: 12px;
      }
      .activity {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .activity.unknown {
        color: var(--secondary-text-color);
      }
      .calibration {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
      }
      .waiting {
        margin-top: 12px;
        padding: 8px 12px;
        border-left: 4px solid var(--vtherm-accent, var(--primary-color));
        background: var(--secondary-background-color);
        border-radius: 4px;
      }
      .waiting.warning {
        border-left-color: var(--warning-color);
      }
      .waiting .title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
      .waiting.warning .title ha-icon {
        color: var(--warning-color);
      }
      .waiting .hint {
        margin-top: 4px;
        font-size: 0.875rem;
        color: var(--secondary-text-color);
      }
      button {
        margin-top: 8px;
        padding: 6px 12px;
        font: inherit;
        color: var(--text-primary-color);
        background: var(--vtherm-accent, var(--primary-color));
        border: none;
        border-radius: 8px;
        cursor: pointer;
      }
      button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .error {
        margin-top: 8px;
        color: var(--error-color);
        font-size: 0.875rem;
      }
    `,
  ];

  /** Whether the call that resumes the learning is running. */
  declare _resuming: boolean;
  /** The message of the last failed resume. */
  declare _resumeError: string | undefined;

  constructor() {
    super();
    this._resuming = false;
    this._resumeError = undefined;
  }

  protected override render(): TemplateResult {
    const hass = this.hass;
    const title = t("widget.status.title");
    if (hass === undefined || this.thermostatId === "") {
      return html``;
    }
    const diagnostics = this.diagnostics;
    if (diagnostics === undefined) {
      return this.renderUnavailable(title);
    }
    return html`<h2>${title}</h2>
      ${this._renderTrack(diagnostics)} ${this._renderProgress(diagnostics)} ${this._renderLine(diagnostics)}
      ${this._renderActivity(diagnostics)} ${this._renderCalibration(diagnostics)} ${this._renderWaiting(diagnostics)}`;
  }

  /** The three steps, the current one marked by an icon, a bold text and a border (never by color alone). */
  private _renderTrack(diagnostics: SmartPiDiagnostics): TemplateResult {
    const step = diagnostics.step;
    const toConfirm = step === "to confirm";
    const currentIndex = toConfirm ? STEP_TRACK.indexOf("ready") : STEP_TRACK.indexOf(step as TrackStep);
    return html`<ol class="steps">
      ${STEP_TRACK.map((name, index) => {
        const current = index === currentIndex;
        const warning = current && toConfirm;
        const label = warning ? t("step.to_confirm") : t(STEP_LABELS[name]);
        const icon = warning ? "mdi:alert-circle-outline" : index < currentIndex ? "mdi:check" : STEP_ICONS[name];
        return html`<li class="${current ? "current" : ""} ${warning ? "warning" : ""}" aria-current=${current ? "step" : nothing}>
          <ha-icon icon=${icon}></ha-icon><span>${label}</span>${current ? html`<span class="sr-only"> (${t("step.current")})</span>` : nothing}
        </li>`;
      })}
    </ol>`;
  }

  /** The progress of the step, or the pulses done during the measurement pulses. */
  private _renderProgress(diagnostics: SmartPiDiagnostics): TemplateResult | typeof nothing {
    const hass = this.hass;
    if (hass === undefined) {
      return nothing;
    }
    if (diagnostics.step === "discovery" && diagnostics.stage === PULSES_STAGE) {
      const done = formatNumber(diagnostics.pulsesDone, hass, 0);
      return html`<div class="progress"><p>${t("pulses.done", { n: done === MISSING ? MISSING : done })}</p></div>`;
    }
    if (diagnostics.progress === undefined) {
      return nothing;
    }
    return html`<div class="progress">
      ${this.renderBar(diagnostics.progress, t("progress.label"))}
      <p>${formatPercent(diagnostics.progress, hass)}</p>
    </div>`;
  }

  /** One line that explains the step. */
  private _renderLine(diagnostics: SmartPiDiagnostics): TemplateResult | typeof nothing {
    const key = stepLineKey(diagnostics.step, diagnostics.stage);
    if (key !== undefined) {
      return html`<p class="line">${t(key)}</p>`;
    }
    // A step code that this module does not know is shown as it is, in a neutral tone.
    return diagnostics.step === undefined ? nothing : html`<p class="line note">${diagnostics.step}</p>`;
  }

  /** What SmartPI does now. An unknown code is shown as it is. */
  private _renderActivity(diagnostics: SmartPiDiagnostics): TemplateResult {
    const known = lookup(ACTIVITIES, diagnostics.activity);
    const raw = diagnostics.activity;
    return html`<h3>${t("label.right_now")}</h3>
      <div class="activity ${known === undefined ? "unknown" : ""}">
        <ha-icon icon=${known?.icon ?? "mdi:help-circle-outline"}></ha-icon>
        <span>${known !== undefined ? t(known.key) : raw !== undefined ? raw : this.value(MISSING)}</span>
      </div>`;
  }

  /**
   * The calibration, whenever one is under way. The activity names it only during a pulse step, so the state itself is read: between
   * two pulses nothing else says that a calibration goes on. While it waits for its next pulse, the reason follows the step. An
   * unknown step or reason is shown as it is.
   */
  private _renderCalibration(diagnostics: SmartPiDiagnostics): TemplateResult | typeof nothing {
    const state = diagnostics.calibrationState;
    if (state === undefined || state === CALIBRATION_IDLE) {
      return nothing;
    }
    const origin =
      diagnostics.calibrationAutomatic === undefined
        ? t("calibration.indicator.unknown")
        : t(diagnostics.calibrationAutomatic ? "calibration.indicator.automatic" : "calibration.indicator.requested");
    const stepKey = lookup(CALIBRATION_STEPS, state);
    const reason = diagnostics.calibrationWaitingReason;
    const reasonKey = reason === undefined ? undefined : lookup(CALIBRATION_WAIT_REASONS, reason);
    const because = reason === undefined ? "" : ` (${reasonKey === undefined ? reason : t(reasonKey)})`;
    return html`<div class="calibration">
      <ha-icon icon="mdi:tune-vertical"></ha-icon><span>${origin}: ${stepKey === undefined ? state : t(stepKey)}${because}</span>
    </div>`;
  }

  /** What the learning waits for, only when it waits for something. */
  private _renderWaiting(diagnostics: SmartPiDiagnostics): TemplateResult | typeof nothing {
    const code = diagnostics.waitingFor;
    if (code === undefined) {
      return nothing;
    }
    const known = lookup(WAITING, code);
    const warning = known?.tone === "warning";
    return html`<div class="waiting ${warning ? "warning" : ""}">
      <h3>${t("label.waiting")}</h3>
      <div class="title">
        <ha-icon icon=${warning ? "mdi:alert-outline" : "mdi:timer-sand"}></ha-icon>
        <span>${known === undefined ? code : t(known.title)}</span>
      </div>
      ${known === undefined ? nothing : html`<p class="hint">${t(known.hint)}</p>`} ${code === WAIT_PAUSED ? this._renderResume() : nothing}
    </div>`;
  }

  /** The button that resumes a paused learning, with the error of a failed call. */
  private _renderResume(): TemplateResult | typeof nothing {
    if (this.smartPiEntities.climate === undefined) {
      return nothing;
    }
    return html`<button type="button" ?disabled=${this._resuming} @click=${this._resume}>${t("action.resume")}</button>
      ${this._resumeError === undefined ? nothing : html`<p class="error" role="alert">${this._resumeError}</p>`}`;
  }

  /**
   * Resume the learning of the thermostat. The entity goes in the data of the call: the `callService` of the SDK has no separate
   * target, and Home Assistant reads `entity_id` from the data.
   */
  private readonly _resume = async (): Promise<void> => {
    const hass = this.hass;
    const climate = this.smartPiEntities.climate;
    if (hass === undefined || climate === undefined || this._resuming) {
      return;
    }
    this._resuming = true;
    this._resumeError = undefined;
    try {
      await hass.callService(RESUME_DOMAIN, RESUME_SERVICE, { learning_enabled: true, entity_id: climate });
    } catch (error) {
      const detail = error instanceof Error && error.message !== "" ? ` ${error.message}` : "";
      this._resumeError = `${t("resume.error")}${detail}`;
    } finally {
      this._resuming = false;
    }
  };
}
