/**
 * Reading of the recorded history of the diagnostics sensor, with a cache.
 *
 * The recorder reads its database at each call, so one answer is kept for a few minutes and shared by every widget that asks for the
 * same sensor, including a call that is still running. A failed call is kept for a shorter time, so that a recorder that is down
 * is not asked again at every state change.
 */

import type { Hass } from "@vtherm/dashboard-sdk";

import { WINDOW_SECONDS, parseHistory } from "./regulation-summary.js";
import type { HistorySample } from "./regulation-summary.js";

/** How long an answer is kept, in milliseconds. */
export const CACHE_MS = 5 * 60 * 1000;

/** How long a failure is kept, in milliseconds. */
export const FAILURE_CACHE_MS = 60 * 1000;

interface CacheEntry {
  readonly at: number;
  readonly ttl: number;
  readonly result: Promise<HistorySample[]>;
}

const cache = new Map<string, CacheEntry>();

/** Forget every cached answer. Used by the tests. */
export function clearHistoryCache(): void {
  cache.clear();
}

/** Whether the history of a sensor must be read again at `now`. */
export function isHistoryStale(sensor: string, now: number = Date.now()): boolean {
  const entry = cache.get(sensor);
  return entry === undefined || now - entry.at >= entry.ttl;
}

/**
 * Read the last 24 hours of the diagnostics sensor, with its attributes.
 *
 * @param hass - The state of Home Assistant.
 * @param sensor - The entity id of the diagnostics sensor.
 * @param now - The current time in milliseconds, for the tests.
 * @returns The samples, in order. Rejects when the recorder cannot be read.
 */
export function readHistory(hass: Hass, sensor: string, now: number = Date.now()): Promise<HistorySample[]> {
  const cached = cache.get(sensor);
  if (cached !== undefined && now - cached.at < cached.ttl) {
    return cached.result;
  }
  const result = hass
    .callWS<Record<string, unknown>>({
      type: "history/history_during_period",
      start_time: new Date(now - WINDOW_SECONDS * 1000).toISOString(),
      end_time: new Date(now).toISOString(),
      entity_ids: [sensor],
      minimal_response: false,
      no_attributes: false,
    })
    .then((answer) => parseHistory(answer?.[sensor]));
  const entry: CacheEntry = { at: now, ttl: CACHE_MS, result };
  cache.set(sensor, entry);
  result.catch(() => {
    // A failure is kept for a shorter time than an answer.
    if (cache.get(sensor) === entry) {
      cache.set(sensor, { at: now, ttl: FAILURE_CACHE_MS, result });
    }
  });
  return result;
}
