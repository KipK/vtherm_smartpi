# Versatile Thermostat SmartPI

[Lire la version française](README.fr.md)

<p align="center">
  <img src="https://github.com/KipK/vtherm_smartpi/raw/master/assets/brand/logo.png" alt="SmartPI Logo" width="300" />
</p>

<p align="center">
  <strong>Self-Adaptive PI Thermostat Control for Home Assistant</strong>
</p>

<p align="center">
  A model-based PI controller that learns your room's thermal behavior and adapts regulation automatically — beyond fixed-coefficient approaches.
</p>

> [!IMPORTANT]
> Like TPI, SmartPI is available only for VTherms configured over a switch, over a valve, or over a climate entity with valve control.

## 🌟 What is SmartPI?

SmartPI is an advanced PI-based thermal control algorithm built around a first-order thermal model (1R1C) rather than a classic PID loop. It learns your room's heating capability, heat loss rate and dead time, then uses that model to compute a much more accurate heating command than fixed-time proportional controllers.

- **1R1C Thermal Model**: Learns your room's heating gain, heat-loss rate, and reaction dead times from real observations — no manual tuning required
- **Auto-Tuned PI Gains**: Computes Kp and Ki automatically from the learned time constant of the room and dead time using IMC and heuristic rules
- **Model-Based Feed-Forward**: Estimates the steady-state power needed to hold the setpoint, ramped in progressively while the model is being learned
- **Anticipation (heating and cooling)**: Reads the temperature the room is about to reach, from its slope and the time between a command and its effect, to lower the command early and limit the overshoot of slow emitters
- **Safety-First Governance**: A regime-based matrix freezes or unlocks learning and gain adaptation depending on the current operating context
- **Choice of the learning start**: bootstrap (hysteresis cycles at full power until the model is learned) or direct start (PI regulation from the first minute with light measurement pulses, repeated until the first measurements are kept)
- **Pausing the learning**: by a disturbance entity (guests, fireplace, sun, or an `input_boolean` turned on by hand); the regulation goes on with the model already learned. A heating unavailable entity (boiler off, defrost) tells SmartPI when the emitter cannot produce: the learning counts no power then and the integral is held
- **Heating and cooling**: each mode keeps its own learned heating or cooling rate, dead time and emitter lag
- **Calibration**: a few measurement pulses near the setpoint measure the room again (the response first) and correct the heating rate when it is clearly off; on request (safe to call from an automation) or by itself on a quiet night while the response of the room (dead time and emitter lag) is not confirmed
- **Settling at the setpoint**: inside the deadband the integral keeps running at a reduced speed, and an option adds a share of the proportional term to damp slow swings around the setpoint
- **Valve Curve Linearization**: Translates SmartPI demand into a valve position adapted to the non-linear behavior of radiator TRVs, and compensates the opening threshold and opening range set in Versatile Thermostat (for example the `3%` threshold a Sonoff TRVZB needs)
- **Fine valve modulation**: On a valve, splits each cycle between the two valve openings around the demand, for finer heat and far fewer valve moves
- **Hot-water heating**: For hot-water radiators or a heated floor, regulates in power at a reference water temperature: with a water-temperature sensor whenever the supply water temperature varies (heating curve, or a boiler or tank whose water can drop), without a sensor for a heating curve only (Home Assistant 2026.11 or later)
- **Rich Diagnostics**: Publishes detailed learning status, model state, and regulation data — viewable via a dedicated Home Assistant Markdown card or the [Equinox](https://github.com/KipK/equinox) Regulation panel
- **VTherm dashboard**: When the optional [VTherm dashboard](https://github.com/bontiv/vtherm_dashboard) (0.3 or later) is installed, SmartPI adds to it a learning status widget, a heating summary of the last 24 hours, a regulation page with the room model and 24 hour charts, and its settings and actions, with no configuration (see [VTherm dashboard](documentation/en/vtherm_smartpi.md#vtherm-dashboard))
- **Assistant tools**: Read-only tools for Home Assistant's LLM API (Assist, MCP server) to read a thermostat's regulation and history, explain why its command moved and list what holds the learning back

## 🔗 Integration with Versatile Thermostat

This integration extends the popular [Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat) integration by adding the SmartPI algorithm as a plugin. Versatile Thermostat already provides comprehensive thermostat management in Home Assistant, and with SmartPI, you get:

- Professional-grade temperature control algorithms
- Seamless integration with existing VT configurations
- Per-device customization options
- Global defaults for easy setup

## 📊 Regulation monitoring with Equinox

SmartPI publishes a structured diagnostics summary that the [Equinox Lovelace card](https://github.com/KipK/equinox) can detect automatically. Once Equinox is installed and configured for your Versatile Thermostat entity, its **Regulation** panel gives direct access to SmartPI learning, model reliability, command breakdown, history graphs, and maintenance actions.

![Equinox SmartPI Regulation dashboard overview](https://github.com/KipK/equinox/raw/master/assets/screens/regul-overview.png)

![Equinox SmartPI Regulation learning section](https://github.com/KipK/equinox/raw/master/assets/screens/regul-learning.png)

## 📦 Installation

SmartPI requires **Versatile Thermostat 10.6.2 or later**. If the installed version is too old or cannot be verified, SmartPI does not load and displays a persistent Home Assistant notification. Update Versatile Thermostat, then restart Home Assistant.

### Via the Home Assistant Marketplace (HACS) (Recommended)

<!-- ha-marketplace:exclude-start -->
[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=KipK&repository=vtherm_smartpi&category=integration)

Home Assistant older than 2026.11: [open it in HACS](https://my.home-assistant.io/redirect/hacs_repository/?owner=KipK&repository=vtherm_smartpi&category=integration).
<!-- ha-marketplace:exclude-end -->

1. Ensure the Marketplace is available in your Home Assistant instance (before Home Assistant 2026.11, install [HACS](https://hacs.xyz/))
2. Click the button above or manually add this repository in the Marketplace (HACS before Home Assistant 2026.11)
3. Search for "Versatile Thermostat SmartPI" in the Marketplace (HACS before Home Assistant 2026.11)
4. Install the integration
5. Restart Home Assistant
6. Add `Vtherm_smartpi` integration from Settings / Devices & Services / Integrations
7. Configure the SmartPI algorithm in your Versatile Thermostat devices

### Manual Installation

1. Download the latest release from the [Releases](https://github.com/KipK/vtherm_smartpi/releases) page
2. Extract the `vtherm_smartpi.zip` file
3. Copy the `custom_components/vtherm_smartpi` folder to your Home Assistant `custom_components` directory
4. Restart Home Assistant
5. Configure as above

> **Slow or imprecise temperature sensor?** With a coarse-resolution sensor (0.2 °C) or one that reports rarely (a few times per hour), the initial learning takes longer and may require widening the bootstrap hysteresis thresholds. See [Bootstrap hysteresis by sensor](documentation/en/vtherm_smartpi.md#bootstrap-hysteresis-by-sensor).

## 📖 Documentation

Comprehensive documentation is available in English:

- 🇬🇧 [User Documentation (English)](documentation/en/vtherm_smartpi.md)
- 🇬🇧 [Best practices for good learning (English)](documentation/en/best_practices.md)
- 🇬🇧 [Technical Documentation (English)](documentation/en/technical_doc.md)

## 👥 Authors

- [@KipK](https://github.com/KipK)
- [@gael1980](https://github.com/gael1980)

## 🤝 Contributing

Contributions are welcome! Please see the documentation for development guidelines and testing procedures.

## 🙏 Thanks To

- [@gael1980](https://github.com/gael1980) for the scientific foundation and theory behind SmartPI
- [@caiusseverus](https://github.com/caiusseverus) for his helpful [heating simulator](https://github.com/caiusseverus/heating-simulator) and his support with testing SmartPI and sharing knowledge
- [@jmcollin](https://github.com/jmcollin78) for developing [Versatile Thermostat](https://github.com/jmcollin78/versatile_thermostat)
- [@bontiv](https://github.com/bontiv) for the [Versatile Thermostat website](https://www.versatile-thermostat.org/)
- All the people who tested SmartPI during development

## ☕ Support

If SmartPI is useful to you, you can support its development here:

<p>
  <a href="https://www.buymeacoffee.com/kipk" target="_blank" rel="noopener noreferrer">
    <img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" width="217" height="60" />
  </a>
</p>

## 📄 License

This project is licensed under the Apache 2 licensing terms. See [LICENSE](LICENSE) for details.
