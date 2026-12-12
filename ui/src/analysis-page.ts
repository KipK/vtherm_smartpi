/**
 * The regulation page of a SmartPI thermostat, an entry of the menu of the thermostat: the two widgets of the overview (status of
 * the learning, heating), the room model and the learning, then the charts of the last 24 hours.
 *
 * Read-only, except the Resume button of the status widget. The values come from the published diagnostics; the charts read the
 * recorded `history` attribute through the history element of `ha-better-history`, defined by the plugin under its own tag.
 */

import { css, html } from "lit";
import type { TemplateResult } from "lit";

import { analysisCharts, readAnalysis } from "./analysis.js";
import type { AnalysisCharts, AnalysisValues } from "./analysis.js";
import { CARD_FRAME, SmartPiElement, sharedStyles } from "./base.js";
import { AUTOMATIC_STATUSES, CALIBRATION_RESULTS, HEATING_RATE_READINGS, INTERRUPTION_REASONS, WAITING, lookup } from "./codes.js";
import { MISSING, formatDateTime, formatNumber } from "./format.js";
import { t } from "./translations.js";
import type { TranslationKey } from "./translations.js";

/** The tag of the history element, distinct from the one of Equinox, which may load another version in the same page. */
export const HISTORY_TAG = "vtherm-smartpi-history";

/** The labels of the steps of the plain summary. */
const STEP_KEYS: Readonly<Record<string, TranslationKey>> = {
  discovery: "step.discovery",
  learning: "step.learning",
  ready: "step.ready",
  "to confirm": "step.to_confirm",
};

/** A duration below this many minutes is shown in minutes, a longer one in hours. */
const MINUTES_LIMIT = 90;

/** The analysis page. */
export class SmartPiAnalysisPage extends SmartPiElement {
  static override styles = [
    sharedStyles,
    css`
      h1 {
        font-size: 1.5rem;
        font-weight: 400;
        margin: 0 0 16px;
      }
      .cards {
        display: grid;
        gap: 16px;
      }
      .summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 16px;
      }
      .card-content {
        padding: 16px;
      }
      dl {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 12px 16px;
        margin: 0 0 12px;
      }
      dl div {
        min-width: 0;
      }
      dt {
        color: var(--secondary-text-color);
        font-size: 0.875rem;
        overflow-wrap: anywhere;
      }
      dd {
        margin: 2px 0 0;
        font-size: 1.125rem;
        font-weight: 500;
      }
      dd ul {
        list-style: none;
        margin: 0;
        padding: 0;
        font-size: 0.875rem;
        font-weight: 400;
      }
      dd .bar {
        margin-top: 4px;
      }
      .chart {
        display: flex;
        width: 100%;
        min-width: 0;
        height: min(360px, 46vh);
        min-height: 260px;
        --better-history-min-height: 0px;
      }
      .chart + .note {
        margin-top: 8px;
      }
      .note + .chart {
        margin-top: 16px;
      }
    `,
  ];

  private _charts: { readonly key: string; readonly charts: AnalysisCharts } | undefined;

  /** The charts, built again only when the sensor or the language changes, so that the history is not fetched at every draw. */
  private _chartsFor(sensor: string): AnalysisCharts {
    const key = `${sensor}|${this.hass?.language ?? ""}`;
    if (this._charts?.key !== key) {
      const charts = analysisCharts(sensor, {
        a: t("analysis.series.a"),
        b: t("analysis.series.b"),
        stage: t("analysis.series.stage"),
        block: t("analysis.series.block"),
        kp: t("analysis.series.kp"),
        ki: t("analysis.series.ki"),
        integral: t("analysis.series.integral"),
      });
      this._charts = { key, charts };
    }
    return this._charts.charts;
  }

  override render(): TemplateResult {
    const sensor = this.smartPiEntities.sensor;
    const values = sensor === undefined ? undefined : readAnalysis(this.hass?.states[sensor]);
    if (sensor === undefined || values === undefined) {
      return html`<h1>${t("analysis.heading")}</h1>
        <ha-card style=${CARD_FRAME}><div class="card-content"><p class="note" role="status">${t("status.unavailable")}</p></div></ha-card>`;
    }
    const charts = this._chartsFor(sensor);
    return html`<h1>${t("analysis.heading")}</h1>
      <div class="cards">
        <div class="summary">
          <ha-card style=${CARD_FRAME}>
            <vtherm-smartpi-status-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-status-widget>
          </ha-card>
          <ha-card style=${CARD_FRAME}>
            <vtherm-smartpi-heating-widget .hass=${this.hass} .thermostatId=${this.thermostatId} .narrow=${this.narrow} .language=${this.language}></vtherm-smartpi-heating-widget>
          </ha-card>
        </div>
        <ha-card style=${CARD_FRAME}><div class="card-content">${this._renderModel(values)}${this._renderLearning(values)}${this._renderCalibration(values)}</div></ha-card>
        <ha-card style=${CARD_FRAME}>
          <div class="card-content">
            <h2>${t("analysis.charts.model")}</h2>
            ${this._renderChart(charts.model)}
            <p class="note">${t("analysis.charts.model_note")}</p>
          </div>
        </ha-card>
        <ha-card style=${CARD_FRAME}>
          <div class="card-content">
            <h2>${t("analysis.charts.regulation")}</h2>
            ${this._renderChart(charts.gains)}
            <p class="note">${t("analysis.charts.gains_note")}</p>
            ${this._renderChart(charts.integral)}
            <p class="note">${t("analysis.charts.integral_note")}</p>
          </div>
        </ha-card>
      </div>`;
  }

  private _renderModel(values: AnalysisValues): TemplateResult {
    const hass = this.hass;
    if (hass === undefined) {
      return html``;
    }
    const tau = values.tauReliable
      ? this._withUnit(formatNumber(values.tauHours, hass, 1), "h")
      : html`<span class="missing">${t("analysis.model.tau_unreliable")}</span>`;
    return html`<h2>${t("analysis.model.title")}</h2>
      <dl>
        ${this._item("analysis.model.a", this._withUnit(formatNumber(values.a, hass, 2), "°C/h"))}
        ${this._item("analysis.model.b", this._withUnit(formatNumber(values.b, hass, 3), "h⁻¹"))}
        ${this._item("analysis.model.tau", tau)}
        ${this._item("analysis.model.dead_time", this.value(this._duration(values.deadTimeSeconds)))}
        ${this._item("analysis.model.response", this.value(this._duration(values.responseSeconds)))}
      </dl>
      <p class="note">${t("analysis.model.note")}</p>`;
  }

  private _renderLearning(values: AnalysisValues): TemplateResult {
    const step = this.diagnostics?.step;
    const stepKey = step === undefined ? undefined : lookup(STEP_KEYS, step);
    const blocked = values.blockReason === undefined ? undefined : lookup(WAITING, values.blockReason);
    const state = values.blockReason === undefined ? t("analysis.learning.active") : blocked !== undefined ? t(blocked.title) : values.blockReason;
    return html`<h3>${t("analysis.learning.title")}</h3>
      <dl>
        ${this._item("analysis.learning.state", html`${state}`)}
        ${this._item("analysis.learning.step", this.value(stepKey !== undefined ? t(stepKey) : step ?? MISSING))}
        ${this._item("analysis.learning.count_a", this._count(values.countA, values.targetA, t("analysis.learning.count_a")))}
        ${this._item("analysis.learning.count_b", this._count(values.countB, values.targetB, t("analysis.learning.count_b")))}
      </dl>`;
  }

  /** The last calibration: whether it confirmed the response model (the aim), then what it read and what is left to do. */
  private _renderCalibration(values: AnalysisValues): TemplateResult {
    const hass = this.hass;
    if (hass === undefined) {
      return html``;
    }
    const calibration = values.calibration;
    return html`<h3>${t("analysis.calibration.title")}</h3>
      <dl>
        ${this._item("analysis.calibration.result", this.value(this._known(CALIBRATION_RESULTS, calibration.result)))}
        ${this._item("analysis.calibration.confirmed", this.value(this._yesNo(calibration.responseConfirmed)))}
        ${this._item("analysis.calibration.responses", this.value(formatNumber(calibration.responsesRead, hass, 0)))}
        ${this._item("analysis.calibration.rate", this.value(this._known(HEATING_RATE_READINGS, calibration.heatingRateReading)))}
        ${this._item("analysis.calibration.pulses", this.value(formatNumber(calibration.pulsesDone, hass, 0)))}
        ${this._item("analysis.calibration.interruptions", this._interruptions(calibration.interruptions))}
        ${this._item("analysis.calibration.automatic", this.value(this._known(AUTOMATIC_STATUSES, calibration.automaticStatus)))}
        ${this._item("analysis.calibration.last", this.value(formatDateTime(calibration.lastTime, hass)))}
      </dl>
      <p class="note">${t("analysis.calibration.note")}</p>`;
  }

  /** The text of a code of a table, the code as it is when unknown, the dash when missing. */
  private _known(table: Readonly<Record<string, TranslationKey>>, code: string | undefined): string {
    if (code === undefined) {
      return MISSING;
    }
    const key = lookup(table, code);
    return key === undefined ? code : t(key);
  }

  private _yesNo(value: boolean | undefined): string {
    return value === undefined ? MISSING : t(value ? "common.yes" : "common.no");
  }

  /** The interrupted pulses with their reason and time, `none` for an empty list, the dash when the list is not published. */
  private _interruptions(list: AnalysisValues["calibration"]["interruptions"]): TemplateResult {
    const hass = this.hass;
    if (hass === undefined || list === undefined) {
      return this.value(MISSING);
    }
    if (list.length === 0) {
      return html`${t("analysis.calibration.no_interruptions")}`;
    }
    return html`<ul>
      ${list.map((item) => html`<li>${this._known(INTERRUPTION_REASONS, item.reason)} (${formatDateTime(item.at, hass)})</li>`)}
    </ul>`;
  }

  private _renderChart(config: AnalysisCharts[keyof AnalysisCharts]): TemplateResult {
    return html`<vtherm-smartpi-history
      class="chart"
      .hass=${this.hass}
      .config=${config}
      .language=${this.hass?.language}
      .showControls=${false}
      .toolsOpen=${false}
      .showExportButton=${false}
      .showImportButton=${false}
      .showLineModeButtons=${false}
      .showTimeRangeSelector=${false}
    ></vtherm-smartpi-history>`;
  }

  private _item(label: TranslationKey, value: TemplateResult): TemplateResult {
    return html`<div><dt>${t(label)}</dt><dd>${value}</dd></div>`;
  }

  /** A formatted number followed by its unit, or the dash alone. */
  private _withUnit(text: string, unit: string): TemplateResult {
    return text === MISSING ? this.value(MISSING) : html`${text} ${unit}`;
  }

  /** A duration in minutes, or in hours above an hour and a half, or the dash. */
  private _duration(seconds: number | undefined): string {
    const hass = this.hass;
    if (hass === undefined || seconds === undefined) {
      return MISSING;
    }
    const minutes = seconds / 60;
    return minutes < MINUTES_LIMIT
      ? t("unit.minutes", { n: formatNumber(minutes, hass, 0) })
      : t("unit.hours", { n: formatNumber(minutes / 60, hass, 1) });
  }

  /** The measurements done against their target, with a bar, or the dash. */
  private _count(done: number | undefined, target: number | undefined, label: string): TemplateResult {
    if (done === undefined) {
      return this.value(MISSING);
    }
    if (target === undefined || target <= 0) {
      return html`${done}`;
    }
    return html`${done} / ${target}${this.renderBar((Math.min(done, target) / target) * 100, label)}`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "vtherm-smartpi-analysis": SmartPiAnalysisPage;
  }
}
