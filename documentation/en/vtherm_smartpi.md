# SmartPI

- [SmartPI](#smartpi)
  - [What SmartPI does](#what-smartpi-does)
  - [Before you start](#before-you-start)
  - [Setup](#setup)
    - [Adding the SmartPI integration](#adding-the-smartpi-integration)
    - [Selecting SmartPI in Versatile Thermostat](#selecting-smartpi-in-versatile-thermostat)
      - [Per-thermostat configuration](#per-thermostat-configuration)
  - [VTherm dashboard](#vtherm-dashboard)
    - [The two widgets of a SmartPI thermostat](#the-two-widgets-of-a-smartpi-thermostat)
    - [SmartPI settings of a thermostat](#smartpi-settings-of-a-thermostat)
    - [Defaults in the general configuration](#defaults-in-the-general-configuration)
    - [Actions](#actions)
  - [Radiator valves and curve linearization](#radiator-valves-and-curve-linearization)
    - [Why a valve can be hard to regulate](#why-a-valve-can-be-hard-to-regulate)
    - [What linearization does](#what-linearization-does)
    - [When to enable it](#when-to-enable-it)
    - [Choosing the values](#choosing-the-values)
    - [Fine valve modulation](#fine-valve-modulation)
    - [Versatile Thermostat valve settings](#versatile-thermostat-valve-settings)
  - [Hot-water heating](#hot-water-heating)
    - [What it is for](#what-it-is-for)
    - [When to use it](#when-to-use-it)
    - [Setup](#setup-1)
    - [With a sensor](#with-a-sensor)
    - [Without a sensor](#without-a-sensor)
    - [Where to put the sensor](#where-to-put-the-sensor)
    - [Changing the option](#changing-the-option)
    - [Known costs](#known-costs)
    - [Diagnostics](#diagnostics)
  - [Dead time and emitter lag](#dead-time-and-emitter-lag)
  - [Operating phases](#operating-phases)
    - [Learning phase](#learning-phase)
      - [How bootstrap heats](#how-bootstrap-heats)
      - [Step 1 — Measuring dead times](#step-1--measuring-dead-times)
      - [Step 2 — Learning heat loss (`b`)](#step-2--learning-heat-loss-b)
      - [Step 3 — Learning heating gain (`a`)](#step-3--learning-heating-gain-a)
      - [Leaving bootstrap](#leaving-bootstrap)
      - [Direct start](#direct-start)
    - [Stable phase](#stable-phase)
    - [Calibration](#calibration)
    - [Room model](#room-model)
  - [Recommended settings](#recommended-settings)
  - [Configuration](#configuration)
  - [Diagnostics and Markdown card](#diagnostics-and-markdown-card)
  - [Regulation panel with Equinox](#regulation-panel-with-equinox)
  - [Assistant tools (LLM)](#assistant-tools-llm)
    - [Enabling](#enabling)
    - [Tools](#tools)
    - [History](#history)
    - [Explaining the command](#explaining-the-command)
    - [Diagnosis](#diagnosis)
  - [Services](#services)
    - [`set_smartpi_learning`](#set_smartpi_learning)
    - [`reset_smartpi_learning`](#reset_smartpi_learning)
    - [`force_smartpi_calibration`](#force_smartpi_calibration)
    - [`reset_smartpi_integral`](#reset_smartpi_integral)
  - [Glossary](#glossary)

## What SmartPI does

SmartPI is an alternative to the classic TPI algorithm for Versatile Thermostat.

Its goal is simple: instead of using fixed behavior, it learns how your room really heats up and cools down, then adjusts regulation automatically. Each SmartPI VTherm remains mono-mode: HEAT or COOL, never both at once. When a thermostat switches between HEAT and COOL (for example a heat pump that heats in winter and cools in summer through the same emitter), SmartPI keeps what it learned for each mode: the heating or cooling rate `a`, the dead times and the emitter lag come back when their mode returns, and the heat-loss coefficient `b` is shared by both modes.

In practice, SmartPI learns:

- how strongly the active equipment heats or cools the room,
- how quickly outdoors passively heats or cools the room,
- how long the room takes to react after the equipment starts.

From that, SmartPI builds a heating or cooling command that is usually more
precise than a fixed TPI:

- it corrects the current temperature error,
- it estimates the power needed to hold the target,
- it applies protections near the setpoint to reduce overshoot and limit unnecessary oscillations.

You do not need to understand PI control theory to use SmartPI effectively. The important idea is simply that SmartPI needs a first learning period before it can regulate in its normal mode.

## Before you start

A short guide to good practices for learning well, from the bootstrap to everyday regulation: [Best practices](best_practices.md).

For SmartPI to learn correctly, make sure the thermostat has:

- a reliable indoor temperature,
- an outdoor temperature source,
- enough time to observe normal heating and cooling behavior.

For the first learning phase, try to avoid:

- opening windows for long periods,
- major schedule changes,
- unusual heat gains such as strong sun, fireplace use, or many guests,
- changing many SmartPI settings while learning is still in progress.

Two practical recommendations help a lot:

- let SmartPI run without interruption during the first day or two,
- in HEAT, use a setpoint sufficiently above outdoor temperature; in COOL, an outdoor temperature sufficiently above the setpoint helps make active and passive responses observable.

In practice, learning may take from a few hours to 48 hours on slow or highly inertial systems.

## Setup

Install the integration via HACS (or manually) as described in the [README](../../README.md), then restart Home Assistant.

Two steps are required after the restart: adding the SmartPI integration in Home Assistant, then enabling it in Versatile Thermostat.

### Adding the SmartPI integration

Go to **Settings → Integrations → Add integration**, then search for *SmartPI*.

On first install, SmartPI automatically creates a default configuration entry with sensible defaults. You can edit these global defaults later from **Settings → Integrations → SmartPI → Configure**.

### Selecting SmartPI in Versatile Thermostat

Once the SmartPI integration is added, open the configuration of the Versatile Thermostat device you want to control with SmartPI. In the **Underlyings** step, locate the algorithm selector and choose **SmartPI**.

![VT underlyings — SmartPI algorithm selection](../../assets/screens/config_algo.png)

Repeat this step for each thermostat you want to run with SmartPI.

#### Per-thermostat configuration

To add SmartPI to an additional thermostat, open the SmartPI integration configuration and add a new thermostat entry. Select the target thermostat from the list, then adjust the parameters as needed.

![SmartPI — per-thermostat configuration](../../assets/screens/config_smartpi.png)

The parameters available are the same as for global defaults, plus the hot-water heating option (see [Hot-water heating](#hot-water-heating)) and two optional entities of that thermostat, one that pauses the learning and one that tells SmartPI when the emitter cannot produce (see [Pausing the learning](#pausing-the-learning)). Any parameter set here overrides the corresponding global default for the selected thermostat only.

A disabled SmartPI entry is ignored. A thermostat whose dedicated entry is disabled uses the enabled defaults entry, or the built-in defaults when there is none, and the thermostats depending on an entry are reloaded when it is disabled or removed. If the defaults entry has been deleted, it is recreated when you add the SmartPI integration again.

## VTherm dashboard

The VTherm dashboard (integration `vtherm_dashboard`, version 0.4 or later) is an optional companion. When it is installed, SmartPI adds its screens to it automatically, with no setting. If the dashboard is installed after SmartPI, restart Home Assistant. Without it, nothing changes.

### The two widgets of a SmartPI thermostat

The view of a SmartPI thermostat shows two widgets, right after the alerts.

**SmartPI widget.** It says where the learning stands and what SmartPI is doing.

- **The three steps.** *Discovery*: SmartPI observes how the room responds. *Learning*: SmartPI regulates and refines its model of the room with each valid measurement. *Mastered*: the model is reliable, SmartPI monitors it and adjusts it if the room changes. *Mastered, to confirm*: the model is complete, SmartPI still waits for a few consistent measurements to confirm it.
- **Progress.** A bar follows the current step. During the measurement pulses of the discovery, the widget shows the number of pulses done instead.
- **Right now.** What the heating is doing: thermostat off, on/off heating (discovery), measurement pulse, calibration in progress, full power to reach the setpoint, heating cut because the room is above the setpoint, at the setpoint (holding), or moving toward the setpoint.
- **Calibration.** While a calibration is in progress, a line says whether SmartPI started it or it was requested, and its step: waiting between two pulses, resting before a pulse, full power pulse, heating stopped. While it waits for its next pulse, the line adds why, for example *heating cut expected* (`waiting_reason` in the [diagnostics](diagnostics.md#live-diagnostics)).
- **What SmartPI is waiting for.** This block appears only when the learning is waiting for something. It gives the cause in plain words and what to do, for example: *No outdoor temperature* (check the outdoor sensor of the thermostat), *Colder weather* (the indoor-outdoor difference is too small: measurements resume in colder weather), *A night or a cloudy period* (sunshine distorts the measurements), *Setpoint changes* (the room stays at the setpoint: SmartPI learns mostly when the setpoint goes up or down on a schedule), *Disturbance reported* or *Heating unavailable* (the configured entity is on, see [Pausing the learning](#pausing-the-learning)). The codes are described in the [diagnostics summary](diagnostics.md#summary).
- **Resume the learning.** When the learning was paused by the service, the block shows *Learning paused* and a **Resume learning** button. The widget has no pause button.

While the diagnostics are unavailable, the widget says so instead of showing empty values.

**Heating widget.** It shows the applied heating power, the deviation from the setpoint (room temperature minus setpoint) and a summary of the last 24 hours in two figures:

- **Typical deviation**: the usual gap between the room and the setpoint (time-weighted median of the absolute deviation);
- **Largest overshoot**: the highest excess over the setpoint; in cooling, the largest drop below the setpoint. *none* when there was no overshoot.

Both figures are computed outside setpoint changes: a period starts at a setpoint change and lasts until the room reaches the new setpoint, so a scheduled rise does not distort the summary. Time with the thermostat off, in discovery or in calibration is also excluded. With less than one hour of kept time, the widget shows *Not enough settled time yet*; during the discovery, *Summary available after the discovery*.

### Regulation page

The menu of a SmartPI thermostat contains a **Regulation** entry, right under **Overview**. The page, titled **SmartPI regulation**, opens with the two widgets of the overview, **SmartPI** and **Heating** (see above), side by side, then shows three read-only cards:

- **Room model**: A (how fast the heating warms the room at full power, in °C/h), B (how fast the room loses heat, per hour), the time constant of the room in hours (*not reliable yet* until SmartPI holds it reliable), the dead time and the response time constant of the [response model](#glossary). Under **Learning**: whether the learning is active or suspended (and by what), the step, and the measurements of A and B against their target: the bootstrap samples during the bootstrap, the accepted updates afterwards.
- **A and B over 24 hours**: one chart of A and B, each on its own scale, with bands for the learning stage and the cause of a suspension.
- **Regulation over 24 hours**: a chart of the gains Kp and Ki, then a chart of the integral (°C·min).

The charts cover the last 24 hours, without date picker or tools. They read the recorded `history` attribute of the diagnostics sensor (see [diagnostics](diagnostics.md)): a thermostat whose recorder keeps less history shows less.

### SmartPI settings of a thermostat

The menu of a SmartPI thermostat contains a **SmartPI settings** section, at the end of the menu under a **SmartPI** heading: these settings belong to the SmartPI integration, which saves and applies them, not to the configuration of Versatile Thermostat. It carries the settings of the configuration, in blocks: *Essentials* (deadband, learning start) and *Advanced settings* (collapsed); with its own settings, *Suspend the learning when…* (disturbance and heating unavailable entities), *Valve* (for a valve thermostat) and *Hot-water heating* are added. The help text of each field is the one of the integration configuration.

- **Defaults or own settings.** A banner says whether the thermostat uses the SmartPI defaults (read-only fields) or its own settings. **Customize this thermostat** creates its own settings, copied from the values in force: the regulation does not change. **Use the defaults** deletes these own settings after a confirmation; the defaults may differ. Both buttons act immediately.
- **Saving.** Changes stay a draft until **Save** (or **Discard** to drop them). They are validated as in the integration configuration, then the thermostat or thermostats concerned are reloaded (a few seconds), which the card announces before saving. A refused value is shown under its field.
- **Administrator.** Only a Home Assistant administrator can read and change these settings; other users see a message instead.

### Defaults in the general configuration

The general configuration of the dashboard contains a **SmartPI defaults** section, at the end of the menu under a **SmartPI** heading. It edits the defaults entry (see [Setup](#setup)) with the same saving rules, and shows how many thermostats use it. The settings specific to a thermostat (valve, hot water, suspension entities) are not part of it.

### Actions

Under the fields of a thermostat section, three actions use the SmartPI services:

- **Resume the learning**, shown only while the learning is paused;
- **Start a calibration** (see [Calibration](#calibration)), after a confirmation: SmartPI runs measurement pulses and the room temperature may move a little;
- **Reset the learning…**, after a confirmation: everything SmartPI learned about the room is erased and the learning starts again from the beginning. This cannot be undone.

## Radiator valves and curve linearization

This section only applies to thermostats that directly drive a valve, for example a radiator TRV.

### Why a valve can be hard to regulate

A radiator valve does not always behave like an electric heater.

With an electric heater, asking for `40%` usually gives about twice as much heat as asking for `20%`. With many radiator valves, the response is less regular: the first few percent may do almost nothing, then a small extra opening can let a lot of hot water through.

On some installations, a valve can already pass most of the flow when it is only around `20%` open. Opening it further then changes the flow much less.

In practice, it may feel like this:

| Command sent to the valve | Possible radiator effect                              |
| ------------------------- | ----------------------------------------------------- |
| `0%` to a few percent     | no visible heat                                       |
| small opening             | the radiator just starts heating                      |
| around `15%` to `25%`     | most of the flow is already present                   |
| above that                | smaller change, sometimes mostly more hydraulic noise |

The exact values depend on the valve, the valve body, radiator balancing and the hydraulic installation. Do not try to find a perfect value on the first attempt.

### What linearization does

Valve curve linearization translates the SmartPI demand into a valve position. It works from two openings that you can find on the radiator:

- the **last cold opening**: the largest opening at which the radiator stays cold;
- the **hot radiator opening**: the opening from which the radiator is hot over its whole surface. Opening the valve further then adds only little heat.

SmartPI still works with a simple heating demand:

- `0%` means no heating,
- `50%` means medium demand,
- `100%` means maximum demand.

Linearization then transforms that demand into a valve opening, based on these two openings:

| SmartPI demand    | Opening sent to the valve                                              |
| ----------------- | ---------------------------------------------------------------------- |
| `0%`              | `0%` (valve closed)                                                    |
| from `0%` to `90%` | in a straight line, from the last cold opening to the hot radiator opening |
| from `90%` to `100%` | from the hot radiator opening to the maximum valve opening           |

Almost the whole demand range is thus used in the small area where the valve really changes the heat output of the radiator, instead of sending the raw demand directly to the valve.

This correction does not replace SmartPI learning. It only helps SmartPI speak more naturally to a non-linear valve.

### When to enable it

Enable this option if:

- your VTherm thermostat is a valve thermostat,
- SmartPI directly drives a valve opening,
- the radiator seems to go quickly from cold to very hot with only a few percent of opening,
- small command changes cause reactions that are too strong or too irregular.

The option is offered only for thermostats that expose a valve command.

### Choosing the values

| Parameter                | What it means                                                                                 | Starting value |
| ------------------------ | --------------------------------------------------------------------------------------------- | -------------- |
| **Last cold opening**    | Largest opening at which the radiator stays cold.                                             | `7%`           |
| **Hot radiator opening** | Opening from which the radiator is hot over its whole surface.                                | `15%`          |
| **Maximum valve opening** | Optional limit on the opening, for example if the radiator is noisy at full opening.         | `100%`         |

The default values are a reasonable starting point: measuring them is optional. Measuring refines the setting for a radiator whose valve starts heating noticeably earlier or later. A reading error of `1` or `2%` has no notable effect.

To measure the two openings:

1. While measuring, set the valve opening yourself, without the thermostat changing it (for example with the valve head's opening entity in Home Assistant).
2. Start from a cold radiator, with hot water available at the supply of the circuit.
3. Start from a closed valve and open it in steps of `1%`, waiting a few minutes between two steps.
4. After each step, touch the supply pipe on the radiator side, just after the valve. The **last cold opening** is the last opening at which this pipe stays cold, that is, the one just before the first step where it turns lukewarm.
5. Keep opening the valve in steps of `1%`, letting the radiator heat fully before each new step. The **hot radiator opening** is the first opening at which the radiator is hot over its whole surface, down to the bottom.

Repeat the measurement after adjusting the radiator's lockshield valve, or after recalibrating or replacing the valve head: both openings change with them.

The values must respect last cold opening < hot radiator opening < maximum valve opening. Otherwise, the form shows the field to correct.

After a change, let SmartPI run for several cycles before judging the result. One heating cycle is not always enough to conclude.

### Fine valve modulation

Versatile Thermostat sends the valve a whole percent of opening, so the opening moves in steps of at least `1%`. On a steep thermostatic valve, where most of the heat comes from the first few percent of opening, one step is a large change of heat. A regulation that settles between two steps then hunts between them: the valve moves back and forth many times an hour and the room temperature swings slowly.

With **Fine valve modulation**, SmartPI splits each cycle between the two valve openings that surround its demand. The share of the cycle spent at the higher opening is the position of the demand between the two openings, so the average heat over the cycle follows the demand. The order of the two parts changes from one cycle to the next: with a steady demand the valve moves about once per cycle, by one step. Time that could not be spent at the higher opening (a switch can only happen at a calculation) is carried over to the next cycles. The split is recomputed inside the cycle when the demand moves by more than one valve step or when the setpoint changes.

The option takes into account the opening settings of Versatile Thermostat (threshold, minimum and maximum opening, maximum closing degree) to know which commands give distinct physical openings; with several valves, it uses the coarsest one. It works with the valve linearization enabled or not.

It acts only in the stable phase, for a valve command. It does not act during the learning pulses of the bootstrap and the calibration, when the thermostat is off, while the heating is cut above the setpoint, during a safety override of Versatile Thermostat, or for an on/off command. The regulation itself is unchanged: only the opening sent to the valve differs, and the learning reads the opening that Versatile Thermostat actually applied.

The option is offered only for thermostats that drive a valve, in the SmartPI settings of the thermostat, next to the valve linearization. It is disabled by default. On a valve with fine steps it changes little. Enable it on a steep thermostatic valve whose regulation hunts between two openings; without it the valve keeps one opening per calculation. With the linearization enabled, the curve matters: when the radiator still gets hotter well above the configured hot radiator opening, the room can swing with repeated heating cuts above the setpoint; correct the curve, or disable the option.

While it chooses the opening, `live.power.fine_valve_modulation_active` is `true` in the [diagnostics](diagnostics.md).

### Versatile Thermostat valve settings

In valve mode, Versatile Thermostat can filter, delay or remap the opening requested by SmartPI before it reaches the valve. SmartPI uses the retained opening reported by Versatile Thermostat for learning. This is a command value, not a measurement of the physical valve position. Filtering still limits command resolution. With the valve linearization enabled, SmartPI compensates the opening remap so that its valve curve stays in physical valve openings.

| Versatile Thermostat setting                                                                                              | Effect on SmartPI commands                                                                                                          | Recommended value                           |
| ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| **Regulation threshold** (`auto_regulation_dtemp`)                                                                          | Filters small changes in the requested opening and forces to `0%` any opening below the threshold.                                   | `0` if the device allows it; at least `3%` for the Sonoff TRVZB, as recommended by VT |
| **Regulation minimum period** (`auto_regulation_periode_min`)                                                               | Holds back a change of the valve command until the period has elapsed since the previous change, except when a cycle restarts.        | `0` if the device allows it; otherwise keep its required period |
| **Opening threshold degree**, **Min opening degrees**, **Max opening degrees**, **Max closing degree**                     | Remap the opening sent to the valve. With the valve linearization, SmartPI compensates the threshold and the min and max openings; it cannot compensate a max closing below `100`, nor different settings between the valves of one thermostat. | The values the device needs; with linearization, max closing `100` and the same settings on every valve |

For the Sonoff TRVZB, the [Versatile Thermostat documentation](https://github.com/jmcollin78/versatile_thermostat/blob/10.6.2/documentation/en/over-climate.md#self-regulation) recommends a regulation threshold of at least `3%` to avoid a possible loss of valve calibration. Keep this threshold, and the SmartPI valve linearization, even if SmartPI reports the `dpercent_filter` code. A non-zero threshold does not, by itself, demonstrate that learning has failed.

With direct valve control in `over_climate` mode, VT also raises the opening threshold to at least the regulation threshold. With the valve linearization, SmartPI compensates this threshold: the openings of the valve curve remain the openings measured on the valve.

Versatile Thermostat applies the minimum and maximum openings in the unit of the valve entity: on a valve whose range is `0` to `255`, a maximum opening of `255` is the full range and `128` is about half of it. The opening threshold stays a percentage of the command. SmartPI converts the minimum and maximum openings to a percentage of the range the valve reports; the openings of the SmartPI valve curve are always percentages of that range.

The integer rounding of the valve position (`1%` steps) always applies. A regulation threshold below `1` therefore has no additional effect.

SmartPI reads these settings once the valve mode of the thermostat and the range of its valves are known and publishes them under `live.valve` in the [diagnostics](diagnostics.md): the regulation threshold and the regulation minimum period, with the codes `dpercent_filter` (threshold of `1` or more) and `period_filter` (minimum period above `0`). These two codes are informative: they can remain when the device requires these settings and do not, by themselves, establish a learning failure. `opening_remap_compensated` is `true` when SmartPI compensates an active opening remap. When the valve linearization is enabled and the remap cannot be compensated (code `opening_remap`), SmartPI also raises a warning in Home Assistant **Settings > Repairs**. The warning disappears once the remap can be compensated or is gone; a warning you ignore stays ignored.

The regulation threshold and regulation minimum period are configured in the **Underlyings** menu of the Versatile Thermostat settings. Set them to `0` only if the device allows it. If the radiator only starts heating above a given opening, set the last opening where it stays cold as **Last cold opening** in the SmartPI valve curve rather than as a VT minimum opening. Disable the SmartPI valve linearization only if SmartPI cannot compensate the VT opening remap.

## Hot-water heating

### What it is for

On a hot-water emitter (radiators or a heated floor) fed by a boiler, a heat pump or a storage tank, the power delivered at a given command follows the temperature of the supply water. That temperature usually follows the outdoor temperature (the heating curve), so the same command gives a different power in a mild week and in a cold snap. The water of a circuit kept at a fixed temperature drops at times too: a boiler that does not fire, a tank discharged or load-shed, a supply shared with the hot-water production. With a room at 20 °C, a radiator supplied at 55 °C delivers about 58 % of what it delivers at 75 °C, and at 45 °C about 39 %; a heated floor supplied at 35 °C delivers about 55 % of what it delivers at 45 °C, and at 30 °C about 34 %.

With the option, SmartPI reads the supply water temperature and regulates in power at a reference water temperature: it divides its command by the share of the reference power that the emitter delivers at the measured water temperature (the heat output factor), and learns the room in that reference power. The learned heating rate `a` then stays the same from one season to the next.

### When to use it

Check the option for a hot-water radiator or floor:

- with a water-temperature sensor, whenever the supply water temperature varies, through a heating curve or not (a boiler or a tank kept at a fixed temperature whose water can drop);
- without a sensor, only when the water temperature follows the outdoor temperature (heating curve), because the option then switches the outdoor feed-forward off.

Leave it off for an electric heater, and for a water circuit kept at a fixed temperature without a sensor. It is set per thermostat and has no effect in cooling. It needs Home Assistant 2026.11 or later.

### Setup

The option **Hot-water heating** is in the SmartPI settings of a thermostat, when the entry is created and in its options. When it is checked, a second screen, **Boiler / supply water**, asks for:

- **Emitter type**: **Radiators** or **Heated floor**. It sets the supply water temperature at which the emitter delivers its reference power: 75 °C for radiators, 45 °C for a heated floor. The reference is a unit of power, not a temperature the water has to reach: a boiler limited to 60 °C or a heat pump works the same way, and the heat output factor then stays below 1 even in the coldest weather.
- **Use a water-temperature sensor**: check it when a sensor measures the supply water temperature of the emitter.
- **Water-temperature sensor**: the sensor entity, shown when the previous box is checked.

### With a sensor

SmartPI reads the sensor at every calculation. Only a numeric state counts: `unavailable`, `unknown` and a non-numeric state count as no value.

- The water temperature is sampled only while the emitter has been commanded on without a break for 5 minutes (half of the on time for shorter on times): a cold supply at the start of a cycle says nothing about the emitter. The samples are filtered with a time constant of 5 minutes.
- The heat output factor comes from the filtered water temperature, the room temperature and the emitter type. It is at most 1 and never goes under 0.05. A switch keeps one value over a whole cycle; a valve takes a new value when it moves by more than 2 %.
- The first factor waits for three heating samples taken at least an hour apart: a single sample can read standing water that cools down while the boiler is stopped. Until then the command is not divided and only the learning of `a` waits (`skip: waiting for water sample`); `b`, the dead time and the measurement pulses go on. The median of the last three heating samples is the heating factor at which the learned state is converted (see [Changing the option](#changing-the-option)).
- The power the PI can ask for is limited to the heat output factor: the emitter cannot deliver more than that share of the reference power.
- The learned heating rate `a` and the holding power are expressed in power at the reference water temperature. The loss coefficient `b` does not depend on the factor.

**Water too cold.** When the mean water of the emitter is less than 4 K above the room, the emitter delivers little and noisily. The learning of `a` is skipped (`skip: water too cold`) until the excess exceeds 5 K again; `b` keeps learning. The learning of `a` is also skipped while the factor is at one of its limits, 0.05 or a water temperature above the reference one (`skip: water output limited`). The regulation itself goes on.

**Sensor missing.** While the sensor gives no value, SmartPI keeps the last heat output factor (it is saved, so a restart resumes it) and pauses every learning with the reason `water temperature missing`; the integral stays free. Before the first factor, `learning.block_reason` is `water temperature missing` while the sensor gives no value and `waiting for water sample` while it gives one; with `waiting for water sample` only the learning of `a` waits. The heating samples already taken are saved, so a reload or a restart keeps them. SmartPI does not judge the health of the sensor: that is the job of Versatile Thermostat.

**Heating unavailable entity.** With the [heating unavailable entity](#pausing-the-learning) set, the water temperature is not sampled while it is on, and the heat output factor in force is held: the command keeps its factor. When the heat comes back, the sensor is sampled at once (the 5-minute wait above counts only from the opening of the valve or the start of the cycle); the first sample after the return restarts the filter, and the samples of the 5 minutes that follow are taken unfiltered, so that the factor follows the supply as it warms up. The learning counts the power the emitter delivers now: the command times the factor of the present (unfiltered) water reading over the factor in force. The heating samples behind the first factor are not taken while the entity is on nor during those 5 minutes after the return, and the first factor is not taken from them.

### Without a sensor

The command is not divided and the outdoor feed-forward is off (reason `no water sensor`), because the heating curve already follows the outdoor temperature; the integral carries the holding power. The learning goes on as for any other emitter. Without a sensor the option suits a heating curve only: leave it off when the water is kept at a fixed temperature.

### Where to put the sensor

- On the supply common to the emitters of the circuit, before the room's own valve or thermostatic head, not after it: after the valve, the measured water would follow the room's own duty, and the factor with it.
- With a mixing valve, after the mixing valve: the sensor reads the water that reaches the emitters. A tank that feeds the emitters directly is read at its heating outlet.
- With a heating curve, where the boiler allows it, disable its own room influence and its night setback, so that the water temperature follows the heating curve alone.
- A sensor that sees no flow during hot-water priority (inside the boiler, or on a pipe that the priority valve cuts off) can stay hot while the heating receives nothing. SmartPI cannot see that: only the **Heating unavailable entity** catches this case (see [Pausing the learning](#pausing-the-learning)).

### Changing the option

The option, the emitter type and the sensor can be changed on a thermostat that has already learned. The learned state is converted once, not reset: the heating rate with its measurements is converted at the heating factor (the median of three heating samples taken at least an hour apart, never a single reading of the water), and the state of the PI and the previous commands at the factor in force, so that the command does not jump. Switching the sensor or the option off converts back in the same way, at the saved heating factor. The room model starts again, and what holds the power of the command for a short time (windows, command history) is forgotten. Going from "with a sensor" to "without a sensor" moves the holding power into the integral; the other way round takes it out of it.

### Known costs

- On a slow floor, the regulation rises later and may stay warmer at the start of a setback.
- Without a sensor, the outdoor anticipation is off, so rises are slower.

### Diagnostics

The block `live.water` publishes the mode, the emitter type, the filtered water temperature, the heat output factor in force and whether the water is too cold. See [Hot-water heating](diagnostics.md#hot-water-heating) in the diagnostics guide.

## Dead time and emitter lag

SmartPI describes the time between a command and its effect with two quantities only, and every part of this documentation, of the diagnostics and of the cards uses these two names.

- **Dead time**: the start of the response, how long after the heat is turned on the room starts to react (the time from a change of the command to the first visible move of the room temperature). SmartPI measures it after a start of the heating (`model.deadtime_heat_s`; after a start of the cooling in COOL, `model.deadtime_cool_s`). The bootstrap measures it (see [Step 1](#step-1--measuring-dead-times)) and SmartPI keeps measuring it at each start. The gain rule reads the dead time after a start (it expects an apparent dead time). Until the response model below is published, the integral holds after a start or a resume and the fallback horizon of the anticipation read it too.
- **Emitter lag** (`T_ar`, the average residence time of Astrom and Hagglund): the mean arrival time of the heat, counted from the change of the command: the dead time plus the rest of the way the heat takes to reach the room. It is always at least the dead time, typically about twice. The response model below measures it: the anticipation horizon and the room model read it.

SmartPI also fits a response model on whole measurement events (pulses, bootstrap phases, calibration pulses, and comfort returns of the regulation at night): a dead time (`model.dead_time_s`) followed by the rest of the emitter lag (`model.response_time_constant_s`: the part of the emitter lag after the dead time, from the emitter, the air and the nearby mass together), with its source and confidence and the effective dead time (the dead time plus half of the rest of the emitter lag, `analysis.control.effective_dead_time_s`). The learning of `a` and `b` reads it: no learning window of the learning phase before it, the heat actually delivered when `a` is learned, and the wait before a learning window starts after a start or a stop of the heating. The horizon of the anticipation is its emitter lag, the near band in heating reads its effective dead time above the setpoint and its emitter lag below it, the calibration pulses are sized from both, and the measurement pulses of the direct start go on while it is not published. When the model cannot tell the dead time apart (`dead time assumed`), these consumers take the cautious end: the whole emitter lag for the horizon and three quarters of it as effective dead time. The integral holds after a start of the heating, a window or power-shedding resume, or the end of a heating unavailable period last its effective dead time; the gains keep the dead time after a start (`analysis.control.gain_delay_s`; see the [diagnostics](diagnostics.md#response-model)).

## Operating phases

### Learning phase

SmartPI starts in a learning phase that lasts until it has published a first thermal model. The **Start of the learning** option chooses how this phase runs:

- **Bootstrap** (default): hysteresis cycles at full power, then the regulation once the model is learned (a few hours to two days). It is described below.
- **Direct start**: PI regulation from the first minute with light measurement pulses near the setpoint: three at first, more until values are kept and the response model is published (see [Direct start](#direct-start)).

The choice applies when the learning starts from a blank state: a new thermostat, or a thermostat whose learning was reset with `reset_smartpi_learning`. A thermostat that has already learned keeps its model and the start its learning began with; changing the option takes effect at its next learning reset.

With the bootstrap start, SmartPI uses a simple heating strategy to observe how the room behaves, then extracts the physical parameters it needs to regulate properly.

#### How bootstrap heats

During bootstrap, SmartPI does not try to hold the temperature precisely. Instead, it alternates between full heating and full cooling in order to observe clear thermal responses:

- heating starts when the temperature drops below `setpoint - 0.3°C`,
- heating stops when the temperature rises above `setpoint + 0.5°C`.

This produces visible temperature swings which are expected and intentional at this stage.

#### Step 1 — Measuring dead times

The first thing SmartPI needs to learn is **how long the room takes to react** after heating starts: the *dead time* (see [Dead time and emitter lag](#dead-time-and-emitter-lag)), the time between the moment SmartPI sends a heating command and the moment the indoor temperature starts rising. The first heating phase also gives the response model, which tells how long the emitter keeps acting after a stop.

The dead time depends on the emitter type, room size, and sensor placement.

SmartPI keeps measuring the heating dead time at each heating start that follows a long enough stop, and publishes the median of the last measurements. A room that is already warming before the heater starts, for example when people get up, would make the heating seem to act sooner than it does. SmartPI therefore compares the temperature with the course it followed before the start, read once the emitter has stopped acting after the last stop (one emitter lag of the response model after it). When that course is too steep or too irregular to tell the heating apart, the measurement is dropped and the previous dead time is kept. A room that was warming before the start, or a start that follows too short a stop to judge its course, never shortens the dead time: only a measurement at least as long as the current value is kept.

#### Step 2 — Learning heat loss (`b`)

Once the first heating phase has given a response model (see [Dead time and emitter lag](#dead-time-and-emitter-lag)), SmartPI starts collecting **cooling observations**: it measures how fast the room loses heat when the heater is off.

From these observations, it calculates `b`, the heat-loss coefficient. This parameter represents how quickly the room cools down depending on the difference between indoor and outdoor temperature.

SmartPI needs at least 5 valid cooling observations before `b` is considered usable.

In a long cooling the walls and the neighbouring rooms give heat back to the air, so the late observations show a loss that is too low. SmartPI keeps the mean of the first two observations of a cooling as a reference: an observation more than 25 % below it, and the following ones of the same cooling, are not used (`skip: b low late in passive period`). A restart that is not resumed ends the cooling in progress for `b` (`skip: b passive period not observed`): `b` is learned again from the next heater stop.

#### Step 3 — Learning heating gain (`a`)

SmartPI also collects **heating observations**: it measures how quickly the room warms up for a given heating command. Those made before `b` has its 5 observations are kept and recomputed once `b` is known.

From these observations, it calculates `a`, the heating gain. This parameter represents how effectively your heating system raises the indoor temperature.

After a heating start, the room warms up progressively: the emitter, the air and
the sensor take some time before the temperature rises at its full rate. SmartPI
ignores the start of each phase for one emitter lag (that of the response model), then accounts for the heat actually delivered. After a stop the emitter keeps heating: a cooling observation
starts one emitter lag after the stop and accounts for the heat the emitter still gives,
once `a` is known (the cooling observations made before are recomputed then). `a` is only
published once the response model is known (or after 4 heating phases without it,
for example with a sensor that reports too rarely). A heating phase is a period of
continuous heating; short interruptions of less than 10 minutes do not start a new one.

SmartPI needs 5 valid heating observations for `a`, or 4 when they agree closely.

Bootstrap therefore takes longer in slow rooms or with slow sensors: SmartPI
favours an accurate `a` over a fast exit.

#### Leaving bootstrap

SmartPI leaves bootstrap and switches to its normal regulation mode once both `a` and `b` have enough observations to publish a first thermal model.

While it heats and stops during bootstrap, SmartPI also reads each full heating phase and the temperature peak that follows it as a whole. When two such readings agree, their heating rate and loss rate serve as starting values of the model until the continuous learning has its own. They are replaced by the learned values as soon as these are available.

The observation buffers then continue filling up to 31 samples during normal regulation, so the model keeps consolidating after bootstrap. Full model confidence remains stricter than bootstrap exit — until enough observations are available for full confidence, SmartPI regulates with the published model while keeping some internal corrections frozen.

What to expect during bootstrap:

- temperature swings are normal and expected,
- regulation is intentionally simple at this stage,
- diagnostics are especially useful to follow progress,
- `model.confidence` reports `ab_bootstrap` until the first thermal model is available (`ab_learning` with the direct start),
- speed depends on the quality of real observations, not only on elapsed time.

#### Direct start

With the direct start there are no hysteresis cycles: SmartPI regulates with its PI from the first minute, on safe default gains, and the room stays close to the setpoint. To get the measurements the bootstrap would give, it makes light measurement pulses per mode (heating or cooling): three at first, more until values are kept and the response model is published (see below). A pulse starts when the room is at the setpoint or at most 0.3 °C under it (mirrored in cooling), and has three steps:

1. a rest without heating, for 45 minutes at most or until the room is 0.5 °C under the setpoint,
2. heating at full power until the room has clearly responded and is back at the setpoint (at most 0.1 °C under it); once the step has lasted 30 minutes it ends as soon as the room has clearly responded; it lasts 2 hours at most and ends when the room is 0.3 °C over the setpoint,
3. a stop until the measurement event of the pulse is closed, that is until the temperature peak that follows is confirmed (about 30 minutes after it), for 4 hours at most; the regulation takes back control during this stop once the room is 0.5 °C under the setpoint and lower than at the start of the stop, and in any case at 0.8 °C under it.

Two of the first three pulses are at least 6 hours apart. Pulses go on, within these limits, while the response model of the mode is not published or no two pulses agree yet.

No pulse of the learning stage, automatic or asked through the service, starts in the first 10 minutes after a restart of Home Assistant or a reload of the integration: the first temperatures after a restart can be out of date, and a pulse must not start on them. A pulse that ends before its heating step does not count: neither in the three pulses of the mode nor for the gap, so the next one may start at once. That is a pulse cut short during its rest by a restart, a stop of the thermostat, a change of setpoint or of mode, and a pulse whose rest ends with the room already 0.3 °C or more over the setpoint (under it in cooling): it ends without heating. `pulses_done` counts only the pulses that heated.

When three pulses of a mode are done, further pulses may start while the learning stage lasts, until values are kept in the mode and its response model is published: one per 20 hours at most, counted from the end of the previous pulse (a heating cut expected at that hour does not hold them back, unlike a calibration pulse), and, when the home position is known, only in the quiet window (see [When a pulse starts](#when-a-pulse-starts); the two days of observation are not required). They stop as soon as values are kept and the response model is published, or when the learning stage ends. A learning stage that has kept no values after 3 days in a mode (the readings never agreed, or too few could be read) stops its pulses and lets the ordinary learning windows open without a response model, so that they end the stage with what they measure (`learning.start.stage_limit`, any start of the learning). A learning stage that has kept values but still has no response model after 3 days (no fit of its heating events close enough to the room temperature, as with a slow underfloor heating in a massive room) starts the response model on the emitter lag kept by the readings, and the learning windows open on it. Calling the [`force_smartpi_calibration`](#force_smartpi_calibration) service during the learning stage asks for one pulse at once (see the service): it starts without the 6 hours gap, when the room is between 0.2 °C over the setpoint and 0.3 °C under it (mirrored in cooling), counts with the others and its reading joins theirs. A learning stage that ends with a response model that is not confirmed is followed by an automatic calibration (see [Automatic calibration](#automatic-calibration)).

During the learning stage, the measures of the heating rate `a` and of the loss rate `b` start once the first pulse has given a response model, with the same waits after a start or a stop as in the bootstrap (see [Step 3](#step-3--learning-heating-gain-a)).

SmartPI reads each pulse as a whole, like the heating phases of the bootstrap (see [Leaving bootstrap](#leaving-bootstrap)). When two pulses agree, their heating rate `a`, loss rate `b` and emitter lag are kept. Until the learning publishes its own model, the kept values stand for it: they give the gains of the regulation, the horizon of the anticipation while the response model of the mode is not published, and the starting values of `a` and `b`. When the first model is published, the integral term of the regulation starts from zero. In simulation the first model is published in about 8 to 24 hours.

What the direct start implies:

- the room is regulated from the first minute; there are no swings of the bootstrap,
- the learning needs scheduled setpoint changes every day (a daily setback is enough) to keep measuring dead times and to learn `a` and `b`: a setpoint held constant around the clock does not give it what it needs,
- it works best with a precise sensor reporting 0.01 °C,
- the pulses and the kept values are summarised in `live.learning.start` (see [Diagnostics](diagnostics.md)).

### Stable phase

When the thermal model becomes reliable, SmartPI switches to its normal regulation mode.

At that point, SmartPI:

- computes PI gains automatically from the learned model,
- adds an anticipative holding term based on the room and outdoor conditions (from the learned model),
- adapts behavior near the setpoint with a deadband and additional protections.

Near the target temperature, SmartPI tries to avoid constant micro-corrections. The result should be steadier regulation with fewer unnecessary corrections than a fixed TPI.

SmartPI anticipates the temperature, in HEAT and in COOL: the proportional and integral branches read the measured temperature plus the distance the room is about to travel during the time between a command and its effect, estimated from the slope of the temperature. This lowers the command before the room reaches the setpoint, which limits the overshoot of slow emitters (underfloor heating, hydronic radiators) and of cooling that keeps acting after it stops. The horizon is the emitter lag of the response model of the mode; until the model is published it is the emitter lag kept from the measurement pulses of the direct start, else the dead time after a start of the mode. The correction is limited to 1 °C, and fades in as the room approaches the setpoint from far away, so that a rise or a fall from far from the setpoint is not slowed. When the room enters the deadband around the setpoint, the correction is kept until it dies out, then there is none as long as the room stays there: the command does not step at the arrival, and a small quick move of the sensor does not move it afterwards. After the heating stops and restarts (window or door open, power shedding, thermostat off, heating unavailable), the slope is read only from the restart: the fall of the room during the stop is not taken as a trend, so there is no anticipation during the first half of the slope window after the restart. Both branches use the raw setpoint.

### Calibration

A calibration runs on request, with the [`force_smartpi_calibration`](#force_smartpi_calibration) service, or by itself while the response model of the mode is not confirmed (see [Automatic calibration](#automatic-calibration)), once the first model is published, whatever the start of the learning was. It measures the room again with at most three measurement pulses near the setpoint. What it measures first is the response model of the room, its dead time and its emitter lag, which the learning of the heating rate and of the loss coefficient reads: the calibration ends as soon as two of its pulses confirm each other there. It also corrects the heating rate when its readings agree and show that the value in use is clearly off and, when the learning has measures of its own, they confirm it.

The pulses are sized from what SmartPI already knows of the room (its response model and the horizon of the anticipation; without a model their times count zero):

- a pulse starts when the room is between 0.2 °C over the setpoint and 0.3 °C under it (mirrored in cooling) and the command is under 80 %; until then the regulation runs as usual,
- rest: no heating for the emitter lag plus 20 minutes, the time the dead-time learning needs to measure the next start; the rest ends earlier when the lowest point the room is heading to (its present fall continued over the effective dead time) reaches 0.5 °C under the setpoint,
- full power until the response to the start is seen and the room is back at the setpoint (at most 0.1 °C under it), or as soon as the response is seen once the step has lasted 30 minutes, or the room is 0.3 °C over the setpoint, at most twice the effective dead time plus the anticipation horizon (between 2 and 4 hours),
- stop until the measurement event of the pulse is closed (the temperature peak that follows the heating is confirmed); the regulation takes back control earlier only when the room is 0.5 °C under the setpoint and still falling, and in any case at 0.8 °C under it,
- no step lasts more than 4 hours; two pulses are twice the anticipation horizon apart (between 1 and 6 hours).

Each pulse gives the dead-time learning a start from full power, measured as in regulation: this dead time joins the learned ones. SmartPI reads each pulse as a whole, like the pulses of the direct start. Each pulse whose response is read gives the response model one event (dead time and emitter lag); two events of the calibration whose emitter lags agree confirm the response model of the mode. Separately, when two readings of the heating rate of the pulses of the calibration agree, their heating rate, loss coefficient and emitter lag form the reading of the calibration. At any end of the calibration but a cancellation, that reading, when there is one, is compared with the values in use in the mode of the calibration:

- heating rate: when the value in use is off the reading by more than 30 % of the reading, the reading must be confirmed by the learning itself, because the two pulses of one calibration share the conditions of one day (an unmeasured heat loss or gain during the pulses biases both alike). Nothing the learning has measured is erased:
  - when the learning has no measure of its own yet, the reading stands in for the heating rate until the learning publishes its own value,
  - otherwise at least 3 of its own recent measures (its last 3 accepted ones and the measures it set aside as possible drift) must lie within 30 % of the reading. Then the reading stands in while the learning has not published its own value; once it has, the measures set aside join its history and the learning accepts the measures of the new level, so that its heating rate moves to it as they arrive,
  - without that confirmation the value in use is kept and the reading is only published,
- loss coefficient: it is read and published (`reading_b`), not corrected: the loss coefficient read on a pulse is biased in a room with heavy walls. The learning keeps its own,
- emitter lag: the response model corrects it itself, with either start: the calibration pulses are events of the model, and two of them that agree replace its history when their emitter lag is off the one it published before them by more than 30 %. The horizon of the anticipation, the near band and the learning follow the model.

A value in use within 30 % of the reading is left as it is: a calibration of a well-learned room changes nothing. The decision on the heating rate is published in `live.calibration.heating_rate_decision`. When a value is corrected, the change of the holding power is moved into the integral term, so the feed-forward and the integral term do not jump (the proportional term follows its new gain as usual), and the progress of the feed-forward ramp is kept. Corrected values are kept across a restart. While a calibration is in progress, the learning takes no measure of the heating rate (the pulses and the recoveries after them would bias it); the loss coefficient and the dead times go on being learned. After each pulse the integral term is held until the room is back at the setpoint, so that the recovery after the pulse does not build up an integral that would overheat the room afterwards.

A calibration ends with the result `response confirmed` as soon as two of its pulses confirm each other in the response model and the readings of its pulses have ended: no pulse starts after that, and a pulse at rest hands back to the regulation at once. Otherwise it ends with `pulses done` when its three pulses are done and read, `time limit` after 48 hours, or `cancelled`. A reading of the heating rate may also agree with a reading of an earlier calibration that found no partner: a new calibration keeps the last two such readings of the mode, if they are less than 7 days old (a calibration whose heating-rate readings agreed leaves none). With heating available only a few hours a day, two calibrations requested on two days can then complete each other's heating-rate reading. When the end comes during a pulse, a pulse at rest hands back to the regulation at once, a pulse heating at full power goes to its stop step, and a pulse in its stop step goes on: the calibration ends, and applies its corrections, when that pulse ends. A pulse counts once it has started heating; one that ends during its rest (a setpoint change, for example) does not count. Switching the thermostat off (or a window, or power shedding), the disturbance entity or a missing water temperature end the pulse in progress; the calibration waits and goes on with its next pulse once the room can be measured again, within its 48 hours. A pulse cut short that way, or whose reading is cut short that way, does not count. The heating unavailable entity does not interrupt a pulse: the pulse goes on, a pulse whose full-power step begins while the heat is unavailable starts its dead-time measurement when the heat comes back, a pulse whose dead-time wait is stopped by a heat cut during its full-power step goes on to the rise of the temperature or to its limits, and one pulse gives one measurement event even when a heat cut falls inside its full-power step. A change between heating and cooling, a learning reset or a pause of the learning by the service cancels it at once, with its pulse. A restart keeps the calibration in progress and its pulse count; the pulse in progress ends.

The service can be called by an automation: a request that cannot start a calibration is refused or ignored without error, and the reason is published in `live.calibration.last_request`. A request is refused while the first model is being learned with the bootstrap start (with the direct start it asks for one measurement pulse of the learning stage instead, see [Direct start](#direct-start)), while learning is paused by the service and while the thermostat is off; it is ignored while a calibration is running, except during an automatic calibration: the request takes it over, keeps its pulses and readings, and its next pulses no longer wait for a quiet night. A request has no minimum interval since the last calibration, and its pulses start as soon as the room is ready, with one exception: with a heating unavailable entity, a pulse does not start while a heating cut is expected during it (see [When a pulse starts](#when-a-pulse-starts)); brief recurring cuts, such as the lockout of a boiler burner of a few minutes several times an hour, do not hold a calibration back. While a calibration waits, `live.calibration.waiting_reason` says why. An open window, power shedding, a cut of the heating after an overshoot or the disturbance entity does not refuse it: the pulses wait until the room can be measured. The heating unavailable entity neither refuses it nor interrupts its pulses. For example, a room whose setpoint rarely changes gives its learning few occasions to measure; a weekly automation can check its model:

```yaml
triggers:
  - trigger: time
    at: "10:00:00"
conditions:
  - condition: time
    weekday: sun
actions:
  - action: vtherm_smartpi.force_smartpi_calibration
    target:
      entity_id: climate.my_thermostat
```

The calibration is summarised in `live.calibration` (see [Diagnostics](diagnostics.md)).

#### When a pulse starts

A pulse holds the room away from its setpoint for hours, so the pulses of an automatic calibration (see below) start only in a quiet window, and so do the pulses of the direct start's learning stage beyond the first three of a mode when the home position is known (without the two days of observation below). The first three pulses of the direct start's learning stage, the pulse you ask for during it and those of a calibration you request have no timing rule (the wait after a restart, see above, applies to the pulses of the learning stage). At the moment of the start of a pulse of an automatic calibration:

- it is dark at the home position (the position of Home Assistant; the sun is computed, no sensor is needed), and it stays dark over the time a pulse needs (below), so that its heating response is read at night: a start shortly before sunrise waits for the next evening. A calibration you request has no such rule: ask for one by day when you know that no sun reaches the room,
- the setpoint and the mode (heating, cooling, off) have not changed for at least 1 hour,
- when SmartPI has watched the setpoint for at least the two previous days, the setpoint did not change in the same hours of those two days, over the time a pulse needs: six emitter lags, between 3 and 6 hours (3 hours while the lag is unknown). A scheduled change repeats from one day to the next, so this foresees it. Without two days of observation, or without a known home position, no pulse of an automatic calibration starts.

SmartPI keeps the times of the setpoint and mode changes of the last 72 hours (a small log saved with its state) for this. The rule applies to every pulse of an automatic calibration.

The pulses of every calibration, requested or automatic, also wait while a heating cut is expected. With a heating unavailable entity, SmartPI keeps the periods when it was on over the last 72 hours, the same way, and looks at the same hours as above (the time a pulse needs) of each of the two previous days. A heating cut is expected when, on one of those days, in those hours:

- the heating was unavailable for one period of more than 30 minutes (a cut at the start of the heating step would then leave less than three quarters of the shortest step), or
- it was unavailable for more than a quarter of those hours in all.

Only the part of a cut inside those hours counts. Brief recurring cuts, such as the lockout of a boiler burner of a few minutes several times an hour, stay far under both limits and do not hold a calibration back; a cut of the same hours every day, or a lockout that fills most of the hours, does. Of a previous day whose hours begin before SmartPI's record of the entity (less than two days of observation), only the hours observed count: a cut over the limits in them holds the pulses back. Without the entity nothing waits. The pulses of the learning stage never wait for an expected cut.

While the pulses of a calibration wait, `live.calibration.waiting_reason` gives the first condition that holds them back: `quiet night`, `steady setpoint` or `setpoint history` for the rules above (automatic calibration), `heating cut expected` (any calibration), `learning blocked`, or `pulse start conditions` (the start rules of the pulse itself: the room close enough to the setpoint, a command below 80 % of full power).

#### Automatic calibration

The response model of a mode is confirmed when two measured events of the mode agree on its emitter lag (within 20 %; the split between the dead time and the rest of the lag is not required). A thermostat upgraded from an earlier version starts with a response model taken from its saved dead time (source `previous version`, provisional confidence): these values stand until two measured events of the mode agree, a single event does not replace them. For the current mode (heating or cooling), SmartPI asks for one calibration by itself while its response model is not confirmed, when all of these hold:

- the learning stage of the mode is over, and, for a mode that holds only the values carried over by an upgrade, that state has lasted at least 3 days in the mode (the time it was first seen is saved),
- learning is not paused or blocked (pause, disturbance), the thermostat is on, no calibration is running, and the last one that was not cancelled ended more than 24 hours ago,
- the moment is a quiet window with two days of observation and no heating cut is expected (see above); nothing happens without a known home position,
- fewer than 3 automatic calibrations were started in the mode, and the last one started more than 20 hours ago.

It uses the same path and the same refusals as the service. It stops as soon as the response model of the mode is confirmed, by a calibration or by the events of the regulation. `live.calibration.automatic_status` tells where it stands.

When it cannot start, SmartPI tells you once in the calibration notification of the thermostat: after 3 days spent waiting only for a quiet night (nights too short for a pulse, a setpoint that changes every night; time when the thermostat is off, the learning blocked or a calibration running does not count), or at once when the home position is unknown. Request a calibration yourself then, at a moment when no sun reaches the room and the setpoint stays unchanged for about the time of a pulse, by day if need be. When the nights were refused because a heating cut was expected during them, the notification says so instead: a calibration you request also waits while a heating cut is expected in the hours after the request, and starts at other hours.

#### Report at the end of a calibration

Every calibration, requested or automatic, records the pulses that were interrupted: a `setpoint change`, a `thermostat stopped` (off, window, power shedding), a `mode change`, a `learning paused` (pause of the service), a `disturbance` or a `water temperature missing`, with the time. When the calibration ends, SmartPI fires the `vtherm_smartpi_event` bus event with `type: calibration_ended` and these fields: `result`, `automatic`, `interruptions` (reason and time), `pulses` (pulses that ran), `response_confirmed`, `responses` (heating responses the response model took), `heating_rate` (`agree`, `disagree` or `not read`: whether the heating-rate readings agree), `outcomes` (what became of each response, in plain words) and `retry` (`true` when SmartPI will ask for an automatic calibration again).

The persistent notification, one per thermostat and replaced by the next one, follows the response model:

- when the response is confirmed there is no notification, and an earlier one is dismissed, whether pulses were interrupted or not;
- when it is not confirmed, SmartPI creates the notification only for a calibration you requested, or for an automatic one that it will not ask for again (attempts used, or home position unknown); an automatic calibration that SmartPI will repeat gives the event only.

The notification gives the result, how many pulses ran, how many heating responses were measured and why the response is not confirmed (too few responses, or responses that do not agree; a calibration that ended without any pulse because a heating cut was expected during the hours a pulse needs says so, and a calibration you request waits for the same reason), whether the heating-rate readings agree, the interruptions with their time, that the regulation goes on with the values it has learned, and what to do: nothing when SmartPI tries again by itself on a quiet night, otherwise you can request a calibration again later. When a setpoint change interrupted a pulse it adds this advice: a pulse lasts about the time of the quiet window above; keep the setpoint unchanged meanwhile, preferably at night.

### Room model

SmartPI can also maintain a room model. It is an experimental option, off by default (**Room model (experimental)** in the settings): while it is off, no room history is recorded, no model is identified, no computation runs for it and the `live.room_model` block is absent from the diagnostics. Turning the option off keeps the room data already stored; turning it on again reloads it. The model describes the room with its air, its walls and its emitter. SmartPI uses it to forecast the room temperature and checks these forecasts against the measured temperature. The room model is observation only: it never changes the command (see **What it changes** below).

**Data**

The model reads the signals SmartPI records while the room model is on, over the last 7 days: the indoor temperature at each change, the outdoor temperature, the setpoint, and the moments the heater switches on and off (rebuilt from the PWM cycles). They are kept in their own storage file.

Quiet periods are stretches without sun, at a constant setpoint, with valid data. They come from the recorded data and the position of the home in Home Assistant; no hour is fixed and nothing has to be declared.

- **No sun.** The sun is computed from the latitude and longitude of the home. A period ends a few minutes before sunrise and starts a few minutes after sunset, never after sunrise: a low sun on a window facing it already heats the room. Without a valid home position, no period is found; the diagnostics say so.
- **Low setpoint.** A period starts at the setpoint drop (or at nightfall when the setpoint was already low, or never changes) and ends at the next setpoint rise, or at sunrise. A rise that stays below the setpoint before the drop, while the room is still above the new setpoint, calls for no heat and does not end it. Each night gives at most one period. A setpoint change or missing or excluded data cut it, and the longest piece is kept (at least 1 hour). The catalogue keeps the last 60 periods.
- **Regulated part.** The part of a period from the first heater start with the room within 0.3 °C of its low setpoint. A room that never cools to its low setpoint (sleepers, a warmer neighbour) has no regulated part.
- **One period counts once.** A period has one key, set by its events. A second rise the same night, a new computation or a restart never counts it twice.

The model only uses data recorded while SmartPI controls the heater. These periods are excluded, and they cut a quiet period like missing data (they are never filled in):

- no data for more than 20 minutes, an unavailable indoor or outdoor temperature, or an unknown command;
- the downtime of a restart of Home Assistant or of the thermostat that is not bridged (see [Restarts](#restarts)); a bridged restart is only a missing sample;
- a temperature jump of more than 0.5 °C at more than 20 °C/h, which no heating produces (the value is ignored; a new level confirmed by 3 readings is kept);
- window open, power shedding, safety mode, HVAC mode other than heating, a command overridden by Versatile Thermostat, a learning pause (see [Pausing the learning](#pausing-the-learning)), or the heating unavailable entity on (the ticks record the command, not the delivered power).

An identification fit uses only the stretches of valid data inside its periods, in runs of at least one hour, and needs at least 40 temperature readings in them. An occupant present only while the setpoint is high is not detected.

**What it computes**

- **Identification, on the quiet periods.** The model is fitted on the quiet periods (see **Data** above: no sun, constant setpoint, valid data), from the signals it keeps; no hour is fixed. Each time a period ends, SmartPI fits the model in the background on the last 3 periods, each with the response to the setpoint rise that ends it for up to 2 hours while it is still dark. A series of periods is computed once, at most one per hour; after a long stop the series not computed yet follow one another, oldest first. The model holds the heating response `a` through the emitter, the loss of the air to the outside and to the walls, and the slow response of the walls. The state of the walls at the start of each period is estimated, never assumed settled, and two periods are never joined.
- **Heat balance, once a day.** About 20 minutes after midnight, whatever the quiet periods, SmartPI computes the heat balance of each whole day kept in its storage (up to 7): the mean heating power, with the change of the indoor temperature removed, against the mean indoor-outdoor difference. A straight line through these daily points gives the static model of the room. Its slope is the power needed per °C of indoor-outdoor difference, in the units of `model.b / model.a`. Its offset is a constant free heat gain, in % of full power: heat from a warmer room next door or from steady occupants, or a loss to a colder room when negative. The model's own heat loss is checked against this static model. The heat balance does not depend on the emitter lag.
  - A day counts when at most 20 % of its data are missing or invalid and it has some heating (2 % of full power on average): a day without heating says nothing about the losses.
  - The model needs at least 4 such days, a mean heating of at least 5 % of full power and a mean indoor-outdoor difference of at least 6 °C.
  - The slope must be known within ±5 % (95 % confidence, from the scatter of the days around the line and from how much it moves when any one day is left out), since the model's own heat loss is checked against it within 5 %.
  - A free gain can be told apart from the losses only when the indoor-outdoor difference has varied between the days (a standard deviation of at least 1 °C). Until then the slope alone is used: the mean power over the mean difference, with no gain. It is right at the usual conditions of the room, less so far from them. Once the difference has varied, the line with its gain must be determined; otherwise the day gives no new value (`free heat gains detected; the outdoor temperature has not varied enough yet to separate them from the losses` when the days show a gain, `the heating need varies too much from one day to the next` otherwise).
  - The days must not drift: when the heating need moves in one direction from day to day by more than 2.5 % beyond what the line explains, the walls are still storing or releasing heat (start of the heating season, a cold spell), and the day gives no new value.
  - Otherwise the last kept model stays in force.
- **Emitter search.** The emitter in force is the heating response model (its dead time and its emitter lag) when published, otherwise a first-order emitter whose lag is the heating dead time after a start; without either, the periods are refused (`heating response delay not known yet`). Each identification fits the model with an emitter lag (the first moment of its response) on a fixed scale from 1 minute to 1 hour (13 values, each 1.41 times the previous), refined around the best one; each value is split into a dead time and the rest of the lag, in the proportions of the response model when published. The dead time in force does not set the scale. A faster emitter is not resolved by the 1-minute steps of the fit; a slower one would be confused with the walls, whose time constant is at least 3 hours. The rise of the fit error away from the best value is weighed against the residual noise, counted in independent measurements. When the best value is at either end of the scale and the rise is significant, the true emitter lag lies outside the scale and the series publishes nothing (`the heating response delay does not match the measured temperature`). When the rise is not significant, these periods do not determine the emitter lag: the identification goes on with the emitter in force when the response model is published, otherwise with the best value of the scale, and the agreement with the heat balance judges the result.
- **Information.** The periods must determine the model, whatever their duration. From each fit, SmartPI computes how precisely the measurements fix what the fit gives: `a` and `b_eq / a` for the simple model, `a`, the loss of the air and the share the walls take for the model with walls (its `b_eq / a` is checked against the heat balance instead), the emitter search included, and counting correlated errors as fewer measurements. A fit whose uncertainty (95 %) is wider than the tolerance used to compare two series of periods (15 % on `a`, 25 % on `b_eq / a` and on the loss of the air, 35 % on the wall share) is refused (`the quiet periods do not determine the model precisely enough yet`): two such series would agree or disagree by chance. Long nights with some heating usually determine the walls; a few short periods may not.
- **Publication.** The values of a series are published only when the model follows the measured temperature closely and without systematic error, the values agree with those of the 3 periods before (other periods, never shared), and those earlier values also predict the new periods. The check of the error looks for a bias, a large spread, long runs of hourly means of the same sign, a correlation over one hour, and a link with the heating, the setpoint or the outdoor temperature. Shorter ripples, from the sensor response or the heating cycles, do not matter at the scale of the model. A model whose heating response `a` is more than twice or less than half the `a` learned by the regulation is refused (`the heating response differs too much from the one measured by the regulation`): such a model lumps the walls into the air. The fits take the free gain of the heat balance in force as a known heat input. Once a heat balance is in force, a model whose ratio `b_eq / a` differs from its slope by more than 5 % is refused too (`the model's heat loss disagrees with the measured heat balance`): with heavy walls, `b_eq` is the small difference between the loss of the air and the share the walls take, and a slightly wrong emitter lag shifts it by several %. The walls of such a model would not match the measured losses either. Two agreeing results are averaged, and the published values are the median of the last 3 accepted results; both are taken on `a`, the ratio `b_eq / a`, the wall share of the air loss and the wall rate, so the static ratio keeps the value the fits agree on. Otherwise the last published values are kept.
- **Simple model.** The walls are kept in the model only with a precise temperature sensor (steps of 0.015 °C or less), when they carry a real share of the losses in both series of periods, when their time constant is at least 3 hours, and when they predict the following periods better than the simple model. Otherwise the model is the simple one, with `a` and `b_eq` only, like the A/B model.
- **Disturbances.** Once a model is published, the tracking (below) measures the heat gains or losses that the model does not explain. A quiet period whose mean over its fitted part differs by more than 0.08 °C/h from the median of the recent periods (at least 4 hours tracked) is left out of the identification. A gain present in every period (sleepers every night, for example) is not detected.
- **Tracking.** Once a model is published, SmartPI follows the state of the room (air, walls and unexplained gains) at each regulation tick, with the power actually applied and the outdoor temperature. It corrects that state at each new temperature value; a value repeated by the sensor is not a new measurement. With a sensor in steps of 0.1 °C, a change is read as the crossing of the midpoint between the two values. Tracking pauses outside heating and when SmartPI is not in control (safety mode, command overridden). After a pause or a restart of up to 3 hours the state is resumed; after a longer one it restarts with the walls in balance with the air, and settles for about 3 hours. A bridged restart (see [Restarts](#restarts)) is not a pause: the tracking goes on as if nothing had happened.
  - **Power shedding** does not pause the tracking: the heater is known to be off, so the state goes on being corrected with zero heating from the start of the shedding (the rest of the interrupted cycle is not counted) until SmartPI's command resumes.
  - **Open window.** The window changes the air, not the exchange between the air and the walls. While it is open, the air of the model follows the measured temperature and the walls follow that air. When it closes, the tracking resumes from the measured temperature and is `ok` again at once. A window open for more than 3 hours restarts the tracking as above.

**What it changes**

Nothing in the command. The holding power (the feed-forward) is the part of the command that compensates the losses for the setpoint and the outdoor temperature; it always comes from the learned A/B model, whatever the room model has published, in heating and in cooling, with heaters driven by PWM cycles and with valves. The gains, the anticipation, the setpoint and the guards do not read the room model either. `live.room_model.used_by_regulation` is `false` to say so.

**What it shows**

- The forecast of the room temperature in 1, 2, 6 and 12 hours if the current heating power were kept.
- The error of the past forecasts against the measured temperature, over the last 7 days, next to the error of a forecast that keeps the temperature unchanged.
- With a precise sensor and identified walls: the extra power the walls currently absorb beyond their steady share, in % of full power. It is positive while the walls warm up (after a morning rise, for example) and negative while they give heat back.
- The heat balance in force (slope, free gain and number of days), the day it was computed, and why the last day gave no new value.

**Requirements and limits**

- Heaters driven by PWM cycles; valves are not supported yet.
- The position of the home set in Home Assistant: without it there is no quiet period and nothing is identified (the heat balance still runs).
- A first publication needs 6 quiet periods with some heating that determine the model (about 6 days with a night setback), and a heat balance in force: the model's heat loss is checked against it within 5 % when it is published, and nothing is published before a first heat balance (it needs 4 usable whole days of recorded signals). A home with only short nights (summer at high latitudes) may give none.
- It uses the `numpy` and `scipy` packages, installed with the integration and loaded only by the background computations; they run up to about a minute per identification and per thermostat, and the daily sun scan of the history takes a few seconds. If they cannot be loaded, nothing is recorded and the diagnostics show `numerical libraries unavailable`.
- Heating only: nothing is recorded in cooling. In valve mode nothing is recorded and the diagnostics show `valve heaters are not supported yet`.
- Its parameters and state are kept in their own storage file and survive restarts. The `reset_smartpi_learning` service clears them.

With the option on, the `live.room_model` block of the [diagnostics](./diagnostics.md#room-model) shows the model status, its values, the heat balance in force, the forecasts and their errors. `live.feedforward.source` is always `learned model`: the holding power comes from the A/B model.

### Restarts

When Home Assistant restarts or the integration reloads, Versatile Thermostat leaves the heater as it was: a heater that was on stays on until SmartPI's first command after the restart. A short restart is therefore only a gap of a few measurements, and SmartPI **bridges** it: it carries on as if nothing had happened.

A restart is bridged when all of these hold:

- the stop lasted at most 10 minutes;
- the thermostat was in the same mode before and after it, heating or cooling, with the same cycle settings;
- SmartPI was in control before and after it (no open window, power shedding, safety mode or command overridden);
- the indoor temperature did not jump during the stop;
- the stored data are recent (a crash that lost the last writes makes the stop look long).

The decision is taken at the first calculation that has the indoor temperature: a sensor that reports a few seconds after the restart does not prevent it, and the stop counts up to that moment. While SmartPI waits for that temperature, it keeps the command of before the stop as long as the other conditions above hold; the heating is not interrupted. If the temperature is still missing 10 minutes after the stop, the command goes to 0 until it comes and the restart is not bridged.

After a bridged restart, the measurements in progress resume (dead time, learning windows), the heater is taken as unchanged over the stop, nothing is excluded from the room model data (heating only, option on), and learning is not paused. A setpoint changed during the stop is handled at the first tick like any setpoint change. After any other restart SmartPI starts again carefully: the measurements in progress are dropped, learning pauses for one cycle, and only the stop itself is excluded from the learning data.

The diagnostic sensor shows the last restart in `control.last_restart`.

## Recommended settings

Default settings are suitable for most installations.

Start simple:

- keep the default hysteresis thresholds if your sensor is accurate and reports often (see below otherwise),
- adjust the deadband first if the temperature oscillates too much around the target,
- enable the Versatile Thermostat window detection (window sensor or automatic detection).

When Versatile Thermostat detects an open window, SmartPI freezes its integral term during the opening and holds it after the window closes, while the heating takes effect again. An opening that Versatile Thermostat does not detect is seen as an ordinary heat loss: the integral term compensates it, then the room can overshoot the setpoint slightly after the window closes.

Do not try to tune several parameters at once during the first learning period. It is better to let SmartPI complete a clean first learning cycle, then adjust only what is really needed.

### Bootstrap hysteresis by sensor

During bootstrap, SmartPI runs bang-bang heating between setpoint − *on hysteresis* and setpoint + *off hysteresis*, and learns `a` during heating phases and `b` during cooling phases. Each phase must contain enough distinct readings from the sensor. With a coarse-resolution sensor or one that reports rarely, the default thresholds produce phases that are too short, and bootstrap can last several days or never complete.

| Temperature sensor | Recommended on / off hysteresis |
| --- | --- |
| Resolution 0.1 °C or better, reporting at least every 5 minutes | `0.3 / 0.5 °C` (default) |
| Resolution 0.1 °C reporting a few times per hour, or resolution 0.2 °C | `0.5 / 0.8 °C` |
| Resolution 0.2 °C reporting every 30 minutes or less often | `0.5 / 0.8 °C`, but initial learning may not complete, especially in mid-season: a more precise or more frequent sensor is recommended |

Widening them further does not speed up learning and degrades the accuracy of `a`. These thresholds only apply during bootstrap: once SmartPI is in normal regulation, they no longer have any effect. During bootstrap, the temperature varies between the two thresholds.

The more slowly the room loses heat (good insulation, mild weather), the longer the cooling phases and the longer bootstrap takes.

### PWM cycle by installation

The PWM cycle duration is the Versatile Thermostat cycle setting. It is the period over which SmartPI spreads its heating power: at 30 %, the heater is on for 3 minutes of a 10-minute cycle. A longer cycle switches the heater less often, but lets the temperature swing during each cycle and slows the regulation, because SmartPI sizes its response to at least two cycles. A shorter cycle than needed gives no comfort gain and only wears the relay.

| Installation | Sensor 0.1 °C reporting on change | Precise sensor (0.01 °C) reporting every 5 min | Sensor 0.2 °C |
| --- | --- | --- | --- |
| Convector or radiant panel in a light room | 5 min | 5 min | 5 min |
| Fast electric emitter in a heavy or well insulated room | 15 min | 30 min | 30 min |
| Water or oil radiator | 10 min | 30 min | 30 min |
| High-inertia water radiator | 15 min | 30 min | 60 min |
| Electric floor heating | 20 min | 15 min | not recommended: the initial learning rarely completes |

Why these values:

- in a light room the temperature reacts within minutes: from 10 minutes, the swing within each cycle exceeds the deadband and the error doubles,
- with a 0.1 °C sensor that reports often, a longer cycle mainly delays the initial learning,
- a precise or slow sensor tolerates long cycles with the same comfort, with far fewer switchings (48 per day at 30 minutes against 288 at 5 minutes),
- with floor heating, cycles longer than 15 to 20 minutes degrade the initial learning: the heating gain is learned less accurately, and with a sensor reporting every 5 minutes the learning may not complete.

These values come from simulations of each installation type. A cycle within one step of the table is fine; keep the shortest one when in doubt about how fast the room reacts.

## Configuration

| Parameter                      | Role                                                                                              | Default value |
| ------------------------------ | ------------------------------------------------------------------------------------------------- | ------------- |
| **Minimal activation delay**   | Minimum time the heater stays on once activated. Switch outputs only; ignored for valves.                                                  | `0 s`         |
| **Minimal deactivation delay** | Minimum time the heater stays off once deactivated. Switch outputs only; ignored for valves.                                               | `0 s`         |
| **Deadband**                   | Tolerance zone around the setpoint.                                                               | `0.05°C`      |
| **Integral speed in the deadband** | Speed of the integral inside the deadband, as a share of its normal speed: 0, 25, 50, 75 or 100 %. See [Integral speed in the deadband](#integral-speed-in-the-deadband). | `25%` |
| **Proportional term in the deadband** | The proportional branch acts inside the deadband on a share of the error, which damps a slow swing across it; a valve moves more often. See [Proportional term in the deadband](#proportional-term-in-the-deadband). | `disabled` |
| **Allow PWM cycle restart on band transitions** | Allows SmartPI to restart the current PWM cycle when entering or leaving deadband or near-band. | `disabled` |
| **Start of the learning** | How the learning starts from a blank state: `Bootstrap` (hysteresis cycles at full power until the model is learned) or `Direct start` (PI regulation from the first minute with light measurement pulses). See [Start of the learning](#start-of-the-learning). | `Bootstrap` |
| **Room model (experimental)** | Records the room history and identifies a room model from it, in observation only (it never changes the command). Off by default; turning it off keeps the stored room data. See [Room model](#room-model). | `disabled` |
| **Hysteresis on** | Restart threshold during bootstrap learning: heating restarts at setpoint − threshold in HEAT, cooling restarts at setpoint + threshold in COOL. Bootstrap start only. | `0.3°C`       |
| **Hysteresis off** | Stop threshold during bootstrap learning: heating stops at setpoint + threshold in HEAT, cooling stops at setpoint − threshold in COOL. Bootstrap start only. | `0.5°C`       |
| **Record full diagnostics (debug)** | Records the complete live diagnostic payload for historical analysis.                             | `disabled`    |
| **Enable valve curve linearization** | Adapts SmartPI demand to non-linear radiator valves.                                              | `disabled`    |
| **Fine valve modulation**      | Valve thermostats only. Splits each cycle between the two valve openings around the demand, for finer heat and small valve moves. See [Fine valve modulation](#fine-valve-modulation). | `disabled`    |
| **Last cold opening**          | Largest opening at which the radiator stays cold, when linearization is enabled.                  | `7%`          |
| **Hot radiator opening**       | Opening from which the radiator is hot over its whole surface.                                    | `15%`         |
| **Maximum valve opening**      | Maximum allowed opening when linearization is enabled.                                            | `100%`        |
| **Hot-water heating** | Per-thermostat only. For a hot-water emitter whose supply water temperature varies (heating curve, or a fixed-temperature supply with a water-temperature sensor): opens the screen **Boiler / supply water** (emitter type, optional water-temperature sensor). See [Hot-water heating](#hot-water-heating). | `disabled` |
| **Disturbance entity (optional)** | Per-thermostat only. A `binary_sensor` or `input_boolean` that is on while an unmeasured gain or loss disturbs the room: the learning pauses. See [Pausing the learning](#pausing-the-learning). | none |
| **Heating unavailable entity (optional)** | Per-thermostat only. A `binary_sensor` or `input_boolean` that is on while no heat reaches the emitter: the learning counts no delivered power and the integral is held. See [Pausing the learning](#pausing-the-learning). | none |

### Start of the learning

The option chooses how SmartPI learns the room when it starts from a blank state:

- **Bootstrap** (default): hysteresis cycles at full power until the model is learned, a few hours to two days, then the regulation. The temperature swings between the two hysteresis thresholds meanwhile.
- **Direct start**: PI regulation from the first minute, with light measurement pulses near the setpoint: three at first, more until values are kept and the response model is published (a pulse starts when the room is at the setpoint or at most 0.3 °C under it). The first model is published in about 8 to 24 hours in simulation. It needs scheduled setpoint changes every day to keep learning, and works best with a precise 0.01 °C sensor.

The option applies to a new thermostat and after `reset_smartpi_learning`. A thermostat that has already learned keeps its model and the start its learning began with; a changed value takes effect at its next learning reset. The hysteresis thresholds only apply to the bootstrap.

### Integral speed in the deadband

Inside the deadband the proportional branch is 0 (unless [the proportional term in the deadband](#proportional-term-in-the-deadband) is on) and the integral runs at this share of its normal speed, in both directions. It corrects slowly the small excess or lack of holding power that would otherwise keep the room at a steady offset inside the deadband, on one side of the setpoint. The other holds of the integral (dead time after a start, missing outdoor temperature, return to the setpoint after a calibration pulse, heating unavailable, Versatile Thermostat safety) keep priority.

- **0 %**: the integral is frozen inside the deadband. The temperature is steady, with an offset up to the width of the deadband.
- **25 %** (default): the offset is corrected over about an hour.
- **100 %**: the integral runs at its normal speed. It corrects the offset fastest, with a wider swing.

With the integral alone inside the deadband, a settled room can swing slowly from one edge of the deadband to the other over several hours instead of staying at an offset. The swing is wider on a valve whose one-percent step is a large share of the holding power (low openings, no linearization): the power the room needs then lies between two valve steps, which the integral alternates. Choose 0 % to keep a steady offset instead, or turn on the proportional term in the deadband.

### Proportional term in the deadband

Off by default. When on, the proportional branch acts inside the deadband on the square root of the [integral speed in the deadband](#integral-speed-in-the-deadband) times the error (half of it at 25 %, all of it at 100 %). Outside the deadband it acts on the error beyond the deadband plus that share of the deadband, so that it is continuous at the edge. It damps the slow swing: a settled room stays near the setpoint.

In return the command follows the small moves of the measured temperature inside the deadband, and a valve moves more often (in simulation, two to three times more often with a sensor that has a little noise), which costs battery on a battery valve. The option suits on/off switches (heaters on a relay or a pilot wire); keep it off on a battery valve. It has no effect at an integral speed of 0 %.

### PWM cycle restart on band transitions

When this option is disabled, a deadband or near-band transition updates the next SmartPI command but does not interrupt the PWM cycle already in progress. This is the recommended behavior for short cycles, because restarting cycles too often can create unnecessary switching.

Enable it only on very slow thermal systems with long PWM cycles, where waiting for the next cycle boundary can delay the physical response too much after entering or leaving deadband or near-band.

### Pausing the learning

Two causes pause every SmartPI learning, each on its own: the deprecated [`set_smartpi_learning`](#set_smartpi_learning) service and the disturbance entity. A missing water temperature pauses it too (see below). The heating unavailable entity does not pause it (see below). While a pause applies:

- the regulation goes on with the model already learned and its command is unchanged;
- SmartPI learns nothing: no `a`/`b` window, no dead time, no measurement reading for the start values or the response model, and the room history and the room model record the period as excluded. Their computations wait for the end of the pause;
- the room temperature is still recorded, so the anticipation keeps working;
- no measurement pulse of the direct start runs, and a pulse in progress ends;
- the pause of the service refuses a calibration request and cancels a calibration in progress; the disturbance entity postpones it: a request starts it, and a calibration in progress waits and goes on with its next pulse once the entity is off.

Nothing learned is erased. When the pause ends, the measurements start again from fresh observations, with their usual waiting rules.

With the [hot-water heating](#hot-water-heating) option and a water-temperature sensor, a missing water temperature pauses the learning in the same way (reason `water temperature missing`), without holding the integral. Before the first heat output factor, the reason `waiting for water sample` holds only the learning of `a`.

The two entities are optional and set per thermostat in the SmartPI configuration. Each accepts a `binary_sensor` (a template binary sensor, for example) or an `input_boolean` (a toggle helper driven by automations). SmartPI reads their state at every regulation cycle, from the first cycle after a restart. Only the state `on` counts: `off`, `unavailable`, `unknown` and an entity that does not exist count as off. The entities never change the setting of the service.

- **Disturbance entity**: on while an unmeasured heat gain or loss disturbs the room, for example guests, a fireplace, strong sun or an auxiliary heater. The integral stays free, since it is what compensates the disturbance.
- **Heating unavailable entity**: on while the emitter driven by the thermostat cannot produce, for example a boiler off, hot-water priority, heat-pump defrost, a tariff cut-off or a stopped circulator, in heating and in cooling. It does not pause the learning: the learning goes on and counts zero delivered power for that period. A learning window keeps its checks on the command and refers the heating rate `a` to the power actually delivered, averaged over the window, and such a window lasts at least one full on/off cycle of the entity (a burner that runs 8 minutes out of 18, for example); a window in which the heat was unavailable most of the time is skipped (`skip: heating unavailable for most of the window`); the dead-time estimator sees no power meanwhile. Measurement pulses of the direct start and calibration pulses go on: the entity neither interrupts nor postpones them (an expected long or dominant heating cut still holds back the pulses of a calibration, see [When a pulse starts](#when-a-pulse-starts)). Set the entity to on only while no heat at all reaches the emitter: a boiler lockout during which the circulation pump keeps pushing hot water through the emitter should not be mapped as unavailable for that part, because the heat still delivered would be counted as none and bias the learning. The room history and the room model exclude those ticks (reason `heating unavailable`), since they record the command, not the delivered power. `learning.block_reason` publishes `heating unavailable`, first in priority, to say why the learning does not count power; like `waiting for water sample`, it is not a pause. The integral is held as long as the entity is on (`I:HOLD`, source `heating_unavailable`), so that the error of this period does not wind it up and the restart does not overshoot. Turn it off when the emitter produces again: the integral then stays held for the effective dead time of the response model (source `heating_unavailable_resume`).

## Diagnostics and Markdown card

For the diagnostic schema and Recorder profiles, see the [SmartPI Diagnostics Guide](./diagnostics.md).

The SmartPI diagnostic sensor publishes a versioned envelope. Dashboards and
Markdown cards read complete diagnostics from `attributes.live`; historical
graphs read the stable thirty-three-series contract from `attributes.history`.

This is the main place to check:

- whether SmartPI is still learning or already stable,
- whether the model is considered reliable,
- whether a calibration is running and what it measured.

The most useful live block during learning is `live.learning`.

Important fields:

- `stage`: overall state such as `bootstrap`, `measurement pulses` (direct start, first model not published), `learning`, `monitoring`, or `degraded`,
- `bootstrap_progress_percent`: bootstrap progress,
- `bootstrap_status`: current bootstrap step,
- `start`: the start of the learning, the measurement pulses done and the values kept from them (see [Diagnostics](diagnostics.md)),
- `accepted_updates_a`: accepted heating-model updates,
- `accepted_updates_b`: accepted heat-loss-model updates,
- `history_target`: target history size for the A/B buffers,
- `last_reason`: last learning accept or reject reason.

Other useful blocks under `live`:

- `control`: current regulation phase and mode,
- `power`: current and next cycle command information,
- `temperature`: measured temperature, error, integral state,
- `model`: learned `a`, `b`, confidence, and the dead time after a start,
- `feedforward`: holding power source,
- `setpoint`: setpoint boost state,
- `calibration`: the calibration in progress or the last one: its state, pulses, result, whether the response is confirmed and how many responses were read, whether the heating-rate readings agree, last request, dead time, reading, the values it was compared with and what it corrected.

The `setpoint` block shows:

- `boost_active`: whether the setpoint boost is active.

Advanced values used by the supplied card are always available under
`live.analysis`. Debug mode does not add or remove published fields: it allows
Home Assistant Recorder to retain the complete `live` block. In normal mode,
Recorder retains only `history` while all live values remain visible.

A Home Assistant Markdown card is also available to display SmartPI diagnostics in a simpler way in the dashboard.

https://github.com/KipK/vtherm_smartpi/tree/master/cards

## Regulation panel with Equinox

SmartPI also publishes the `specific_states.smart_pi` summary and the `specific_states.regulation_diagnostics` entity reference on the thermostat entity. The [Equinox Lovelace card](https://github.com/KipK/equinox) uses these attributes to show a dedicated **Regulation** panel from the climate card menu.

With Equinox, you can follow SmartPI learning progress, model confidence, power breakdown, setpoint governance, history graphs, and available maintenance actions without copying the Markdown diagnostic card.

![Equinox SmartPI Regulation dashboard overview](https://github.com/KipK/equinox/raw/master/assets/screens/regul-overview.png)

![Equinox SmartPI Regulation learning section](https://github.com/KipK/equinox/raw/master/assets/screens/regul-learning.png)

Install Equinox from its repository or HACS, configure it for the same Versatile Thermostat climate entity, and keep `additional_dashboards` on its default `auto` value. Equinox detects SmartPI automatically when the published diagnostics are available.

## Assistant tools (LLM)

SmartPI publishes read-only tools for the Home Assistant LLM API. An assistant that uses it (a conversation agent with an LLM in Assist, or any client of the Home Assistant MCP server) can read what SmartPI does for a thermostat: its regulation, its history, why the command moved and what holds the learning back. The tools change nothing: they never change a setting, call a service or start a calibration.

### Enabling

Expose the thermostat to Assist (**Settings > Voice assistants > Expose**). The tools cover the SmartPI thermostats that are exposed to the assistant making the request: another thermostat is neither listed nor readable. The history tools read the Recorder and need the read permission of the user on the thermostat. Nothing has to be configured in SmartPI.

### Tools

| Tool | What it returns |
|---|---|
| `vtherm_smartpi__list_thermostats` | The SmartPI thermostats exposed to the assistant: climate entity, name, diagnostics entity, HVAC mode, regulation phase and learning stage |
| `vtherm_smartpi__get_status` (`entity_id`) | A compact summary of the current regulation, never the raw diagnostics: phase, mode, gains; indoor, setpoint, error, anticipated and outdoor temperatures; command, applied command and the feed-forward, proportional and integral terms; the model (`a`, `b`, dead time, rest of the emitter lag, emitter lag, confidence, source); the anticipation; the learning (enabled, stage, block reason, last reason, start); the calibration; the valve; the hot-water heating; the room model status. Groups and fields carry the names of the paths under `live` |
| `vtherm_smartpi__get_history` (`entity_id`, `start`, `end`, `preset` or `fields`, `resample_s`, `offset`, `limit`) | The recorded history of the diagnostics, projected on a few fields, as `columns` and `rows` `[time, value, ...]` |
| `vtherm_smartpi__explain_command` (`entity_id`, `start`, `end`, `min_change_percent`) | For each jump of the command, what moved it |
| `vtherm_smartpi__diagnose` (`entity_id`) | Findings from the current diagnostics: a code, a severity (`info` or `warning`), a message and the fields it was read from |
| `vtherm_smartpi__get_guide` (`topic`) | A guide for the assistant, installed with SmartPI: the topics `glossary`, `values` (the meaning of every published value), `troubleshooting`, `explain_command`, `diagnose` (what to check for each finding code) and `docs` (the links of this documentation). Without a topic it lists them. It reads nothing about a thermostat |

`start` and `end` are ISO 8601 times with a time zone. An `end` in the future is moved to the current time.

The instructions that SmartPI adds to the assistant are in English; the assistant answers in the language of the user.

### History

`get_history` reads the `history` attribute of the diagnostic sensor, which the Recorder always keeps (see [Diagnostics](./diagnostics.md)). It returns a row at each change of the selected values, not regular samples: consecutive identical rows are dropped, and `resample_s` keeps only the last record of each bucket of that many seconds. A period is at most 14 days and a page at most 500 rows: fetch every page with the same bounds, following `next_offset` until it is `null`. A `null` value was not recorded or not computed; a gap can come from the retention of the Recorder or from a Recorder exclusion.

The `preset` is one of:

| Preset | Columns |
|---|---|
| `regulation` (default) | `indoor`, `anticipated`, `setpoint`, `command`, `applied`, `ff`, `p`, `i`, `integral_mode`, `regime`, `phase` |
| `learning` | `a`, `b`, `dead_time_s`, `response_time_constant_s`, `stage`, `block_reason`, `last_reason`, `calibration_state` |
| `water` | `water_temperature`, `heat_output_factor`, `command` |

`fields` replaces the preset with a list of paths: `history/...` paths among the series of the [diagnostics guide](./diagnostics.md#recorder-profiles) (for example `history/temperature/indoor`), and `live/...` paths. The `live` block is recorded only while the debug option is on: without it the `live` columns are `null`, and the result says so.

### Explaining the command

`explain_command` reads at most 48 hours and compares consecutive records. For each change of the command of at least `min_change_percent` points (3 by default) it returns the contributions in points of command: feed-forward, integral and proportional terms, the proportional term being split into the part due to the anticipation, to the setpoint, to the indoor temperature and to a change of the gain (`p_other` is the rest, for example the proportional term frozen by the deadband), and `output`, what is left of the change once the three terms are removed (the clamp to 0-100 %, the hot-water divisor, an output forced by a pulse). It also gives the change of setpoint and of indoor temperature, the integral mode, the regime and the phase before and after, and a `main_cause`. The proportional term follows the setpoint minus the anticipated temperature when heating and the reverse when cooling; the sign is read from the records. At most 100 events are returned; `summary` counts every cause over all of them.

The main cause is the first rule that applies:

| Main cause | Rule |
|---|---|
| `regulation_stopped`, `regulation_restarted` | The PI regulated before and not after, or the reverse: the phase left or entered `Stable` and `Learning`, or the integral is held by an off thermostat, a missing sensor, a power reset or the heating cut above the setpoint |
| `bootstrap_switching`, `calibration_pulse` | The command changes while the bootstrap or a calibration pulse sets it |
| `setpoint_change` | The largest term is the proportional share of the setpoint, or the feed-forward while the setpoint moved |
| `sensor_step`, `temperature_move` | The largest term is the proportional share of the indoor temperature: it moved by at most 0.1 °C (one step of the sensor), or by more |
| `anticipation`, `gain_change`, `integral`, `feedforward` | The largest term is the one named |
| `deadband` | The largest term is the proportional term released or frozen by the deadband |
| `output_limit` | The largest term is `output`, with the unclamped command outside 0-100 % |
| `water_output_factor` | The largest term is `output`, with a change of `water.heat_output_factor` |
| `other`, `not_recorded` | No term reaches 0.5 point or `output` has no known cause; or a record lacks the proportional or integral term |

### Diagnosis

`diagnose` checks the current `live` values against the known causes of a command that does not do what is expected: learning paused (service, disturbance entity, missing hot-water sensor), heating unavailable entity on (information) or waiting for its first response model, the stage of the start of the learning, calibration refused, interrupted or at its time limit, valve settings of Versatile Thermostat that conflict with the linearization, water too cold, response model provisional or with a dead time assumed, indoor temperature missing, heating cut above the setpoint, saturated output, safe gains, a restart that was not bridged, a coarse sensor, the debug option that records the full `live` block (large in the Recorder) and an integral speed of 0 % in the deadband. A finding is information for the user: SmartPI never changes a setting because of it.

## Services

SmartPI exposes four services in the `vtherm_smartpi` domain.

Each service uses the standard Home Assistant `target:` and accepts Versatile Thermostat climate entities. Targets that are not SmartPI thermostats are ignored, and the call fails with a validation error when none of the targeted entities is a SmartPI thermostat.

### `set_smartpi_learning`

> **Deprecated.** This service will be removed in a future version. To suspend the learning by hand, turn the [disturbance entity](#pausing-the-learning) on (an `input_boolean` works), then off again. Each call logs a warning, and each call that pauses the learning publishes a persistent notification that names the thermostat and points to the disturbance entity (one per thermostat, replaced by the next one). A call that resumes the learning publishes no notification.

Use this service to pause or resume the learning of one SmartPI thermostat. Set the required `learning_enabled` field to `false` to pause learning or `true` to resume it.

While learning is paused, every learning stops and the regulation goes on unchanged (see [Pausing the learning](#pausing-the-learning)). Pausing does not erase the learned parameters. The setting is preserved across Home Assistant restarts and is independent of the disturbance entity.

The current setting is available as `specific_states.smartpi_learning_enabled` on the climate entity and as `live.learning.enabled` in the diagnostic sensor attributes. `live.learning.block_reason` tells why the learning is paused, whatever the cause.

### `reset_smartpi_learning`

Use this when the thermal behavior of the room has significantly changed, for example after insulation work or after changing emitters.

This service clears SmartPI learning and starts it again from a blank state, with the start of the learning set in the configuration (bootstrap by default). A calibration in progress is cancelled.

### `force_smartpi_calibration`

Use this when you want SmartPI to measure the room again with a few measurement pulses near the setpoint: it confirms the response model (dead time and emitter lag) and corrects the heating rate when the measure shows it is clearly off (see [Calibration](#calibration)).

This service is useful when:

- reported dead times seem inconsistent,
- regulation behaves worse than before,
- you want to check the heating rate, the loss coefficient and the emitter lag of the room against the learned model,
- the setpoint of the room rarely changes (a weekly call from an automation).

The call never fails on a SmartPI thermostat: the request is refused while SmartPI is still learning its first model with the bootstrap start, while learning is paused by the service or while the thermostat is off, and ignored while a calibration or a measurement pulse is already running (`live.calibration.last_request` gives the reason). During the learning stage of the direct start the request is not a calibration: it asks for one measurement pulse of the learning (`started: measurement pulse`), which starts when the room is between 0.2 °C over the setpoint and 0.3 °C under it, without the 6 hours gap, counts as a pulse of the learning stage and whose reading joins the readings of the start. Once the readings of the start have kept values and the response model of the mode is published, the stage waits for the learning itself and the request is refused (`refused: learning stage`). Pausing learning cancels a calibration in progress.

### `reset_smartpi_integral`

Use this when the integral term has kept an unsuitable value after an exceptional event.

Typical examples:

- a long heating outage,
- a window left open for a long time,
- any situation where you want to keep the learned model but restart from a neutral integral state.

## Glossary

- **Dead time**: the start of the response, how long after the heat is turned on the room starts to react ([details](#dead-time-and-emitter-lag)).
- **Emitter lag**: the mean arrival time of the heat, the dead time plus the rest of the way the heat takes to reach the room; always at least the dead time.
- **Effective dead time**: a value derived from the two above, the dead time plus half of the rest of the emitter lag (`analysis.control.effective_dead_time_s`); the integral holds last this long.
- **Time constant of the room**: `1/b`, how slowly the room loses its heat to the outdoors (`model.tau_min`, in minutes); a property of the room, not of the emitter.
- **Heating rate `a`**: how fast the room warms per unit of command, in °C per minute at full power (the rate of cooling in COOL).
- **Loss coefficient `b`**: the share of the gap between indoor and outdoor temperature that the room loses per minute.
- **Holding power**: the part of the command that compensates the losses at the setpoint and the outdoor temperature, from the learned `a` and `b`.
