/**
 * The heating widget of a SmartPI thermostat: the power now, the deviation from the setpoint now, and how well the setpoint was
 * held over the last 24 hours.
 *
 * The 24 hour summary is computed from the recorded history of the diagnostics sensor (see `regulation-summary.ts`), read once
 * the widget is on the page and kept for a few minutes.
 */

import { css, html, nothing } from "lit";
import type { TemplateResult } from "lit";

import { SmartPiElement, sharedStyles } from "./base.js";
import type { SmartPiDiagnostics } from "./entities.js";
import { MISSING, deviation, formatPercent, formatSpread, formatTemperature } from "./format.js";
import { readHistory } from "./history.js";
import { summarize } from "./regulation-summary.js";
import type { HistorySample } from "./regulation-summary.js";
import { t } from "./translations.js";

/** Where the reading of the history stands. */
type HistoryStatus = "idle" | "loading" | "ready" | "error";

/** The widget of the heating. */
export class SmartPiHeatingWidget extends SmartPiElement {
  static override properties = {
    ...SmartPiElement.properties,
    _status: { state: true },
    _samples: { state: true },
  };

  static override styles = [
    sharedStyles,
    css`
      dl {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px 12px;
        margin: 0 0 12px;
      }
      dt {
        color: var(--secondary-text-color);
        min-width: 0;
        overflow-wrap: anywhere;
      }
      dd {
        margin: 0;
        text-align: right;
        font-weight: 500;
      }
      .power {
        margin-bottom: 12px;
      }
      .power .bar {
        margin: 4px 0;
      }
      .power .row {
        display: flex;
        justify-content: space-between;
        gap: 12px;
      }
      .power .row span:first-child {
        color: var(--secondary-text-color);
      }
      .info {
        display: inline-flex;
        vertical-align: middle;
        cursor: help;
        color: var(--secondary-text-color);
      }
      .info ha-icon {
        --mdc-icon-size: 16px;
      }
    `,
  ];

  /** Where the reading of the history stands. */
  declare _status: HistoryStatus;
  /** The samples of the last reading. */
  declare _samples: readonly HistorySample[];

  /** The answer being waited for, so that a late answer of an older request is ignored. */
  private _requested: Promise<HistorySample[]> | undefined;
  private _requestedSensor: string | undefined;

  constructor() {
    super();
    this._status = "idle";
    this._samples = [];
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>): void {
    super.willUpdate(changed);
    this._readHistory();
  }

  /** Read the history when the summary is shown, and again when the cached answer is older than a few minutes. */
  private _readHistory(): void {
    const hass = this.hass;
    const sensor = this.smartPiEntities.sensor;
    const diagnostics = this.diagnostics;
    if (hass === undefined || sensor === undefined || diagnostics === undefined || diagnostics.step === "discovery") {
      return;
    }
    const request = readHistory(hass, sensor);
    if (request === this._requested && sensor === this._requestedSensor) {
      return;
    }
    if (sensor !== this._requestedSensor) {
      this._samples = [];
    }
    this._requested = request;
    this._requestedSensor = sensor;
    if (this._samples.length === 0) {
      this._status = "loading";
    }
    request.then(
      (samples) => {
        if (this._requested === request) {
          this._samples = samples;
          this._status = "ready";
        }
      },
      () => {
        if (this._requested === request) {
          this._status = "error";
        }
      },
    );
  }

  protected override render(): TemplateResult {
    const hass = this.hass;
    const title = t("widget.heating.title");
    if (hass === undefined || this.thermostatId === "") {
      return html``;
    }
    const diagnostics = this.diagnostics;
    if (diagnostics === undefined) {
      return this.renderUnavailable(title);
    }
    return html`<h2>${title}</h2>
      ${this._renderPower(diagnostics)} ${this._renderDeviation(diagnostics)} ${this._renderSummary(diagnostics)}`;
  }

  /** The heating power applied, as a bar and a number. */
  private _renderPower(diagnostics: SmartPiDiagnostics): TemplateResult {
    const hass = this.hass as NonNullable<typeof this.hass>;
    return html`<div class="power">
      <div class="row"><span>${t("heating.power")}</span> <strong>${this.value(formatPercent(diagnostics.powerPercent, hass))}</strong></div>
      ${this.renderBar(diagnostics.powerPercent, t("heating.power"))}
    </div>`;
  }

  /** The deviation of the room from the setpoint now. */
  private _renderDeviation(diagnostics: SmartPiDiagnostics): TemplateResult {
    const hass = this.hass as NonNullable<typeof this.hass>;
    const text = formatTemperature(deviation(diagnostics.indoor, diagnostics.setpoint), hass, 1, true);
    return html`<dl>
      <dt>${t("heating.deviation")}</dt>
      <dd>${this.value(text)}</dd>
    </dl>`;
  }

  /** A hint reached by the keyboard: its text is the accessible name and the tooltip. */
  private _renderHint(): TemplateResult {
    const text = t("heating.tooltip");
    return html`<span class="info" tabindex="0" role="img" title=${text} aria-label=${text}><ha-icon icon="mdi:information-outline"></ha-icon></span>`;
  }

  /** The summary of the last 24 hours, or the reason why there is none. */
  private _renderSummary(diagnostics: SmartPiDiagnostics): TemplateResult {
    const hass = this.hass as NonNullable<typeof this.hass>;
    if (diagnostics.step === "discovery") {
      return html`<p class="note">${t("heating.after_discovery")}</p>`;
    }
    if (this._status === "error") {
      return html`<p class="note" role="status">${t("heating.history_unavailable")}</p>`;
    }
    if (this._status !== "ready") {
      return html`<dl aria-busy="true">
        <dt>${t("heating.typical")}</dt>
        <dd>${this.value(MISSING)}</dd>
        <dt>${t("heating.overshoot")}</dt>
        <dd>${this.value(MISSING)}</dd>
      </dl>`;
    }
    const summary = summarize(this._samples, { end: Date.now() / 1000, cool: this.climateState?.state === "cool" });
    if (!summary.enough) {
      return html`<p class="note" role="status">${t("heating.not_enough")}</p>`;
    }
    const overshoot = summary.largestOvershoot;
    // An overshoot that rounds to 0.0 is no overshoot: the dash of a missing value is for a missing value only.
    const overshootText =
      overshoot === undefined ? MISSING : Math.round(overshoot * 10) <= 0 ? t("heating.none") : formatTemperature(overshoot, hass, 1, true);
    return html`<dl>
      <dt>${t("heating.typical")} ${this._renderHint()}</dt>
      <dd>${this.value(formatSpread(summary.typicalDeviation, hass))}</dd>
      <dt>${t("heating.overshoot")} ${this._renderHint()}</dt>
      <dd>${this.value(overshootText)}</dd>
    </dl>`;
  }
}
