/**
 * The entry point of the SmartPI UI plugin of the Versatile Thermostat dashboard.
 *
 * Two read-only widgets on the overview of a thermostat, shown only for a thermostat that regulates with SmartPI and whose
 * diagnostics sensor is found: the status of the learning, then the heating. A regulation page right under the overview in
 * the menu of the thermostat: the two widgets, the room model, the learning and the charts of the last 24 hours. Two settings
 * sections at the end of their menu, under a SmartPI heading, one in the menu of a thermostat that regulates with SmartPI and one
 * in the general configuration for the defaults, drawn by the same element. The elements are defined before the plugin registers: the dashboard
 * creates them when it shows a contribution.
 */

import { defineHaBetterHistory } from "@kipk/ha-better-history";
import { registerUiPlugin } from "@vtherm/dashboard-sdk";

import { HISTORY_TAG, SmartPiAnalysisPage } from "./analysis-page.js";
import { isSmartPiVisible } from "./entities.js";
import { SmartPiHeatingWidget } from "./heating-widget.js";
import { SmartPiSettingsCard } from "./settings-card.js";
import { SmartPiStatusWidget } from "./status-widget.js";
import { translations } from "./translations.js";

/** The identifier of the plugin, the one that Python declares. */
export const PLUGIN_ID = "vtherm_smartpi";

/** Define an element once: a module can be imported again, in a test or after a hot update. */
function define(tag: string, element: CustomElementConstructor): void {
  if (customElements.get(tag) === undefined) {
    customElements.define(tag, element);
  }
}

define("vtherm-smartpi-status-widget", SmartPiStatusWidget);
define("vtherm-smartpi-heating-widget", SmartPiHeatingWidget);
define("vtherm-smartpi-settings", SmartPiSettingsCard);
define("vtherm-smartpi-analysis", SmartPiAnalysisPage);
// Its own tag: Equinox defines the same element under another tag, possibly from another version of the library.
defineHaBetterHistory(HISTORY_TAG);

registerUiPlugin({
  id: PLUGIN_ID,
  translations,
  contributions: {
    thermostat_config: [
      {
        id: `${PLUGIN_ID}.tab.main`,
        title: "section.title",
        icon: "mdi:brain",
        // Its own heading at the end of the menu: these settings belong to the SmartPI integration, saved and applied by it, not to
        // the configuration of Versatile Thermostat.
        group: "menu.group",
        component: "vtherm-smartpi-settings",
        placement: { last: true },
        // The section writes by itself, through the commands of the integration: it draws its own Discard and Save.
        save_actions: "component",
        visible: ({ values }) => values["proportional_function"] === "smartpi",
      },
      {
        id: `${PLUGIN_ID}.tab.analysis`,
        title: "analysis.title",
        icon: "mdi:chart-line",
        // Right under the overview of the thermostat, without a heading, as a second view of it.
        placement: { after: "core.page.thermostat_overview" },
        component: "vtherm-smartpi-analysis",
        // A read-only page: it has nothing to save, so the dashboard must not draw its save actions.
        save_actions: "component",
        visible: ({ hass, thermostatId, values }) => isSmartPiVisible(hass, thermostatId, values),
      },
    ],
    general_config: [
      {
        id: `${PLUGIN_ID}.general.main`,
        title: "section.defaults_title",
        icon: "mdi:brain",
        group: "menu.group",
        component: "vtherm-smartpi-settings",
        placement: { last: true },
        save_actions: "component",
      },
    ],
    thermostat_widget: [
      {
        id: `${PLUGIN_ID}.widget.status`,
        component: "vtherm-smartpi-status-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: "core.widget.alerts" },
        visible: ({ hass, thermostatId, values }) => isSmartPiVisible(hass, thermostatId, values),
      },
      {
        id: `${PLUGIN_ID}.widget.heating`,
        component: "vtherm-smartpi-heating-widget",
        size: { columns: 1, rows: 2 },
        placement: { after: `${PLUGIN_ID}.widget.status` },
        visible: ({ hass, thermostatId, values }) => isSmartPiVisible(hass, thermostatId, values),
      },
    ],
  },
});
