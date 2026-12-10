# SmartPI module of the VTherm dashboard

Sources of the JavaScript module that the integration declares to the Versatile Thermostat dashboard
(plugin `vtherm_smartpi`, see `custom_components/vtherm_smartpi/smartpi/dashboard.py`). It adds two read-only widgets to the overview of
a SmartPI thermostat: the status of the learning, and the heating (power, deviation, 24 hour summary), and two settings sections: one in
the menu of a SmartPI thermostat and one for the defaults in the general configuration (the same element draws both).

The built module, `custom_components/vtherm_smartpi/www/vtherm-smartpi.js`, is **committed**: Home Assistant and HACS install the
component as it is, and nothing builds it at install time. Rebuild it and commit it in the same commit as the sources.

## Build and test

Node 20.19 or later is required.

```bash
cd ui
npm install          # or `npm ci` to follow package-lock.json exactly
npm run typecheck    # tsc --noEmit
npm test             # vitest run (happy-dom, fake dashboard of the SDK)
npm run build        # writes ../custom_components/vtherm_smartpi/www/vtherm-smartpi.js
```

The build is deterministic: two builds from the same sources and the same `package-lock.json` give the same bytes. The module is a
single ES module with the SDK bundled, because the dashboard page defines no import map; it has no bare import and no chunk.

## Sources

| File | Role |
| --- | --- |
| `src/main.ts` | Defines the elements (the history element of `ha-better-history` under its own tag), registers the plugin, the two widgets, the two settings sections, the regulation page and their visibility. |
| `src/entities.ts` | Pure discovery of the climate entity and the diagnostics sensor, reading of the published `live` block. |
| `src/regulation-summary.ts` | Pure computation of the 24 hour summary from the recorded history. |
| `src/history.ts` | Reading of the history through the WebSocket, with a 5 minute cache. |
| `src/format.ts` | Number and temperature formats; a missing value is a dash, never zero. |
| `src/codes.ts` | Published codes mapped to texts, icons and tones; an unknown code is shown as it is. |
| `src/base.ts` | Base element: properties of the dashboard, language, quiet redraw. |
| `src/status-widget.ts`, `src/heating-widget.ts` | The two widgets. |
| `src/settings-api.ts` | The three admin commands of the settings, and the read of the labels from the Home Assistant translations of the integration. |
| `src/settings-fields.ts` | Pure rules of the settings: grouping, visibility, selectors, labels, draft. |
| `src/settings-card.ts` | The settings section: own Discard and Save, scope switch, actions on the thermostat. |
| `src/analysis.ts` | Pure reading of the room model and learning values, and the configuration of the 24 hour charts. |
| `src/analysis-page.ts` | The regulation page of the menu of a thermostat: the two widgets, values and charts. |
| `src/translations.ts` | English, French and German catalogs. |
