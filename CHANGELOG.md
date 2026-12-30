# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.2.1]

### Regulation

- With hot-water heating, its water-temperature sensor and the heating unavailable entity, the command accounts for the short pauses of the boiler (under 30 minutes, such as a burner lockout after each run). SmartPI measures the share of the time with heat and divides the command by it, and the integral is no longer held in these pauses nor after them. Before, a boiler that heats for a third of the time left the room below the setpoint for hours after a rise. Nothing changes without the entity, without the sensor or without such pauses. A room with an emitter far more powerful than it needs can go slightly further past the setpoint.

### Diagnostics

- `water.heat_time_share` (additive, in `live` and `history`) gives the share of the time with heat by which the command is divided, 1 without short pauses.

## [1.2.0]

### Calibration

- A calibration, requested or automatic, is no longer held back by brief recurring heating cuts such as the lockout of a boiler burner of a few minutes several times an hour. The pulses of a calibration wait for an expected heating cut only when, in the same hours of one of the two previous days, the heating unavailable entity was on for one period of more than 30 minutes or for more than a quarter of those hours. Before, any cut in those hours held them: a requested calibration waited until its 48 hour limit with no pulse and an automatic one was never requested.
- The record of the heating cuts keeps what two days of short cycles need (up to 1024 periods), closes a cut left open by a stop of Home Assistant at its last observation, keeps how far it covers across a restart even with no cut, and counts the observed hours of a previous day it covers only in part.
- A pulse whose dead-time wait is stopped by a heating cut during its full-power step goes on to the rise of the temperature or to its limits, in the learning stage as in a calibration. Before, a short cut right after the start of the step could end it as not armed and still count it.
- The rest of a calibration pulse goes on while the room is 0.3 °C or more past the setpoint, instead of starting a heating step that the next calculation stops; that limit also ends a full-power step while the heat is unavailable.
- When the automatic calibration cannot start because a heating cut is expected during the hours a pulse needs, the calibration notification of the thermostat says so, and that a calibration the user requests also waits while a heating cut is expected in the hours after the request. A calibration that ran out of time without any pulse for that reason says it in its end notification; a cancelled calibration does not.
- The notification at the end of a calibration that is not confirmed starts with what matters to the user: it is not a fault, the regulation goes on, and what a calibration measures. It names why pulses gave no usable measurement (a temperature rise too small for the room sensor, for example), says when SmartPI will not start another calibration by itself, and links to the documentation. A calibration that ran out of time without a pulse because the room stayed more than 0.2 °C past the setpoint says so and advises to set the setpoint close to the room temperature; before, it only counted 0 responses for 0 pulses.

### Regulation

- **Fine valve modulation** (`smart_pi_fine_valve_modulation`), for valve thermostats, disabled by default (an existing valve thermostat keeps one opening per calculation until the option is enabled). Versatile Thermostat sends the valve a whole percent of opening, so on a steep thermostatic valve one step is a large change of heat and a regulation settled between two steps hunts between them. In the stable phase, SmartPI now splits each cycle between the two valve openings that surround its demand, the share at the higher opening following the position of the demand between them; the order alternates from one cycle to the next, so the valve moves about once per cycle by one step and the average heat follows the demand. It takes the Versatile Thermostat opening settings into account, works with the valve linearization on or off, and never acts for an on/off command, outside the stable phase, in OFF, during a heating cut above the setpoint or a Versatile Thermostat safety override. The PI is unchanged and the learning reads the opening actually applied. Turn the option on in the SmartPI settings of the thermostat to use it; off, the valve keeps one opening per calculation. New diagnostics field `live.power.fine_valve_modulation_active`: `true` while the option chooses the opening, in which case `power.next_cycle_percent` is the opening chosen and `power.linear_next_cycle_percent` stays the demand of the regulation.
- With the valve linearization, the Versatile Thermostat minimum and maximum openings of a valve whose range is not 0-100 (0-255 for example) are read in the unit of the valve. Before, they were read as percentages: a maximum opening of 255 raised the `opening_remap` repair although it is the full range, and other values were not compensated or were compensated wrongly, sometimes without any warning. On such a valve with a minimum opening, a maximum opening or an opening threshold set, the openings reached can change, and the learned values adapt to them. Valves with a 0-100 range are unchanged.

### Diagnostics

- `live.calibration.waiting_reason` (additive) gives the reason a calibration in progress waits: `quiet night`, `steady setpoint`, `setpoint history`, `heating cut expected`, `learning blocked` or `pulse start conditions`; `null` otherwise. The Markdown cards show it, and the calibration line of the SmartPI widget of the VTherm dashboard adds it after the step.

### Documentation

- The heating unavailable entity is to be on only while no heat reaches the emitter: a boiler lockout during which the pump keeps circulating hot water should not be mapped as unavailable for that part, since the heat still delivered would be counted as none and bias the learning.
- The best practices advise giving Versatile Thermostat the raw sensor reading, not a smoothed or time-averaged value.

## [1.1.3]

### VTherm dashboard

- The SmartPI screens require the VTherm dashboard 0.4 or later, built with its SDK 0.4 (widget grid of 120 px rows).

### Regulation

- In valve mode the heating cut above the setpoint also acts while the thermostat commands a valve opening, whatever the regulated climate reports. A thermostatic valve that reports idle by its own logic while the valve stays open (Sonoff TRVZB in `over_climate_valve`) left the cut inactive, and the valve stayed open above the setpoint.

### Diagnostics

- During a heating cut (room above the setpoint) the published outdoor temperature (`live.temperature.outdoor`) follows the outdoor sensor. It stayed frozen at its value before the cut, and stayed empty for a cut resumed after a restart or a reload, so the cards showed the learning waiting for an outdoor temperature although the sensor worked. The learning always received the outdoor temperature.

## [1.1.2]

### Hot-water heating

- The integral hold over the effective dead time after the return of the heat (heating unavailable entity back to off) no longer freezes the learning nor drops the learning window in progress. With a burner that runs for less than the effective dead time, every learning window with a pause was dropped at the next return, and `a` stopped learning (`skip: governance (hold)` and `skip: governance (regime_transition)`); the windows now span full on/off cycles of the entity, as intended. The integral hold itself is unchanged.

## [1.1.1]

### Calibration

- A calibration is judged on the response model (dead time and emitter lag), what the a/b learning needs first: it ends with `response confirmed` as soon as two of its pulses confirm each other in the response model, without a further pulse. Before, it ended only when two pulses also agreed on the heating rate, and a calibration that had measured the dead time and the emitter lag could end with `pulses done` and a failure notification. The heating-rate correction keeps its rules and applies at any end but a cancellation when two readings of the heating rate agree; the loss coefficient stays published only.
- The automatic calibration is asked for while the response model of the mode is not confirmed (no two events that agree), after the learning stage, at a quiet night, at most three attempts 20 hours apart (the three days wait after an upgrade is kept). Before, it was asked for after an upgrade or when the learning stage ended without values kept by the start readings: a mode with kept values but no measured response model got none.
- The quiet window of the automatic calibration (and of the learning-stage pulses beyond three) needs darkness over the whole time a pulse needs (six emitter lags, 3 to 6 hours), not only at its start: a pulse started shortly before sunrise had its heating response cut at the sunrise and refused, and spent one of the pulses of the calibration. A requested calibration keeps no timing rule.
- When the automatic calibration cannot start, the calibration notification of the thermostat says so once and suggests requesting a calibration at a moment without sun on the room: after 3 days spent waiting only for a quiet night (time off, blocked or busy not counted), or at once when the home position is unknown.
- The end notification appears only when the response is not confirmed and the user can act: a requested calibration, or an automatic one that SmartPI will not ask for again. It says how many pulses ran, how many heating responses were measured and why the response is not confirmed (too few responses, or responses that do not agree), whether the heating-rate readings agree, the interruptions, that the regulation goes on with its learned values, and what to do (nothing when SmartPI tries again by itself). The advice to keep the setpoint unchanged is given only when a setpoint change interrupted a pulse. A confirmed calibration dismisses the notification, interrupted pulses or not.
- VTherm dashboard: the SmartPI widget shows a calibration in progress during its whole length, between pulses too, and tells an automatic calibration from a requested one; the Regulation page has a Calibration block (last result, response confirmed, responses read, heating-rate readings, pulses, interruptions, automatic status, last calibration).
- `live.calibration` gains `response_confirmed`, `responses_read` and `heating_rate_reading` (additive); `result` uses `response confirmed` for a success (`readings agree` stays for a calibration saved by an earlier version); `automatic_status` uses `waiting: quiet night (response not confirmed)` instead of `waiting: quiet night (first model not measured)`. The `calibration_ended` bus event gains `pulses`, `response_confirmed`, `responses`, `heating_rate`, `outcomes` and `retry`.

### Learning

- A learning stage that keeps values from its start readings but gets no response model (every fit of its heating events rejected, as with a slow underfloor heating in a massive room ) no longer waits for one forever: after 3 days in the mode the response model starts on the emitter lag kept by the readings (dead time assumed as half of it) and the learning windows open on it, so the stage ends. Before, the bootstrap of such a room never ended. Rooms whose response model is published within 3 days are unchanged.
- `learning.start.stage_limit` takes `no response model in 3 days` in that case; `model.response_source` takes `start readings` (with `model.response_confidence` `dead time assumed`) until two events confirm each other.

### Diagnostics

- The SmartPI diagnostics sensor follows a change of the entity id of its thermostat. It stayed on the former entity id and stopped updating until the SmartPI entry was reloaded. Home Assistant changes the entity id of the diagnostics sensor itself in place.

## [1.1.0]

### VTherm dashboard

- SmartPI adds its screens to the VTherm dashboard (`vtherm_dashboard` 0.3 or later) when that integration is installed; without it nothing changes. On the overview of a SmartPI thermostat: a **SmartPI** widget (learning step and its progress, what SmartPI does now, what the learning waits for, with a Resume button when the learning is paused) and a **Heating** widget (heating power, deviation from the setpoint, typical deviation and largest overshoot over 24 hours outside setpoint changes). In the menu of the thermostat, a **Regulation** page: the two widgets, the room model (A, B, time constant, dead time, response time constant), the learning state and its counts of A and B, and 24 hour charts of A and B, of Kp and Ki and of the integral. In the menu of the thermostat and in the general configuration: the SmartPI settings, the switch between the defaults and settings of its own, and the actions (resume the learning when it is paused, start a calibration, reset the learning). Texts in English, French and German.
- The settings saved from the dashboard go through the same validation and the same reload as the options of the integration.

### Valves

- With the valve linearization, SmartPI compensates the opening remap of Versatile Thermostat (opening threshold, min and max openings): the openings of the valve curve stay the openings measured on the valve, and a device that needs a regulation threshold (Sonoff TRVZB, `3%`) keeps the linearization. The `opening_remap` repair is raised only for a remap SmartPI cannot compensate (max closing below `100`, valves of one thermostat with different settings); the repairs raised for a compensated remap disappear at the next start. `live.valve.opening_remap_compensated` (additive) tells when the remap is compensated.

### Diagnostics

- During a guard cut, `temperature.setpoint` is the setpoint of the last calculation, the one `temperature.error` is computed from. It kept the setpoint of before the cut, for example the safety setpoint after a sensor outage, as long as the cut lasted.
- `live.summary`: plain summary for dashboards (`step`, `step_progress_percent`, `activity`, `waiting_for`), derived from the other published blocks. Additive: no existing path changes.

### Requirements

- `vtherm_api` 0.14.1 or later (the requirement declared before, 0.7.0, was already too low for the installed code).

### Hot-water heating

- Before the first heat output factor, while the sensor gives a value, `learning.block_reason` (and `live.summary.waiting_for`) is `waiting for water sample` instead of `water temperature missing`, and only the learning of `a` waits (`skip: waiting for water sample`): `b`, the dead time and the measurement pulses go on. `water temperature missing` now means only that the sensor gives no value; it still pauses every learning.
- The first heat output factor waits for three heating samples taken at least an hour apart (each once the emitter has been commanded on for 5 minutes in a row), and a change of the option converts the learned heating rate at their median, the PI state at the factor in force; removing the option or its sensor converts back at the saved median. The conversion took one reading of the water, which could be standing water cooling down while the boiler was stopped, and left the learned heating rate far too high.
- The heating unavailable entity no longer pauses the learning: while it is on, the learning counts zero delivered power (the windows keep their checks on the command and refer the heating rate to the delivered power averaged over them; a window with the heat unavailable most of the time is skipped, `skip: heating unavailable for most of the window`), and measurement and calibration pulses go on (a full-power step started during the cut measures its dead time from the return of the heat). `learning.block_reason` still shows `heating unavailable`; the integral is held as before. A boiler that cuts every few minutes blocked every window and every pulse.
- An active learning window during which the heating unavailable entity cut the delivery is submitted only once it holds one full on/off cycle of the entity (`active_window_shorter_than_heating_cycle` while it waits): the delivered power averaged over a window shorter than a burner cycle depends on where the window falls in the cycle, and drifted the heating rate in simulation.

### Learning stage

- The measurement pulses of the learning stage beyond the first three no longer wait while a heating cut is expected (the heating unavailable entity was on at the same hours of the previous days): with a burner that cuts every few minutes, a cut was always expected and the learning stage never got its pulses. Calibration pulses still wait.
- A learning stage that has kept no values after 3 days in a mode (its readings never agreed, or too few could be read) stops its measurement pulses and lets the learning windows open without a response model, so that the ordinary learning ends the stage; `learning.start.stage_limit` reads `no values kept in 3 days` meanwhile. Such a stage could last for good. A stage that ends this way is followed by the automatic calibration, as before.
- With a water sensor and the heating unavailable entity: no water sample while the entity is on (the factor in force is held); after the return the first sample restarts the filter and the samples of the next 5 minutes are taken unfiltered, so the factor follows the warming supply, and the learning counts the power of the present water reading. These samples, like those taken during the cut, are not heating samples for the first factor.

### Regulation

- The guard kick re-arms with the same margin as the guard cut: at least 1.5 observed sensor steps above its threshold (0.05 °C minimum). With a 0.1 °C sensor whose reading flickers between two levels around the kick threshold, each drop to the lower level no longer restarts the PWM cycle. Precise sensors (0.01 °C) keep the 0.05 °C margin: their behaviour is unchanged.

### Learning

- Response model, sensor step: the step of the sensor is the smallest change that comes back, no longer the smallest change seen. A single odd change (for example 0.04 °C on a 0.1 °C sensor) made a coarse sensor look fine: a rise of two levels then passed the minimum rise and was fitted. The pulses read the same step.
- Response model: a fit whose dead time and response time constant both sit on the lower bounds of the grid (faster than the sensor can tell, the usual end of a small rise on a coarse sensor) is kept but confirms no other event (`accepted, faster than the sensor can tell: confirms no other event`). Two such events agreed with each other, made the model `measured` and replaced the values carried over by an upgrade, which also stopped the automatic calibration.
- Response model: while the values carried over by an upgrade stand, a calibration event confirms no other event unless its residual is at most half the residual of those values on its window (`accepted, not clearer than the values in force: does not replace them`). The pulses of a calibration skip the outlier rule; two of them that fitted their windows barely better than the values in force replaced them.
- Response model: the published response time constant is at least 60 s (half the emitter lag below 120 s). It could be 0 when the median dead time of the events that tell it apart reached the median emitter lag.
- Direct start: power left from the command before a measurement pulse, seen during the pulse's rest, no longer opens a reading of its own. Such a short burst gave an absurd heating rate that disagreed with the real reading of the pulse, so no starting values were kept and the measurement pulses went on. The heating step of a pulse always starts its own measurement event.
- Measurement pulses: a gap without delivered power inside the heating step of a pulse (the heating unavailable entity on) no longer cuts its measurement event in two: one pulse gives one event.

### Diagnostics sensor

- Adding settings of its own to a thermostat that used the SmartPI defaults, while Home Assistant runs, no longer leaves its diagnostics sensor unavailable with a "does not generate unique IDs" error: the defaults entry hands the sensor over to the thermostat entry.

### Services

- The `set_smartpi_learning` service is deprecated and will be removed in a future version: the disturbance entity suspends the learning (an `input_boolean` turned on by hand works). It still works and logs a warning at each call; its description in Home Assistant says it is deprecated. Each call that pauses the learning also publishes a persistent notification that names the thermostat and points to the disturbance entity (one per thermostat, replaced by the next call); a call that resumes the learning publishes none.

## [1.0.2]

### Room model

- The room history and the room model are an experimental option, **Room model (experimental)** (`smart_pi_room_model`), off by default for every thermostat, new or existing. While it is off, neither is built, no store is opened for them, no identification job runs and `live.room_model` is absent from the diagnostics (the Equinox room model tab has nothing to show). The regulation is unchanged: the room model is observation only. The room data already stored by an earlier version stays on disk untouched and is reloaded if the option is turned on again. A restart is bridged with the option off like with it on.

### Learning

- Loss coefficient `b`: in a passive episode (from a heater stop to the next start), the mean of the first two accepted windows is a reference; a later window more than 25 % below it, and the following windows of the episode, are skipped (`skip: b low late in passive period`). Late in a long cooling the walls and the neighbouring rooms give heat back to the air and bias `b` low; in a slow room with episodes of 4 to 8 hours the simulated error of `b` fell from about 25 % to about 4 %. Higher windows are never skipped, and the rule applies at every learning stage. The open episode is saved with the learning state and survives a restart that is resumed; after a restart that is not resumed, the passive period that follows takes no `b` window until the next heater stop (`skip: b passive period not observed`). New `learning.last_reason` values (and in `analysis.learning.window_outcomes_24h.b`): `skip: b low late in passive period`, `skip: b passive period not observed`.
- Response model: the events of a pulse the user asked for (a calibration requested through the service, or the pulse the service starts in the learning stage of the direct start) are used whatever the daylight, and their window is no longer cut at the sunrise: a calibration run during the day can measure the dead time and the response time constant. The user who triggers it vouches that nothing disturbs the room. The pulses of an automatic calibration, which waits for the night, and the other events keep the daylight rule. `analysis.learning.response_model.last.daytime` is `false` for such an event.
- The saved learning state keeps the time window of each `a` measurement (start and end, wall-clock time), as it does for `b`, so that a saved state shows when its measurements were taken. Nothing in the regulation or the learning reads them; states saved before load unchanged.

### Fixes

- A saved learning state whose `a`, `b` or learning counters are missing, empty or not numbers no longer makes the whole load fail: the value falls back to its default, and a published `a` or `b` comes back from its own measurement history.

## [1.0.1]

### Regulation

- Deadband: new option **Proportional term in the deadband**, off by default. When on, the proportional branch acts inside the deadband on the square root of the integral speed set there (half of it at the default 25 %), continuous with the full proportional branch at the edge. With the integral alone, a settled room can swing slowly from one edge of the deadband to the other over hours; the proportional share damps that swing, at the cost of more valve moves. Off, the regulation is unchanged. New published field `analysis.control.deadband_proportional`; new values of `feedforward.deadband_p_mode`: `deadband_reduced`, `deadzone_reduced`.

### Learning

- Direct start: once three measurement pulses of a mode are done, further pulses may follow while the learning stage lasts, until values are kept in the mode and its response model is published, one per 20 hours at most and, when the home position is known, in the quiet window (the two days of observation are not required). They stop when both hold or the learning stage ends.
- Calibration service during the learning stage of the direct start: instead of being refused, the request starts one measurement pulse of the learning (`live.calibration.last_request`: `started: measurement pulse`), without the 6 hours gap, in the start window of a calibration pulse; it counts as a pulse of the learning stage and its reading joins the readings of the start. With the bootstrap start the request is still refused, as it is with the direct start once values are kept in the mode and its response model is published (`refused: learning stage`). A request while a pulse is in progress is ignored.
- Automatic calibration: a mode whose learning stage ended with no values kept by the start readings, with either start, asks for a calibration at the first quiet window with two days of observation (no 3 days wait; at most 3 attempts 20 hours apart, none without a home position), until a calibration of the mode ends on two agreeing readings. New `live.calibration.automatic_status` value `waiting: quiet night (first model not measured)`.

### Fixes

- Direct start: no measurement pulse starts in the first 10 minutes after a restart of Home Assistant or a reload of the integration. The first temperatures after a restart can be out of date, and a pulse started on them used to rest for 45 minutes with the room already over the setpoint.
- Direct start: a measurement pulse that ends before it has heated (cut short during its rest by a restart, a stop, a setpoint or mode change, or ending with the room already 0.3 °C or more over the setpoint) no longer counts as one of the three pulses of its mode, is not counted in `learning.start.pulses_done`, and the next pulse may start at once instead of waiting for the gap.
- Diagnostics: during the bootstrap hysteresis or a measurement pulse, `temperature.integral_mode` no longer keeps `I:FREEZE(missing_sensor)` (or the mode of an earlier stop) once the indoor temperature is back, and `diagnose` no longer reports the indoor temperature as missing. The command was not affected.

## [1.0.0]

Changes since 0.6.7. Configurations and states saved by 0.6.x load as they are: the learned heating rate, loss coefficient and dead time are kept.

### Regulation

- Anticipation (heating and cooling): the proportional and integral errors read the measured temperature plus the distance the room is about to travel before a command takes effect (slope of the temperature times the emitter lag, at most 1 °C, faded in near the setpoint; inside the deadband it is kept until it dies out). It is the one mechanism of the approach to the setpoint: the setpoint trajectory (late braking) and its options "Setpoint filter" and "Release tau factor" are removed, and the proportional branch works on the raw setpoint. The slope is read over a window equal to the emitter lag, between 10 and 30 minutes, and only from the restart after a stop of the heating (window, power shedding, off, heating unavailable), so that the fall of the room during the stop is not anticipated. The overshoot of slow emitters is reduced; rooms with a long emitter lag may overshoot slightly more after a large step.
- The anticipation horizon is the emitter lag of the response model of the mode (dead time plus response time constant); without a published model, the emitter lag kept from the measurement pulses, else the dead time after a start.
- Integral holds (after a heater start, after a window or power-shedding resume, after a heating unavailable period) last the effective dead time of the response model (dead time plus half the response time constant); the heating near band reads the same model. The gains keep the dead time measured after a start.
- Feed-forward: the holding power learned as `b / a` is the only feed-forward. The "Use FF3" option, the slow feed-forward trim, the thermal twin and its time-to-setpoint estimate are removed.
- Restarts: a restart of up to 10 minutes in the same mode, with SmartPI in control before and after, is bridged: the command, the measurements in progress, the learning windows and a running heating cut above the setpoint resume. While the indoor temperature is missing after a restart the command of before the stop is kept, up to 10 minutes after the stop.
- Hot-water heating: a per-thermostat option for hot-water radiators or a heated floor. With a water-temperature sensor (any supply whose temperature varies: a heating curve, or a boiler or tank kept at a fixed temperature whose water can drop), SmartPI divides its command by the share of the reference power the emitter delivers at the measured water temperature (reference 75 °C for radiators, 45 °C for a heated floor) and learns the room in that reference power; the learning of `a` is skipped while the water is too cold or the factor is at its limits, and the whole learning pauses while the sensor gives no value. Without a sensor (heating curve only), the outdoor feed-forward is off. No effect in cooling. Changing the option on a thermostat that has learned converts the learned state instead of resetting it. Requires Home Assistant 2026.11 or later.
- Valve linearization: the curve is set by two openings a user can find on the radiator, the **last cold opening** (largest opening at which the radiator stays cold, default 7 %) and the **hot radiator opening** (opening from which the radiator is hot over its whole surface, default 15 %), plus the optional **maximum valve opening**. The demand at the knee is no longer a setting: SmartPI spreads 0-90 % of its demand in a straight line between the two openings and the last 10 % up to the maximum opening.
- Deadband: the integral keeps running inside the deadband at a share of its normal speed, in both directions, so that a small excess or lack of holding power no longer keeps a settled room at a steady offset on one side of the setpoint. New setting **Integral speed in the deadband**: 0, 25 (default), 50, 75 or 100 %; 0 % keeps the integral frozen as before. In simulation, 25 % halves the mean offset of a settled room and moves a valve less often, without changing the overshoot, the rise or the learning; on a valve with coarse steps the room swings slowly across the deadband instead of staying at an offset. The option "Allow damped P near deadband edge" is removed: the proportional term is 0 inside the deadband.

### Learning

- Response model: per mode, SmartPI fits a dead time and a response time constant of the emitter on whole measurement events (measurement pulses, bootstrap phases, calibration pulses, comfort returns of the regulation after a rest). With the home position set in Home Assistant, events in darkness are preferred. A dead time fitted at 0 (shorter than the fit can resolve) is not taken as measured: the model splits its emitter lag in halves, as when the dead time cannot be told apart. An event far from the model in force (more than twice or less than half its emitter lag) waits for a second event that confirms it.
- Learning of the heating rate `a` and the loss coefficient `b`: the windows open one emitter lag after a power step or a cut, and the power the emitter still delivers is counted in both. The stored measurements are recomputed when `a`, `b` or the response model change. The outlier filter keeps a minimum width of 2 % of its median.
- Start of the learning: a new option chooses how a blank thermostat learns its room. **Bootstrap** (default) runs hysteresis cycles at full power until the model is learned. **Direct start** regulates with the PI from the first minute and measures the room with at most three light pulses near the setpoint; it needs daily scheduled setpoint changes and works best with a 0.01 °C sensor. Existing configurations keep the bootstrap. The bootstrap phases also give starting values for `a` and `b`.
- Heating and cooling: a thermostat that switches between heating and cooling keeps what it learned for each mode (rate, dead time, response model); the loss coefficient is shared.
- Pausing the learning: the pause stops every learning while the regulation goes on. Two optional entities per thermostat: a **disturbance** entity (guests, fireplace, sun) pauses the learning while it is on; a **heating unavailable** entity (boiler off, hot-water priority, defrost) pauses it and holds the integral, which resumes after the effective dead time once the entity is off.
- Calibration on request (`force_smartpi_calibration`): at most three measurement pulses near the setpoint, sized from the response model, instead of a deep excursion below and above the setpoint. A heating rate more than 30 % off is corrected only when the learning has no measure of its own yet, or when at least 3 of its own recent measures confirm the reading; then nothing the learning measured is erased: before its first publication the reading stands in, afterwards the learning accepts the measures of the new level and moves to it as they arrive. A reading the learning does not confirm is only published (`calibration.heating_rate_decision`). The loss coefficient is read and published only; the step of the holding power is moved into the integral. The request is refused while the first model is being learned, while the learning is paused by the service or while the thermostat is off, with no minimum interval since the last calibration. The disturbance and heating unavailable entities postpone a calibration instead of cancelling it: its pulses wait for the entity to be off and go on within the 48 hours; a pulse cut short by them or by a stop of the thermostat does not count among its three. A new calibration keeps the readings of the previous ones that found no partner (the last two of the mode, less than 7 days old), so that two calibrations on two days can agree. A request during an automatic calibration takes it over: its pulses and readings are kept and it no longer waits for a quiet night.
- Automatic calibration timing: A thermostat upgraded from 0.6.x whose response model of the heating or cooling mode still holds only the values carried over asks for one calibration by itself after 3 days, at a quiet window (dark at the home position, setpoint and mode unchanged for an hour, no setpoint change in the same hours of the two previous days), at most 3 times per mode and 20 hours apart; the pulses of the direct start have no timing rule, and those of a calibration you request only wait while a heating cut is expected (the heating unavailable entity was on in the same hours of one of the two previous days, as with a boiler on fixed hours). Every calibration records its interrupted pulses, fires a `calibration_ended` event (`result`, `automatic`, `interruptions`) and, when its readings did not agree or a pulse was interrupted, creates a persistent notification with advice (a clean success dismisses it). New diagnostics: `calibration.automatic`, `calibration.interruptions`, `calibration.automatic_status`.
- Removed learning: the dead time after a stop, the heating balance, the response-lag estimator and the emitter lag learning of the room model (`T_ar`); the response model replaces them.

### Room model (observation)

- SmartPI identifies a model of the room (air, walls, emitter), follows its state and publishes forecasts and their errors in `room_model`, with a daily heat balance. It only uses quiet periods (no sun, constant setpoint, valid data), found from the home position; nothing has to be declared. It never changes the command (`room_model.used_by_regulation` is `false`).
- Requirements: `numpy` and `scipy` are installed with the integration.

### Diagnostics

- Added: the response model (`model.dead_time_s`, `response_time_constant_s`, `response_source`, `response_confidence`, `analysis.learning.response_model`), the anticipation (`analysis.control.anticipation_c`, `anticipation_horizon_s`, `anticipation_horizon_source`, `temperature.anticipated`), the effective dead time and the gain delay (`analysis.control.effective_dead_time_s`, `gain_delay_s`, `gain_delay_source`, `gain_closed_loop_time_s`), `learning.start`, `learning.block_reason`, the calibration by pulses (`calibration.*`), `control.last_restart` and `room_model`.
- Removed: `setpoint.filtered_setpoint` and the trajectory fields, `analysis.trajectory`, `feedforward.fftrim`, `analysis.twin`, the FF2 and FF3 fields, `autocalib` and the `smartpi_autocalib_*` events, `calibration.retry_count`, the dead time after a stop (`model.deadtime_cool_*` in heating, `model.deadtime_heat_*` in cooling), `analysis.learning.heating_balance` and `analysis.learning.response_lag`.
- Changed values: during a heating cut above the setpoint `control.mode` is `heating cut above the setpoint` and the published errors follow the room; with the direct start, before the first model, the sensor state is `learning_pulses`, `control.phase` `Learning` and `learning.stage` `measurement pulses`.
- Documentation and cards: two names only, dead time and emitter lag, with a glossary; the Markdown cards show the response model.
- Added to the recorded `history` block: `temperature.setpoint`, `temperature.outdoor`, `temperature.integral_mode`, `power.p_percent`, `power.i_percent`, `control.phase`, `control.anticipation_horizon_s`, `governance.regime`, `learning.stage`, `learning.block_reason`, `learning.last_reason`, `model.dead_time_s`, `model.response_time_constant_s`, `calibration.state`, `water.water_temperature` and `water.heat_output_factor`, so that a first diagnosis does not need the debug mode.
- Added to `live`: `power.p_percent`, `power.i_percent` (the proportional and integral terms of the controller) and `temperature.setpoint` (the setpoint the regulation uses).
- Added `analysis.control.deadband_integral_percent` and the integral mode `I:RUN(deadband)`; the proportional modes `deadband_quiet`, `deadband_edge` and `deadband_edge_pending` of `feedforward.deadband_p_mode` are removed with the option.
- Assistant tools: read-only tools for Home Assistant's LLM API, for the SmartPI thermostats exposed to Assist (also served by the Home Assistant MCP server): `vtherm_smartpi__list_thermostats`, `get_status`, `get_history` (the recorded `history` projected on a preset or fields, paginated, at most 14 days), `explain_command` (what moved each jump of the command, at most 48 hours), `diagnose` (findings with an English message) and `get_guide` (a guide to the published values, the findings and troubleshooting, installed with SmartPI). The instructions given to the assistant are in English and it answers in the user's language. They change nothing.
- Added with the hot-water heating option: the block `water` (`mode`, `emitter`, `water_temperature`, `heat_output_factor`, `water_too_cold`), the learning reasons `skip: water too cold` and `skip: water output limited`, the block reason `water temperature missing` and the feed-forward reason `no water sensor`.

### Fixes

- Valve settings of Versatile Thermostat: an ignored repair stays ignored. SmartPI no longer deletes its valve repairs when a thermostat or SmartPI entry reloads or while the valve mode is not yet known (Home Assistant forgets the dismissal of a deleted repair); the repairs of removed thermostats are deleted once at startup. The valve check runs again when Versatile Thermostat reports its cycle scheduler, and at the first calculation if it has not run yet, so `live.valve` is no longer null until a reload.
- The regulation threshold and regulation minimum period of Versatile Thermostat are no longer Home Assistant repairs: they stay in `live.valve.issues` (`dpercent_filter`, `period_filter`) and in the assistant tools. Only the opening remap with valve linearization remains a repair. Leftover repairs of the two removed ones are deleted at startup.
- The learned state is no longer lost when the thermostat is reloaded while Home Assistant starts. A thermostat removed before it had read its saved data (for example a reload requested by another integration at startup) used to replace the saved data with its default values. Nothing is written before the saved data has been read, nothing is written after the thermostat is removed, and a removed thermostat no longer finishes its startup.

### Upgrade from 0.6.x

- Every thermostat takes the integral speed of 25 % in the deadband; set 0 % to keep the frozen integral of 0.6.x. The setting "Allow damped P near deadband edge" is ignored.
- Valve curves keep their saved minimum, knee and maximum openings, read as the last cold opening, the hot radiator opening and the maximum valve opening; a saved demand at the knee is ignored and the knee is at 90 % of the demand.
- The response model starts from the saved dead time and emitter lag (`previous version`, provisional) until two measured events agree: a single event does not replace them.
- A thermostat updated during its bootstrap with enough heating-rate measurements publishes its heating rate at once and regulates; a calibration in progress is not resumed; the first restart after the update is not bridged.

## [0.6.7]

- Calibration: whether a calibration can be completed is decided from the
  measured outdoor temperature only, no longer from the thermal twin. A
  passive phase can only bring the room toward the outdoor temperature, so the
  cycle ends as unreachable when the outdoor temperature is within 0.5 degC of
  (or beyond) the passive threshold to come: the cool-down threshold, or the
  target for the final cool-down (the mirror in cooling). The twin's
  equilibrium can no longer cancel a calibration meant to repair it. Nothing
  is judged while the outdoor temperature is unknown.

## [0.6.6]

- Bootstrap: the initial learning ends sooner when the response lag of the
  emitter cannot be measured. It then stops waiting after 4 heating phases
  instead of 7, with the same heating rate `a` as before. In rooms that heat
  once or twice a day (mild weather, well-insulated rooms, setpoint schedules),
  this shortens the bootstrap by one to two days.
- Bootstrap: heating phases are counted, not on/off switches. Heating runs
  separated by less than 10 minutes without heating count as one phase, so a
  burst of short interruptions no longer ends the bootstrap early.
- Restart during the bootstrap: when the temperature sensor is not yet
  available right after a Home Assistant restart, the heating phase in progress
  resumes once the temperature is back (within 10 minutes), instead of being
  cut until the room cools down to the lower threshold.
- Diagnostics: `learning.bootstrap_status` reads `heating phases K/4` while it
  waits for the response lag, and `analysis.learning.response_lag.episodes`
  counts heating phases.
- Regulation: after a setpoint increase or a resume, the room no longer
  lingers below the setpoint after the rise. The integral now works during the
  whole recovery, so the remaining gap usually closes within half an hour
  instead of one to three hours. The integral hold during the heating dead time after a window
  or power-shedding resume, the anti-windup and the overheat cut are unchanged.
- Slow emitters (floor heating, heavy radiators) may overshoot the setpoint
  more after a large setpoint increase, and rooms with slow emitters may see
  more overheat cuts, until a tuning dedicated to slow emitters arrives.
- Diagnostics: `integral_guard_source` and `integral_guard_mode` are removed,
  and the integral modes `I:GUARD(...)` and `I:GUARD_UNWIND(...)` no longer
  appear.

## [0.6.5]

- Regulation: the slow feed-forward correction is now also learned when the
  room stays in the border of the deadband (for example 0.04 °C above the
  setpoint). Before, it was never applied there and the integral stayed large;
  now the integral moves into the correction without changing the command.

## [0.6.4]

- Regulation: the heating dead time no longer shrinks after a start in a room
  that was warming slightly before the heater started, or when the course
  before the start is too short to judge. Such a measurement is ignored when
  it is shorter than the current dead time and kept when it is at least as
  long.

## [0.6.3]

- Regulation: the heating dead time no longer shrinks in a room that is
  already warming when the heater starts, for example when people get up. The
  rise was measured from the start level, so the room's own warming was taken
  for the heater's response, and the dead time and then the gains drifted
  (shorter dead time, stronger gains). The response is now measured against the
  course the temperature followed before the start. When that course is too
  steep or too irregular to tell the heating apart, the measurement is dropped
  and the previous dead time is kept. A room that is flat or cooling before the
  start is measured as before.

## [0.6.2]

- Regulation: a room no longer stays below the setpoint for good after a
  setpoint increase or a power-shedding, window or OFF resume. When the
  proportional and feed-forward action settle short of the setpoint, the
  integral was held until the room came within 0.1 °C, which it never did. A
  recovery that stays stalled now releases the integral, which then closes the
  gap at a reduced rate to avoid overshooting. Frequent power shedding no longer
  restarts the stall detection at each resume.
- Regulation: a restart no longer causes a dip followed by an overshoot while
  the feed-forward is still warming up. The feed-forward restarted from zero
  while the integral was restored, so part of the heating need went missing
  for half an hour. The feed-forward now comes back at the level it had before
  the restart.
- Diagnostics: the recorded history also keeps the integral state
  (`temperature.integral_error`) and the gains (`control.kp`, `control.ki`),
  so their evolution can be charted.
- Regulation: a room whose integral carries more than the heat need no longer
  cycles for hours between the overheat cut and the restart. During the cut
  the integral now follows the forced zero output at the pace of the power the
  PI still requests, instead of the small overshoot, so the surplus is gone
  within a few cuts. The heating need left after a setpoint decrease is still
  kept.

## [0.6.1]

- Regulation: a room no longer cycles between the overheat cut and the
  restart. During the cut the integral now sees the overshoot and comes back
  down while the PI still asks for power, as long as it alone holds the room
  above the cut threshold. The heating need left after a setpoint decrease is
  kept.
- Calibration: a cool-down is no longer stopped as unreachable on an absurd
  equilibrium. With the heating off, the twin's disturbance estimate is a
  leftover from the last heating; the passive phase is now judged on the more
  favourable of that equilibrium and the outdoor temperature, and a heating
  phase waits until the estimate is fresh again.

## [0.6.0]

- Calibration: with a sensor flickering between two values, the heating deadtime is no longer measured as zero. The calibration now detects the room
  response on the filtered temperature, as the regulation does.
- Learning: `b` is learned again while the heating stays off after a setpoint
  decrease. When the heating was running at the time of the decrease, the
  overheat guard held it off for the whole fall to the new setpoint, often the
  whole night, and SmartPI learned nothing during that time.
- Versatile Thermostat: a thermostat no longer stops with "Unknown
  proportional function: smartpi" after its options are saved or its entry is
  reloaded. SmartPI registers itself again each time Versatile Thermostat
  rebuilds its API, instead of only at Home Assistant start.
- Initial learning: after a restart, SmartPI no longer switches briefly to a
  partial power while it waits for the response delay.
- Initial learning: a short restart (up to 10 minutes) keeps the heating on or
  off as it was, and no longer loses the heating phase in progress.
- Initial learning: `b` is published after 5 cooling phases instead of 8, and
  `a` after 5 heating measurements instead of 6, or 4 when they agree closely.
  Both are the median of their measurements, and an odd count resists as many
  wrong measurements as the next even one.
- Initial learning: the heating runs between the two hysteresis thresholds as
  configured. The near-setpoint guards (cut above the setpoint, restart below
  it) no longer act during this phase: the cut stopped the heating well before
  the configured stop threshold and interrupted the learning.
- Initial learning: with a slow emitter such as floor heating, the delay
  before the room cools after the heating stops is measured even when the
  temperature keeps rising and plateaus for several hours (up to 12 h instead
  of 4 h). Such installations could stay in the initial learning forever.
- Learning: the heat-loss coefficient (`b`) learned during regulation is no
  longer underestimated after the heating stops. An emitter keeps giving off
  heat for a while after a stop; SmartPI now waits for the longer of 1.5 times
  the measured cooling delay and three response delays before measuring the
  cooling, even when the response delay is unknown. With floor heating, fewer
  `b` measurements are taken in regulation.
- Learning: more accurate heating gain (`a`), especially with slow emitters
  (radiators, floor heating) and slow or coarse sensors. SmartPI measures
  how long the installation takes to respond after the heating starts, ignores
  the start of each heating phase until the room has really started warming,
  and accounts for the heat actually delivered. In return, the initial learning
  can take a few hours longer in slow rooms.
- Learning: the heat-loss coefficient (`b`) is no longer distorted by a sensor
  flickering between two values.
- Learning: `a` is corrected automatically when `b` is refined.
- Learning: a heating measurement lasts at least one PWM cycle, or half a
  heating phase during the initial learning, so that a short measurement made
  steeper by sensor noise is no longer kept.
- Regulation: after a heat loss (window, cold evening), the room no longer
  stays stuck below the setpoint for hours when the model is off; once the
  recovery stops progressing, the integral can close the remaining gap.
- Regulation: the integral term corrects lasting errors (sun, weather,
  model error) in a few hours instead of several days.
- Regulation: less overshoot after a setpoint change: the correction already
  learned by the integral term is no longer discarded at each setpoint change.
- Regulation: with a noisy sensor, the overheat guard no longer switches the
  heating off and on at every reading near its threshold. It now releases
  1.5 sensor steps below its threshold, and the room is still observed while it
  holds the heating off. Before, a reading flickering between two values could
  restart the PWM cycle about once a minute and keep the regulation frozen most
  of the time.
- Regulation: with a sensor of 0.1 °C or coarser, the temperature no longer
  stays stuck one step away from the setpoint.
- Diagnostics: `bootstrap_status` shows when the learning waits for the
  response delay; `response_lag` shows the heating phases counted.
- Diagnostics: `analysis.deadtime` shows the outcome of the last delay
  measurement (detected, timed out, aborted) and the age of the one in
  progress.
- Diagnostics: `analysis.learning.response_lag` shows the measured response
  delay of the installation.
- Documentation: recommended PWM cycle duration by installation type and
  temperature sensor.

## [0.5.1]

- Learning: a learning window closed without a robust slope (coarse sensor of
  0.2 °C, or a sensor publishing only a few times per hour) is no longer lost.
  The integral heat balance between its first and last raw temperature steps
  is pooled with the following windows of the same kind, and the pool is
  submitted to the `a` or `b` estimator once its quantisation-bounded relative
  uncertainty is at most 25 %. Since 0.5.0 the learning slopes use the raw
  measurements, and such sensors could stay in the bootstrap phase without
  ever learning `a`. Noisy fine sensors keep the slope-based learning only.
- Diagnostics: `analysis.learning.window_outcomes_24h` lists the most frequent
  learning window outcomes of the last 24 hours for `a` and `b`, and
  `analysis.learning.balance_pool` the pending pooled segments and the sensor
  step used for their uncertainty.
- Documentation: recommended bootstrap hysteresis thresholds by sensor
  resolution and publication rate.

## [0.5.0]

- Compatibility: SmartPI requires Versatile Thermostat 10.6.2 or later. An
  older or unverifiable version prevents SmartPI from loading and displays a
  persistent Home Assistant notification with update instructions.
- Learning: the indoor temperature history used for the learning slopes and
  the dead-time detection keeps the last 300 minutes of samples, within a cap
  of 1800 samples (full coverage while samples arrive on average at most every
  10 s). With a sensor reporting more than once a minute, a long
  learning window used only its last samples (about 75 minutes at one report
  every 15 s) while its start temperature referred to the whole window.
- Dead time: the published `deadtime_heat_s` / `deadtime_cool_s` are the median
  of the last 6 detections of each channel instead of their mean, so a single
  aberrant detection (for example a response already under way at the power
  step) does not shift the learning windows and the gains. The value is
  recomputed from the stored detections at startup.
- Heating guard cut: the output is forced to 0 as soon as the measured
  temperature exceeds `setpoint + near_band_above` while the heater is active,
  without waiting for the filtered error to be inside the near-band, which
  limits slow overshoots after setpoint steps. The guard cut, the guard kick
  and the automatic near-band sizing act in heating mode only (documented).
- Diagnostics: the five `feedforward.fftrim.last_result` fields `admissible`, `mean_ki`,
  `transfer_eligible`, `transfer_reason` and `transfer_quality` are removed from the
  published diagnostics (no consumer; `admissible` was always `true`). The transfer
  reason and quality stay available under `feedforward.fftrim.transfer`.
- Diagnostics: the effective integral time `Ti = Kp / Ki` of the applied gains is
  published in minutes as `control.ti_min` (`None` when `Ki` is not positive)
  and shown in the diagnostic cards.
- Automatic calibration: a calibration is judged on the parameters that
  triggered it (`a`, `b`, dead times; a manual request on the dead times), `b`
  is only monitored when the indoor-outdoor gradient and the outdoor
  temperature allow it to be learned (which stops the repeated calibrations in
  mild weather), and a failed attempt is retried after the documented 6 hours
  instead of 24 hours (`autocalib.next_check_ts` and `autocalib.last_trigger_ts`
  report the real times). A calibration whose threshold the thermal twin cannot
  reach (warm outdoors, undersized emitter) stops at once with the event
  `smartpi_autocalib_unreachable`, uses no retry and waits 24 hours, instead of
  running until the 10-hour timeout. A threshold the measured temperature has
  already reached always moves the calibration on, and an active phase is
  judged at the power allowed by `max_on_percent`.
- The HEAT setpoint landing command cap applied after the PI is removed: the
  PI output is no longer capped near the target. The late-braking
  setpoint trajectory remains on the P branch and ends through its own
  completion (release near the target with a bumpless P step, target reached,
  or setpoint change). ON/`a` learning is no longer blocked while a setpoint
  trajectory runs; only the setpoint-change observation is rejected.
  Diagnostics removed: `live.setpoint.landing_active`, `landing_reason`,
  `landing_u_cap`, `landing_coast_required` and the `live.analysis.landing`
  block (`setpoint_for_p_cap`, `predicted_temperature`, `predicted_rise`,
  `target_margin`, `release_allowed`, `time_to_target_min`,
  `release_blocked_by_slope`, `command_before_cap`, `command_after_cap`); the
  Recorder `history` series are unchanged (`schema_version` stays 2).
  Effect on the B4 bench: switch landings practically unchanged; with valve
  position retention (`dpercent` 10) landings overshoot 0.05 to 0.25 °C more
  on some setpoint steps, while the landing cap was worse on as many other
  rows.
- Outdoor sensor without a value: SmartPI keeps using the last valid outdoor
  temperature for the feed-forward, the setpoint model and the near band, with
  no age limit, and the integral keeps integrating; gains, learning and the FF
  trim stay frozen (`DEGRADED` regime). Until a first outdoor temperature has
  been received, the feed-forward and the FF trim are zero and the integral is
  held (`governance_sensor_invalid`). Effect: much smaller error while the
  outdoor sensor is out (error integral over the outage about 4 times smaller
  on the dropout bench).
- The integration step after a gap between two calculations is capped at one
  cycle. Before, a gap up to ten cycles was integrated in full and a longer one
  counted for one cycle.
- Periodic FF-trim windows are no longer invalidated by the near-band gain
  taper, periodic proposals survive a saturation freeze, and the trim waits for
  the end of the feed-forward warmup (`ff2_freeze_reason` `ff_warmup`). Effect:
  the periodic trim is admitted and applied far more often.
- A regime transition no longer holds the integrator; gains and learning stay
  frozen. The integral is held only in the deadband hysteresis shell and in the
  `DEGRADED` regime until a first outdoor temperature has been received.
  Effect: smaller steady error after setpoint or regime
  changes, and the FF trim learns more often.
- Anti-windup works per tick on the applicable limit (`max_on_percent`) and
  only drains the accumulated integral; the end-of-cycle tracking is
  removed. Effect: no steady offset below the setpoint when Versatile
  Thermostat holds back valve positions (`dpercent`), with possibly more
  overshoot in that configuration. The `aw_du` diagnostic is the correction of
  the last tick.
- In valve mode with linearization, `max_on_percent` limits the valve opening
  sent to Versatile Thermostat, as Versatile Thermostat does: SmartPI caps its
  linear demand at the curve inverse of `max_on_percent`. Before, the cap applied
  to the linear demand gave a much smaller opening (13 % instead of 60 % for
  `max_on_percent` 0.6 with the default curve). Switch mode and valves without
  linearization are unchanged.
- SmartPI attributes each applied command to its request through the
  applied-command receipts of Versatile Thermostat (`vtherm_api` 0.7.0 or later).
  The feed-forward trim and the bumpless transfer require a Versatile Thermostat
  release whose cycle scheduler emits these receipts. With an older Versatile
  Thermostat, a warning is logged and PI regulation is unchanged, but the
  periodic trim and the bumpless transfer stay inactive and the stationary trim
  uses the sampled feed-forward. In valve mode, a trim window that overlaps a
  valve update without a published opening is rejected.
- In valve mode, commands are attributed to their SmartPI request, so the
  feed-forward trim and the bumpless transfer work with valves. A valve opening
  held back by Versatile Thermostat (regulation threshold or minimum period) or
  set by its deferred update is not attributed to SmartPI.
- `feedforward.fftrim.command_ownership` diagnostics report the receipts:
  `receipts_supported`, `kind`, `alterations` and `rejection_counts` replace
  `projected_power`, `projected_on_time_sec`, `projected_off_time_sec`,
  `expected_actuator_power`, `scheduler_realized_power` and `actuator_power_delta`;
  `power_delta` is the applied minus the requested power.
- Fix AutoCalib event payloads: `entity_id` now carries the climate entity id
  (fixing the "Invalid entity ID" recorder warning) and the thermostat name is
  in `name`. Automations that read the name from `entity_id` must read `name`.
- Turning the thermostat OFF during the PWM off phase now cancels the running cycle.
- In Versatile Thermostat safety mode the safety default power is applied instead of
  the SmartPI command, and those cycles are not used as SmartPI-owned commands.
- An options change reloads only the affected thermostats, once. Disabled SmartPI
  entries are ignored (thermostats fall back to the enabled defaults entry or to
  built-in defaults), and the defaults entry can be recreated after deletion.
  SmartPI services stay registered when a plugin entry is reloaded.
- Changing between HEAT and COOL across a restart now resets the integral learned
  on the other mode, and skipped ticks (missing sensor, guard cut) no longer
  integrate the error over the skipped period.
- SmartPI state is written at most every five minutes (and on shutdown, service
  calls and removal) instead of on every control pass.
- Restart now restores the temperature histories and the calibration timeout;
  dead time detection in progress is not resumed.
- Learning slopes are computed on raw temperature measurements instead of the
  filtered temperature, which avoids biased early slow slopes.
- The `a` and `b` drift detectors number their candidates separately, so a genuine
  drift on one channel is no longer blocked by measurements of the other.
- SmartPI services use the standard entity target (Versatile Thermostat climates
  only) and raise a validation error when no SmartPI thermostat matches.
- COOL uses the passive (rise) dead time for setpoint braking and the thermal
  twin power-off delay.
- COOL bootstrap hysteresis mirrors HEAT: cooling starts at setpoint + on
  threshold and stops at setpoint - off threshold.
- A setpoint change during a cycle is flagged in command ownership, and the
  feed-forward trim refuses a bumpless transfer for that cycle.
- `calibration.retry_count` now publishes the AutoCalib retry counter, and
  `analysis.feedforward.reason` no longer reports `ff_ab_fallback`.
- In valve mode, the minimal activation and deactivation delays no longer raise
  or zero the valve command: valve position does not depend on ON time.
- A Home Assistant repair warns when the Versatile Thermostat valve regulation
  threshold or minimum period filters SmartPI commands, or when an opening
  degree remap is active with valve linearization. The values are published
  under `live.valve`.
- Internal cleanup of dead code.
- While Versatile Thermostat safety mode applies its default power, the integral
  is held (`integral_hold_source` `vt_safety`) instead of integrating the error
  of a stale temperature.

## [0.4.0]

- Reworked attributes schema and HA database recording rules.
  Now it only records the "history" dict in normal mode and booth "live" and "history" dicts in debug mode.
  This will prevent HA database to be bloated by smartpi diagnostics in non debug mode.
- Add action service to pause and resume SmartPI thermal learning
  This can be usefull to trigger when a secondary heating system could
  bias the thermal model.
- Make the mono-mode 1R1C model fully signed in COOL: learn a negative active
  coefficient, use COOL dead time for IMC gains, and enable signed structural
  feed-forward while preserving the positive passive coefficient.
- Classify learned dead times by physical temperature response in both modes
  and migrate incompatible legacy COOL A/dead-time state conservatively;
  prevent HEAT's passive-dead-time AutoCalib fallback from validating COOL.
- Align FF trim learning with distinct temperature measurements and the delayed
  power that caused them, using independent thermal windows and the learned
  1R1C model.
- Transfer only the causally observed stable integral bias into FF trim at the
  post-anti-windup cycle boundary, while retaining the physical deficit as a
  real bounded command change in both HEAT and COOL.
- Expose the aligned P/I/Ki ownership terms, requested and applied transaction
  deltas, command invariant, rejection reason, and actuator engagement state.
- Bind valve ownership to the integer-percent opening published by the
  thermostat, while retaining scheduler realization as independent evidence.
- Synchronize SmartPI cycle projections with the scheduler effective minimum
  activation and deactivation delays.
- Preserve frozen switch command ownership across successive scheduler
  automatic PWM repeat quantizations without accepting unrelated cycles.
- Allow periodic FF trim windows to use observed cycles with negligible
  scheduler limiting, up to five equivalent cycle seconds.

## [0.3.8] 2026-08-18

- Allow the directional integral guard to unwind opposing PI memory to zero, preventing setpoint recovery from stalling below target.
- Remove the obsolete `hysteresis_thermal_guard` control path and diagnostic attribute, preventing stale guard state from blocking positive integral correction after setpoint changes.
- Expire persisted PI controller memory after more than 96 hours without active regulation while preserving learned A/B thermal coefficients.

## [0.3.7] - 2026-08-09

- Fix SmartPI device linking for single config entry ownership ( multi config entry went obsolete on ha 2026.8.0 )

## [0.3.6] - 2026-05-31

- Fix SmartPI diagnostic sensor recreation after VT reload
- Restrict SmartPI A learning fallback to calibration. Require robust ON slope for SmartPI A learning
- Fix restored SmartPI AB confidence state
- Add HVAC and target context to SmartPI learning windows, and skip B learning in HEAT when the passive heat-loss gradient is too weak or outdoor temperature is too close to target.

## [0.3.5] - 2026-05-23

- Fix SmartPI diagnostic entity persistence

## [0.3.4] - 2026-05-22

- Clean up SmartPI diagnostic entity when target algo changes
- Unlink registered device to config entry when not active

## [0.3.3] - 2026-05-20

- Add SmartPI PWM cycle force option for band transitions ( disabled by default )
- publish ab_bootstrap to confidence attribute in bootstrap mode
- publish specific_states.regulation_diagnostics attribute in vtherm to point diagnostic entitiy path

## [0.3.2] - 2026-05-19

- Dampen proportional output inside SmartPI deadband ( when enable P in deadband is activated )
- some attributes changes
- updated markdown cards

## [0.3.1] - 2026-05-04

- Fix SmartPI climate state publishing on sensor updates
- Deadtime-aware open-loop prediction for FF3
- Stabilize SmartPI valve output near minimum activation delay

## [0.3.0] - 2026-04-30

- Improve SmartPI landing release safety with slope timing guard
- Add guarded SmartPI landing cap release
  Release landing when its cap is non-constraining in the residual zone, keep the release sticky, and reset counters on inactive landing paths.
- Make SmartPI landing residual release sticky
  Prevent the landing cap from reactivating after residual release during the same trajectory, while allowing rearm when demand becomes significant again. Add focused landing coverage.
- updated markdown cards

## [0.2.2] - 2026-04-29

- Fix landing cap residual release
  Avoid keeping the setpoint landing cap active in release phase when only a small residual error remains. Add coverage for the stuck filtered setpoint case.

## [0.2.1] - 2026-04-29

- Implement setpoint landing cap for SmartPI
  Adds model-aware landing control to the setpoint filter so heating setpoint increases can reduce internal demand before reaching the target. The proportional trajectory now exposes a HEAT-only landing cap, applied after PI computation and before soft constraints, while keeping the raw PI diagnostic and integral behavior unchanged.

## [0.2.0] - 2026-04-26

- Valve power curve linearisation
  Inspired from @caiusseverus blueprint
  improve valve non linear power curve. more info: https://github.com/jmcollin78/versatile_thermostat/discussions/1704

## [0.1.10] - 2026-04-24

- Sync SmartPI committed power after valve mid-cycle updates
- Fix SmartPI default diagnostics registration
- Quicker boostrap phase:
  Adjust SmartPI bootstrap thresholds and AB publication
  (now needs only 8 B & 6 A before quitting bootstrap mode.)

## [0.1.9] - 2026-04-22

- remove vtherm_api dependency ( use VT installed one )

## [0.1.8] - 2026-04-21

- Align prop handler state change hook with changed flag API

## [0.1.7] - 2026-04-20

- switch to official vtherm_api package

## [0.1.6] - 2026-04-20

- Fix diagnostics sensor creation for default-bound thermostats
- Expose SmartPI phase as diagnostics sensor state
- Mark SmartPI diagnostics sensor as diagnostic entity

## [0.1.5] - 2026-04-19

- Remove default config entry in menu

## [0.1.4] - 2026-04-19

- Fix GuardState runtime typing in SmartPI guards
- Auto-create SmartPI default config entry on first setup

## [0.1.3] - 2026-04-18

- harden plugin services and refresh state after reset

## [0.1.2] - 2026-04-18

- replace vtherm api to main repo

## [0.1.0] - 2026-04-15

- Initial release of Versatile Thermostat SmartPI integration
- SmartPI proportional algorithm implementation
- HACS integration support
- Comprehensive documentation in French and English
- GitHub Actions for automated validation and releases
