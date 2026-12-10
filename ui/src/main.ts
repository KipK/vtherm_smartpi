/**
 * The entry point of the SmartPI UI plugin of the Versatile Thermostat dashboard.
 *
 * Two read-only widgets on the overview of a thermostat, shown only for a thermostat that regulates with SmartPI and whose
 * diagnostics sensor is found: the status of the learning, then the heating. Two settings sections, one in the menu of a thermostat
 * that regulates with SmartPI and one in the general configuration for the defaults, drawn by the same element. The elements are
 * defined before the plugin registers: the dashboard creates them when it shows a contribution.
 */

import { CORE_MENU_GROUPS, registerUiPlugin } from "@vtherm/dashboard-sdk";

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

registerUiPlugin({
  id: PLUGIN_ID,
  translations,
  contributions: {
    thermostat_config: [
      {
        id: `${PLUGIN_ID}.tab.main`,
        title: "section.title",
        icon: "mdi:brain",
        group: CORE_MENU_GROUPS.settings,
        component: "vtherm-smartpi-settings",
        placement: { after: "core_tpi.tab.main" },
        // The section writes by itself, through the commands of the integration: it draws its own Discard and Save.
        save_actions: "component",
        visible: ({ values }) => values["proportional_function"] === "smartpi",
      },
    ],
    general_config: [
      {
        id: `${PLUGIN_ID}.general.main`,
        title: "section.defaults_title",
        icon: "mdi:brain",
        group: CORE_MENU_GROUPS.settings,
        component: "vtherm-smartpi-settings",
        placement: { after: "core_tpi.general.main" },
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
