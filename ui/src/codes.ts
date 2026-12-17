/**
 * The codes that SmartPI publishes in its summary, and the texts and tones that go with them.
 *
 * A code that is not in a table is shown as it is, in a neutral tone: a code the user can read, however raw, is better than a
 * hidden one, and an unknown code never breaks the widget.
 */

import type { TranslationKey } from "./translations.js";

/** The tone of a block: a warning asks the user to look, an info only informs. */
export type Tone = "info" | "warning";

/** The three steps of the track, in order. */
export const STEP_TRACK = ["discovery", "learning", "ready"] as const;

/** A step of the track. */
export type TrackStep = (typeof STEP_TRACK)[number];

/** The label of each step of the track. */
export const STEP_LABELS: Readonly<Record<TrackStep, TranslationKey>> = {
  discovery: "step.discovery",
  learning: "step.learning",
  ready: "step.ready",
};

/** The icon of each step of the track. */
export const STEP_ICONS: Readonly<Record<TrackStep, string>> = {
  discovery: "mdi:magnify",
  learning: "mdi:school-outline",
  ready: "mdi:check-decagram-outline",
};

/** The stage that the learning publishes during the measurement pulses of the discovery. */
export const PULSES_STAGE = "measurement pulses";

/** The activity codes, with their text and icon. */
export const ACTIVITIES: Readonly<Record<string, { readonly key: TranslationKey; readonly icon: string }>> = {
  off: { key: "activity.off", icon: "mdi:power" },
  "waiting for the room temperature": { key: "activity.no_temperature", icon: "mdi:thermometer-alert" },
  "calibration pulse": { key: "activity.calibration", icon: "mdi:tune-vertical" },
  "measurement pulse": { key: "activity.measurement", icon: "mdi:pulse" },
  "discovery cycle": { key: "activity.discovery", icon: "mdi:swap-vertical" },
  "power cut": { key: "activity.cut", icon: "mdi:fire-off" },
  "full power": { key: "activity.full", icon: "mdi:fire" },
  "at setpoint": { key: "activity.at_setpoint", icon: "mdi:equal" },
  "approaching setpoint": { key: "activity.approaching", icon: "mdi:trending-up" },
};

/** The state of a calibration while it is not idle. */
export const CALIBRATION_IDLE = "idle";

/** The step of a calibration, in words. Between two pulses the state is `waiting`, which the activity does not show. */
export const CALIBRATION_STEPS: Readonly<Record<string, TranslationKey>> = {
  waiting: "calibration.step.waiting",
  rest: "calibration.step.rest",
  "full power": "calibration.step.full_power",
  stop: "calibration.step.stop",
};

/** Why a calibration in progress waits for its next pulse. */
export const CALIBRATION_WAIT_REASONS: Readonly<Record<string, TranslationKey>> = {
  "learning blocked": "calibration.wait.learning_blocked",
  "quiet night": "calibration.wait.quiet_night",
  "steady setpoint": "calibration.wait.steady_setpoint",
  "setpoint history": "calibration.wait.setpoint_history",
  "heating cut expected": "calibration.wait.heating_cut",
  "pulse start conditions": "calibration.wait.pulse_rules",
};

/** How a calibration ended, or that it runs. `readings agree` is the success word of a calibration saved by an earlier version. */
export const CALIBRATION_RESULTS: Readonly<Record<string, TranslationKey>> = {
  "in progress": "calibration.result.in_progress",
  "response confirmed": "calibration.result.confirmed",
  "readings agree": "calibration.result.readings_agree",
  "pulses done": "calibration.result.pulses_done",
  "time limit": "calibration.result.time_limit",
  cancelled: "calibration.result.cancelled",
};

/** The reading of the heating rate of a calibration. */
export const HEATING_RATE_READINGS: Readonly<Record<string, TranslationKey>> = {
  agree: "calibration.rate.agree",
  disagree: "calibration.rate.disagree",
  "not read": "calibration.rate.not_read",
};

/** Why a pulse of a calibration was interrupted. */
export const INTERRUPTION_REASONS: Readonly<Record<string, TranslationKey>> = {
  "setpoint change": "calibration.interruption.setpoint_change",
  "thermostat stopped": "calibration.interruption.stopped",
  "mode change": "calibration.interruption.mode_change",
  "learning paused": "calibration.interruption.learning_paused",
  "heating unavailable": "calibration.interruption.heating_unavailable",
  disturbance: "calibration.interruption.disturbance",
  "water temperature missing": "calibration.interruption.water_missing",
  "waiting for water sample": "calibration.interruption.water_waiting",
};

/** Where the automatic calibration stands. `waiting: quiet night (first model not measured)` is the word of an earlier version. */
export const AUTOMATIC_STATUSES: Readonly<Record<string, TranslationKey>> = {
  "not needed": "calibration.auto.not_needed",
  "waiting: 3 days after the update": "calibration.auto.waiting_update",
  "waiting: quiet night": "calibration.auto.waiting_night",
  "waiting: quiet night (response not confirmed)": "calibration.auto.waiting_night_unconfirmed",
  "waiting: quiet night (first model not measured)": "calibration.auto.waiting_night_unconfirmed",
  "in progress": "calibration.auto.in_progress",
  "attempts used": "calibration.auto.attempts_used",
  "home position unknown": "calibration.auto.position_unknown",
};

/** What the learning waits for: the title and hint keys, and the tone. */
export interface WaitingEntry {
  readonly title: TranslationKey;
  readonly hint: TranslationKey;
  readonly tone: Tone;
}

/** The code of a pause of the learning, the only one that offers an action. */
export const WAIT_PAUSED = "paused";

/** The waiting codes. */
export const WAITING: Readonly<Record<string, WaitingEntry>> = {
  paused: { title: "wait.paused.title", hint: "wait.paused.hint", tone: "warning" },
  disturbance: { title: "wait.disturbance.title", hint: "wait.disturbance.hint", tone: "warning" },
  "heating unavailable": { title: "wait.heating_unavailable.title", hint: "wait.heating_unavailable.hint", tone: "warning" },
  "water temperature missing": { title: "wait.water_missing.title", hint: "wait.water_missing.hint", tone: "warning" },
  "waiting for water sample": { title: "wait.water_waiting.title", hint: "wait.water_waiting.hint", tone: "info" },
  "outdoor temperature": { title: "wait.outdoor.title", hint: "wait.outdoor.hint", tone: "warning" },
  "larger temperature changes": { title: "wait.larger_changes.title", hint: "wait.larger_changes.hint", tone: "info" },
  "clearer heating response": { title: "wait.clearer_response.title", hint: "wait.clearer_response.hint", tone: "info" },
  "night or cloudy period": { title: "wait.night.title", hint: "wait.night.hint", tone: "info" },
  "room settling": { title: "wait.settling.title", hint: "wait.settling.hint", tone: "info" },
  "confirming measurement": { title: "wait.confirmation.title", hint: "wait.confirmation.hint", tone: "info" },
  "larger indoor-outdoor difference": { title: "wait.gap.title", hint: "wait.gap.hint", tone: "info" },
  "steady setpoint": { title: "wait.steady_setpoint.title", hint: "wait.steady_setpoint.hint", tone: "info" },
  "steady heating": { title: "wait.steady_power.title", hint: "wait.steady_power.hint", tone: "info" },
  "setpoint changes": { title: "wait.setpoint_changes.title", hint: "wait.setpoint_changes.hint", tone: "info" },
  "consistent measurements": { title: "wait.consistent.title", hint: "wait.consistent.hint", tone: "info" },
  "hotter water": { title: "wait.hotter_water.title", hint: "wait.hotter_water.hint", tone: "info" },
  "next heating stop": { title: "wait.next_stop.title", hint: "wait.next_stop.hint", tone: "info" },
};

/** The text of the step line, from the step and the learning stage. Undefined for a step that has no line. */
export function stepLineKey(step: string | undefined, stage: string | undefined): TranslationKey | undefined {
  switch (step) {
    case "discovery":
      return stage === PULSES_STAGE ? "stepline.discovery_pulses" : "stepline.discovery_bootstrap";
    case "learning":
      return "stepline.learning";
    case "ready":
      return "stepline.ready";
    case "to confirm":
      return "stepline.to_confirm";
    default:
      return undefined;
  }
}

/** Find a code in a table of codes, ignoring the properties that every object has (a code such as `constructor` is unknown). */
export function lookup<T>(table: Readonly<Record<string, T>>, code: string | undefined): T | undefined {
  return code !== undefined && Object.hasOwn(table, code) ? table[code] : undefined;
}
