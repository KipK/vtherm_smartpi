# SmartPI diagnostics

SmartPI exposes a dedicated Home Assistant diagnostic sensor. Its state is the
current regulation phase and its attributes follow schema version 2.

While the first model is not published, the state, `live.control.phase`,
`live.learning.stage` and `live.model.confidence` name the start of the learning:

| Start | State | `control.phase` | `learning.stage` | `model.confidence` |
|---|---|---|---|---|
| Bootstrap | `bootstrap_hysteresis` | `Hysteresis` | `bootstrap` | `ab_bootstrap` |
| Direct start | `learning_pulses` | `Learning` | `measurement pulses` | `ab_learning` |

Afterwards both starts publish the same values (`stable` or `calibration`,
`Stable` or `Calibration`, `learning`, `monitoring` or `degraded`, `ab_ok`,
`ab_degraded` or `ab_bad`).

## Attribute envelope

```yaml
schema_version: 2
live:     # Complete live diagnostics
history:  # Stable time-series contract
```

`live` is the source for dashboards, Markdown cards and interactive analysis.
It has the same content in normal and debug mode. `history` contains only the
values intended for historical charts.

There is no separate `debug` attribute block.

## Recorder profiles

Normal mode excludes the complete `live` attribute from Home Assistant
Recorder. Only `schema_version`, the sensor state and `history` are retained.

Debug mode records both `live` and `history`. The content is not duplicated
inside `history`: the historical contract remains identical in both modes.
Debug mode therefore changes retention, not publication.

The `history` block contains these thirty-four series:

| Path under `history` | Meaning |
|---|---|
| `temperature.indoor` | Indoor temperature |
| `temperature.anticipated` | Indoor temperature plus the anticipation correction: the temperature read by the proportional and integral errors |
| `temperature.integral_error` | Integral state (°C·min); `ki × integral_error` is its share of the command (0 to 1) |
| `temperature.setpoint` | Setpoint the regulation uses; `null` before the first calculation |
| `temperature.outdoor` | Outdoor temperature read by the regulation |
| `temperature.integral_mode` | State of the integral at the last calculation, as in `live.temperature.integral_mode` |
| `control.kp` | Proportional gain |
| `control.ki` | Integral gain |
| `control.phase` | Regulation phase, as in `live.control.phase` |
| `control.anticipation_horizon_s` | Anticipation horizon in seconds (the emitter lag read by the anticipation) |
| `power.applied_percent` | Applied command after output constraints |
| `power.command_percent` | Requested command before actuator effects |
| `power.pi_percent` | PI contribution |
| `power.p_percent` | Proportional term of the controller (percent of the full command) |
| `power.i_percent` | Integral term of the controller (percent of the full command) |
| `power.ff_percent` | Feed-forward contribution |
| `model.a` | Learned heating gain |
| `model.b` | Learned heat-loss coefficient |
| `model.effective_dead_time_s` | Effective dead time of the response model in seconds (the dead time plus half of the rest of the emitter lag, see the [glossary](./vtherm_smartpi.md#glossary)); the integral holds, the near band above the setpoint and the calibration pulses read it |
| `model.dead_time_s` | Dead time of the response model in seconds; `null` without a response model |
| `model.response_time_constant_s` | Response time constant of the response model in seconds: the rest of the emitter lag after the dead time; `null` without a response model |
| `governance.regime` | Thermal regime, as in `live.governance.regime` |
| `learning.stage` | Learning stage, as in `live.learning.stage` |
| `learning.block_reason` | Reason the learning is blocked, `null` when it is not |
| `learning.last_reason` | Reason of the last learning decision, as in `live.learning.last_reason` |
| `calibration.state` | State of the calibration, as in `live.calibration.state` |
| `water.water_temperature` | Filtered water temperature of the hot-water heating; `null` without it |
| `water.heat_output_factor` | Share of the reference power the emitter delivers at the water temperature (1 when the power is not divided) |
| `water.heat_time_share` | Share of the time with heat over the short pauses of the boiler (1 without a pause) |
| `feedforward.source` | Holding power source, as in `live.feedforward.source` (always `learned model`) |
| `room_model.a` | Heating response of the room model, in the units of `model.a`; `null` before a publication |
| `room_model.b_eq` | Static loss of the room model, in the units of `model.b`; `null` before a publication |
| `room_model.forecast_error_1h_c` | Root mean square error of the 1 h forecasts over the last 7 days (°C) |
| `room_model.forecast_error_12h_c` | Same for the 12 h forecasts (°C) |

The series are always present and are `null` when the corresponding block is not computed. The applied command does
not measure delivered heat.

## Live diagnostics

The `live` block is organized by responsibility:

| Block | Content |
|---|---|
| `control` | Phase, regulation mode, gains (`kp`, `ki`), effective integral time `ti_min` (minutes), saturation, regulation bands and the last restart (`last_restart`) |
| `power` | Current and next-cycle power, PI/FF split, limits and applied power |
| `temperature` | Indoor/outdoor temperatures, anticipated temperature (`anticipated`: indoor temperature plus the anticipation correction), errors and integral state |
| `model` | A/B model, confidence, time constant of the room, dead time after a start and the response model |
| `learning` | Learning stage, bootstrap progress, accepted updates, drift state and the start of the learning (`start`) |
| `governance` | Thermal regime and model-update decision |
| `feedforward` | Holding power source and dead-band source |
| `setpoint` | Setpoint boost state |
| `calibration` | The calibration in progress or the last one: state, pulses, result, response confirmed, responses read, heating-rate reading, last request, dead time measured, reading, values in use and corrections |
| `analysis` | Advanced fields used by the supplied diagnostic cards |
| `valve` | Versatile Thermostat valve settings seen by SmartPI, `null` outside valve mode |
| `room_model` | Room model (experimental option, absent while it is off) |
| `water` | Hot-water heating: mode, emitter type, water temperature, heat output factor and too-cold state |
| `summary` | Plain summary for dashboards: learning step, progress, current activity and what the learning waits for |

The fields most useful to read at a glance:

| Path under `live` | Meaning |
|---|---|
| `model.deadtime_heat_s`, `model.deadtime_heat_reliable` | Dead time after a start in seconds (median of the last detections) and whether it is reliable; `deadtime_cool_*` replace them in COOL |
| `model.tau_min`, `model.tau_reliable` | Time constant of the room, `1/b`, in minutes (`9999` while it is not reliable), and whether it is reliable |
| `power.p_percent`, `power.i_percent` | Proportional and integral terms of `pi_percent`, in % of the full command: `pi_percent` is their sum (to the rounding); all three keep their last values while the PI does not regulate (bootstrap, measurement pulses) and are 0 when the output is forced off |
| `temperature.setpoint` | Setpoint the regulation uses; `null` before the first calculation |
| `power.current_cycle_percent`, `power.next_cycle_percent` | Power committed for the cycle in progress and power requested for the next cycle, in % |
| `power.fine_valve_modulation_active` | `true` while the fine valve modulation chooses the opening sent to the valve; `power.next_cycle_percent` is then the opening chosen (one of the two openings around the demand), while `power.linear_next_cycle_percent` stays the demand of the regulation |
| `control.in_deadband`, `control.in_near_band` | `true` while the room is in the deadband, in the near band |
| `control.in_deadtime_window` | `true` while the integral is held for the effective dead time that follows a heater start |
| `control.saturation_state` | `NO_SAT`, `SAT_HI` (upper limit reached) or `SAT_LO` (lower limit reached) |
| `temperature.integral_mode` | State of the integral at the last calculation (for example `I:RUN`, `I:RUN(deadband)`, `I:HOLD`, `I:FREEZE(deadband)`) |
| `temperature.integral_hold_mode` | `none`, or the hold that follows a resume: `window_resume`, `power_shedding_resume`, `heating_unavailable_resume` |
| `analysis.control.deadband_integral_percent` | Speed of the integral inside the deadband, in % of its normal speed (setting **Integral speed in the deadband**; 0 = frozen) |
| `analysis.control.deadband_proportional` | `true` when the proportional branch acts inside the deadband on its share of the error (setting **Proportional term in the deadband**) |
| `analysis.control.near_band_source` | How the near band is sized: `auto_model_aware` (from the response model and the A/B model) or the configured thresholds (`no response model`, `fallback_no_ext`, `fallback_slope_low`, `fallback_model`) |

The other fields are advanced diagnostics, described in the technical documentation and shown by the supplied cards.

`control.mode` is `smartpi` while the PI regulates, `hysteresis` during the
bootstrap, and `heating cut above the setpoint` during a guard cut (the room went
past the setpoint by the near-band above it: the heating is forced off). The PI is
not computed during a cut: `temperature.setpoint` is then the setpoint of the
last calculation, `temperature.error` and `analysis.control.error_p` that
setpoint minus the temperature of the last calculation,
`analysis.control.anticipation_c` is `0` and `temperature.anticipated` is the
indoor temperature.

`temperature.integral_hold_source` is `calibration_recovery` while the integral
is held after a calibration pulse, until the room reaches the setpoint. It is
`heating_unavailable` while the heating unavailable entity is on (from 30 minutes on
when `water.mode` is `with sensor` and a factor is known), then
`heating_unavailable_resume` while the integral stays held for the effective dead
time of the response model after it turns off.

`learning.enabled` is the setting of the deprecated `set_smartpi_learning` service.
`learning.block_reason` is `null` while SmartPI learns, else why the learning is
paused or counts no power: `heating unavailable` (heating unavailable entity on: the
learning goes on and counts zero delivered power meanwhile, so it is not a pause;
`learning.last_reason` is `skip: heating unavailable for most of the window` for a
window in which the heat was unavailable most of the time), `disturbance`
(disturbance entity on), `paused` (service) or `water temperature missing` (hot-water heating with a sensor that gives no value), in that order when several apply. Otherwise it is `waiting for water sample` (hot-water heating with a sensor that gives a value, before the first heat output factor) while only the learning of `a` waits.

`control.last_restart` describes the last restart of Home Assistant or of the
integration. It is `null` before the first regulation tick after the restart,
and for a thermostat that starts without saved data.

| Field | Meaning |
|---|---|
| `bridged` | `true` when the restart was bridged: the measurements in progress resumed and nothing was excluded from the learning data. `false` when SmartPI started again carefully |
| `downtime_s` | Duration of the stop, in seconds; `null` when it cannot be measured (clock jump, no saved data) |
| `reason` | Why the restart was not bridged, `null` when it was: `stop too long`, `heater state not saved`, `not heating or cooling before the stop`, `not heating or cooling after the restart`, `HVAC mode changed across the stop`, `cycle settings changed`, `indoor temperature unknown` (also when the command went to 0 while the temperature was awaited), `temperature jump across the stop`, `clock jump`, `no saved state of the last tick`, or an exclusion before the stop or after the restart (for example `window open before the stop`, `safety mode after the restart`) |

`learning.start` summarises how the learning started and what the measurement
pulses of the direct start gave (see the **Start of the learning** option in the
[SmartPI documentation](vtherm_smartpi.md)). The values are those of the HVAC mode
the model is in; the bootstrap start shows `0` pulses and no pulse in progress.

| Field | Meaning |
|---|---|
| `mode` | Start of the learning in progress: `bootstrap` or `direct`. A thermostat that has already learned keeps the start its learning began with, whatever the option says |
| `pulses_done` | Measurement pulses that heated since the learning began, in the current mode (a pulse that ended before its heating step is not counted) (more than three while the learning stage lasts, until values are kept and the response model is published); the pulses of a calibration are not counted |
| `pulse` | The pulse in progress: `none`, `rest` (no heating, waiting for the room to drop), `full power` or `stop` (waiting for the temperature peak); a pulse of a calibration shows `none` here |
| `values_kept` | `true` when two agreeing readings gave values for the current mode |
| `values_kept_at` | Local time at which the values were kept (ISO 8601), `null` when none are kept or the time is unknown |
| `kept_a` | Kept heating rate in °C/min at full power (5 decimals), `null` when none are kept |
| `kept_b` | Kept loss coefficient in 1/min (6 decimals), `null` when none are kept |
| `kept_lag_s` | Kept emitter lag in seconds, `null` when none are kept |
| `stage_limit` | `no values kept in 3 days` while the learning stage of the mode has run 3 days without values kept: its pulses stop and the learning windows open without a response model; `no response model in 3 days` while it has run 3 days with values kept but without a fitted response model (every fit of its events rejected): the response model of the mode starts on the emitter lag kept by the readings (source `start readings`) and the learning windows open on it; `null` otherwise |

`calibration` summarises the calibration requested with the
`force_smartpi_calibration` service or started by SmartPI itself (see **Calibration** in the
[SmartPI documentation](vtherm_smartpi.md)): the calibration in progress, or the
last one until the next request.

| Field | Meaning |
|---|---|
| `state` | `idle` (no calibration in progress), `waiting` (between pulses, the regulation runs), or the step of its pulse in progress: `rest`, `full power`, `stop` |
| `pulses_done` | Pulses started by the calibration (three at most; an interrupted pulse counts) |
| `result` | `null` before any calibration, `in progress`, `response confirmed` (two pulses confirm each other in the response model: dead time and emitter lag measured; no further pulse starts), `pulses done` (three pulses read without that confirmation), `time limit` (48 hours) or `cancelled` (change between heating and cooling, return of the learning stage, learning reset, learning paused by the service); `readings agree` (two pulses agree on the heating rate) is the result of a calibration saved by an earlier version |
| `response_confirmed` | `true` when two pulses of the calibration confirm each other in the response model (their emitter lags agree within 20 %), `false` while they do not, `null` when no calibration measured it |
| `responses_read` | Heating responses of the calibration that the response model took, `null` when no calibration measured it |
| `heating_rate_reading` | Whether the heating-rate readings of the calibration agree: `agree` (two readings agree; the heating-rate correction applies), `disagree` (two or more complete readings that do not agree), `not read` (fewer than two complete readings), `null` when no calibration measured it |
| `last_request` | Answer to the last request, `null` before any: `started`, `refused: learning stage` (first model being learned with the bootstrap start, or with the direct start once values are kept and the response model is published), `refused: learning paused` (by the service), `refused: thermostat off`, `ignored: in progress` (a calibration or a measurement pulse is running), `started: automatic one taken over` (a request during an automatic calibration), `started: measurement pulse` (a request during the learning stage of the direct start: one measurement pulse of the learning, not a calibration) |
| `last_time` | Local time at which the last calibration that was not cancelled ended (ISO 8601), `null` before |
| `deadtime_start_s` | Last dead time after a start measured during a pulse of the calibration, in seconds, `null` when none |
| `reading_a` | Heating rate of the two agreeing pulses in °C/min at full power (5 decimals), `null` until two pulses agree |
| `reading_b` | Loss coefficient of the two agreeing pulses in 1/min (6 decimals), `null` until two pulses agree; published only, never corrected |
| `reading_lag_s` | Emitter lag of the two agreeing pulses in seconds, `null` until two pulses agree |
| `in_force_a` | Heating rate in use when the pulses agreed, in °C/min at full power (5 decimals), compared with `reading_a`; `null` until two pulses agree |
| `in_force_b` | Loss coefficient in use when the pulses agreed, in 1/min (6 decimals); `null` until two pulses agree |
| `in_force_lag_s` | Horizon of the anticipation in use when the pulses agreed, in seconds, shown beside `reading_lag_s`; `null` until two pulses agree |
| `corrected` | What the calibration corrected: a list of `heating rate`, `loss coefficient`; empty when nothing was corrected |
| `heating_rate_decision` | What the last agreeing reading did to the heating rate: `kept: close to the reading` (within 30 %), `corrected: no learned value yet` (the reading stands until the learning publishes its own), `moving: confirmed by the learning` (at least 3 of the learning's own recent measures confirm the reading: nothing is replaced, the learning moves to the new level as its measures arrive), `kept: not confirmed by the learning` (the reading is only published); `null` until two pulses agree |
| `automatic` | `true` when the calibration in progress, or the last one, was started by SmartPI itself (its response model was not confirmed), `false` when it was requested |
| `interruptions` | Pulses of the calibration in progress, or of the last one, that were interrupted: a list of `{reason, at}`, `reason` being `setpoint change`, `thermostat stopped`, `mode change`, `learning paused`, `disturbance` or `water temperature missing`, `at` the local time (ISO 8601); empty when none |
| `automatic_status` | Where the automatic calibration of the current mode stands: `not needed` (the response model of the mode is confirmed, or its learning stage is not over and it holds no values carried over by an upgrade), `waiting: 3 days after the update` (the mode holds only the values carried over by an upgrade and has not yet held them for 3 days), `waiting: quiet night` (the mode holds only those values for 3 days; every other condition, including a quiet window, is awaited), `waiting: quiet night (response not confirmed)` (the learning stage is over and the response model of the mode is not confirmed; the quiet window with two days of observation, with no heating cut expected, is awaited), `in progress`, `attempts used` (three automatic calibrations were started), `home position unknown` |
| `waiting_reason` | Why the calibration in progress waits for its next pulse, in plain words; `null` when no calibration is in progress, while a pulse runs and when no pulse is left to start. The first condition that holds, `learning blocked` before the others: `learning blocked` (the learning is blocked, by the disturbance entity or a missing water temperature, for example), `quiet night` (not dark over the hours a pulse needs, or the home position unknown; automatic calibration), `steady setpoint` (the setpoint or the mode changed less than 1 hour ago; automatic calibration), `setpoint history` (the same hours of one of the two previous days hold a setpoint change, or less than two days are observed; automatic calibration), `heating cut expected` (the heating was unavailable in the same hours of one of the two previous days for one period of more than 30 minutes, or for more than a quarter of those hours; any calibration), `pulse start conditions` (the start rules of the pulse itself: the room close enough to the setpoint, a command below 80 % of full power). Not saved: it is recomputed at each calculation |

When an automatic calibration cannot start because a heating cut is expected during the hours a pulse needs, the calibration notification of the thermostat says so after 3 days (`waiting_reason` is `null` then, since no calibration is in progress) and adds that a calibration the user requests also waits while a heating cut is expected in the hours after the request and starts at other hours. A calibration that ended without any pulse for that reason says it in its end notification.

The dead times after a start measured by the pulses join the learned ones like
any other measurement. A quantity of the reading is corrected only when it differs from
the value in use by more than 30 %; the heating rate also needs the confirmation of the learning's own measures when
it has some (see **Calibration** in the
[SmartPI documentation](vtherm_smartpi.md)). The emitter lag is corrected by the
response model itself: the calibration pulses are events of the model, and two
of them that agree replace its history when their emitter lag is more than 30 %
off the one it published before them.

`analysis` groups the advanced live values into `control`, `learning`,
`deadtime`, `governance` and `feedforward`.

`analysis.control` publishes, among the error terms and the band geometry, the
anticipation of the temperature, in heating and in cooling:

| Field | Meaning |
|---|---|
| `anticipation_c` | Correction in °C added to the measured temperature for the proportional and integral errors at the last tick, `0` when off (outside the stable phase, without horizon, without a rising or falling slope, or during a guard cut) |
| `anticipation_horizon_s` | Horizon of the anticipation in seconds (the time between a command and its effect), `0` when none |
| `anticipation_horizon_source` | Where the horizon comes from: `response model` (emitter lag of the response model of the mode), and without a model `measurement pulses` (emitter lag kept from the measurement pulses of the direct start), `dead time` (the reliable heating (HEAT) or cooling (COOL) dead time after a start) or `none` |
| `effective_dead_time_s` | Effective dead time of the response model in seconds (the dead time plus half of the rest of the emitter lag), `null` without a model; the integral holds, the near band above the setpoint and the calibration pulses read it |
| `gain_delay_s` | Dead time read by the gain rule, in seconds: the reliable heating (HEAT) or cooling (COOL) dead time after a start, as it is; `null` without it (safe gains) |
| `gain_delay_source` | Where `gain_delay_s` comes from: `dead time`; `null` without it |
| `gain_closed_loop_time_s` | Closed-loop time of the gain rule in seconds: the largest of 3 times `gain_delay_s` (4 times for a valve), 2 cycles and 5 minutes; `null` without a dead time |

`analysis.deadtime` follows the dead time detection:

| Field | Meaning |
|---|---|
| `state` | Detector state: `WAITING_HEAT_RESPONSE` (HEAT) or `WAITING_COOL_RESPONSE` (COOL) while the response to a start is waited for, `HEATING` / `COOLING` while the power is on, `OFF` |
| `last_power` | Last power seen by the detector |
| `waiting_elapsed_s` | Age of the response being waited for in seconds, `null` when no detection is armed |
| `heat_last_outcome` (HEAT) / `cool_last_outcome` (COOL) | Outcome of the last wait for the response to a start, rising in HEAT, falling in COOL: `detected`, `timeout`, `aborted` (power transition before a detection), `rejected` (the temperature already moved in the direction of the response before the power start, too steeply or too irregularly to measure it), `ignored` (a measurement shorter than the published dead time, dropped because the temperature was already moving in the direction of the response before the start or the window before the start was too short to tell), `null` before the first one |

During the bootstrap, `learning.bootstrap_status` describes the current step:

| Value | Meaning |
|---|---|
| `step1 - waiting response model` | No learning window before the response model of the mode is published (the first heating phase or pulse read as a whole gives it) |
| `step2 - collecting emeas: A:n/5 B:n/5` | Collecting the `a` and `b` measurements |

`valve` is `null` unless the thermostat drives a valve, and until the range of a valve with opening settings is known. In valve mode it contains:

| Field | Meaning |
|---|---|
| `vt_dpercent` | Versatile Thermostat regulation threshold in `%` (`null` when unavailable) |
| `vt_period_min` | Versatile Thermostat regulation minimum period in minutes (`null` when unavailable) |
| `opening_remap_active` | `true` when the Versatile Thermostat opening settings change the opening sent to the valve |
| `opening_remap_compensated` | `true` when the valve linearization compensates that remap, so that the valve curve stays in physical openings |
| `quantization_step_linear_percent` | Linear demand, in percent, moved by one `1%` valve step at the committed valve position; `1.0` without linearization, `null` when the valve is closed |
| `issues` | Codes for command filtering, delay or an opening remap that the SmartPI linearization cannot compensate: `dpercent_filter`, `period_filter`, `opening_remap`. Only `opening_remap` is also raised in Home Assistant Repairs; filtering or delay alone does not prove a learning failure |

### Summary

`live.summary` sums up the state for a non-specialist user. It is derived from the other published blocks and has no effect on the regulation. Values are English codes that a user interface translates.

| Field | Values |
|---|---|
| `step` | `discovery` (stage `bootstrap` or `measurement pulses`), `learning`, `ready` (`monitoring`), `to confirm` (`degraded`) |
| `step_progress_percent` | Progress of the step in %: the bootstrap progress during the discovery, `null` during measurement pulses (they repeat until two readings agree), accepted updates of `a` and `b` against twice `history_target` during `learning`, `null` afterwards |
| `activity` | `off`, `waiting for the room temperature`, `calibration pulse`, `measurement pulse`, `discovery cycle` (on/off heating of the bootstrap), `power cut` (cut above the setpoint), `full power`, `at setpoint` (deadband or near band), `approaching setpoint` |
| `waiting_for` | `null` when the learning progresses or waits for nothing; otherwise, in this order: the reason of `learning.block_reason` (`paused`, `disturbance`, `heating unavailable`, `water temperature missing`, `waiting for water sample`); then `null` while `activity` is `off` or `waiting for the room temperature` (nothing is computed, the published temperatures are empty); then `outdoor temperature` (no outdoor temperature), during the discovery without a response model the family of `analysis.learning.response_model.last_reason`, and last, for an `a` or `b` parameter still incomplete with no measure kept over 24 h, the most frequent family of its refusals in `window_outcomes_24h` |

`waiting_for` families: `larger temperature changes` (temperature moving too little), `clearer heating response` (pulse without a usable measure), `night or cloudy period` (measure set aside in daylight), `room settling` (transient after a change), `confirming measurement` (measure far from the model, waiting for a confirmation), `larger indoor-outdoor difference` (indoor-outdoor gap too small for `b`), `steady setpoint` (setpoint changed during the measure), `steady heating` (power too variable), `setpoint changes` (room at the setpoint: the learning waits for the scheduled setpoint changes), `consistent measurements` (outlying measures set aside), `hotter water` (heating water too cold), `waiting for water sample` (no hot-water factor yet, `a` only), `next heating stop` (losses measured at the next heating stop).

### Response model

The response model describes, for the HVAC mode the model is in, how the room
answers the power: a dead time (sensor, transport, actuator) followed by the
rest of the emitter lag (the emitter, the air and the nearby mass together). It is fitted on whole measurement events: the
pulses, the bootstrap phases, the calibration pulses and the comfort returns of
the regulation after a rest (those only at night, with the home position known).
The learning of `a` and `b` reads it (no learning window of the learning phase
before it, delivered power, wait of a learning window after a start or a stop),
and so do the horizon of the anticipation (the emitter lag), the near band in heating (the effective dead time above
the setpoint, the emitter lag below it), the limits of the calibration pulses and
the measurement pulses of the direct start (they go on while the model of the mode
is not published). With `dead time assumed` these values are the cautious ends:
the horizon is the whole emitter lag and the effective dead time three quarters of
it. The integral holds after a start or a resume last the effective dead time; the
gains read the dead time after a start, not this model.

| Path | Meaning |
|---|---|
| `model.dead_time_s` | Dead time in seconds, `null` without a model |
| `model.response_time_constant_s` | Rest of the emitter lag in seconds (the part after the dead time), `null` without a model |
| `model.response_source` | Source of the latest accepted event: `measurement pulses`, `bootstrap`, `calibration`, `regulation`, `previous version` (values carried over from a saved state without a response model, until two accepted events agree; a single event does not replace them), or `start readings` (the emitter lag kept by the start readings, when the learning stage got no fitted model in 3 days; replaced the same way); `null` without a model |
| `model.response_confidence` | `measured` (two events agree on the emitter lag within 20 %), `provisional` (one event, or values carried over from a saved state), `dead time assumed` (no event tells the dead time apart, a dead time fitted at 0 included, or the emitter lag of the start readings: half of the emitter lag is assumed as dead time); `null` without a model |

`analysis.learning.response_model`:

| Field | Meaning |
|---|---|
| `events` | Number of accepted events kept for the mode (at most 7) |
| `pending_outliers` | Number of events of the mode kept aside because their emitter lag is more than twice, or less than half, the one of the model in force (at most 3); two of them that agree on the same side replace the history of the mode |
| `last` | Last fitted event, `null` before one: `source`, `dead_time_s`, `response_time_constant_s`, `rms_c` (root mean square residual at the temperature changes, °C), `outcome` (`accepted`, `accepted, response time constant at its lower limit` (the rest of the emitter lag is 60 s, a fast emitter), `accepted, faster than the sensor can tell: confirms no other event` (dead time and response time constant both on the lower bounds of the fit: kept, but it never makes the model `measured` nor replaces the values carried over), `accepted, not clearer than the values in force: does not replace them` (a calibration event that does not halve the residual of the values carried over on its window: kept, confirms no other event), `used in daylight until an event in darkness`, `not used in daylight`, `not used: far from the model in force, waiting for a confirming event`, `accepted with an earlier event far from the model, both replace it`, or why it was rejected: `too few temperature changes`, `temperature rise too small`, `no heating seen`, `dead time at its limit`, `response time constant at its limit`, `fit too far from the room temperature`), `daytime` (`true` for an event in daylight: its heating step out of darkness, or less than three emitter lags of darkness after it; used only while the mode has no other event; always `false` for the event of a pulse the user asked for: a requested calibration or the pulse of the service in the learning stage), `prediction_rms_c` (for an event given to the model: root mean square residual, °C, of the model in force before it on its window, its dead time and emitter lag fixed; `null` without a model in force) |
| `last_reason` | Outcome of the last event considered: the outcome of its fit, or why it was not read (for example `rest before heating too short`, `heating too short`, `temperature rise too small`, `SmartPI not in control`, `thermostat stopped`, `home position unknown`, `no record`, `24 hours`, `eight fits`); `null` before the first one |
| `prediction_rms_c` | Median of the last 7 `last.prediction_rms_c` values of the mode (°C): how well the model predicts new events; shown only, `null` before one |
| `peak_samples` | Rests of the emitter lag in seconds (the part after the dead time) read on the last confirmed temperature peaks after a cut (at most 7), from the dead time, the slope of the room before the cut and its losses; shown only |

### Room model

`room_model` describes the room model (see [Room model](./vtherm_smartpi.md#room-model)). The block exists only when the experimental option **Room model** is on (off by default); it is absent otherwise. It is observation only: it never changes the command (`used_by_regulation` is `false`), and the holding power always comes from the learned model.

| Field | Meaning |
|---|---|
| `used_by_regulation` | Always `false`: the room model identifies, tracks and forecasts, and the regulation does not read it |
| `status` | `learning`, `identified` (model with walls), `simple model` (model without walls), or `not identified: ` followed by the reason (for example `not identified: too little heating during the quiet periods`) |
| `tracking` | State of the room tracking: `ok`, `waiting for an identified model`, `waiting for measurements`, `paused (SmartPI not heating or not in control)`, `settling after a restart`, `measurements drift away from the model`, `measurements inconsistent with the model`, `temperature estimate uncertain`, `large unexplained heat gains or losses` or `wall state implausible` |
| `walls` | `identified`, or why the walls are not in the model: `not identified: temperature sensor too coarse`, `not identified: no thermal mass detected`, `not identified: not confirmed yet`, `not identified: no better than the simple model`; `null` before any result |
| `a` | Heating response at full power, in the units of `model.a` (°C per minute) |
| `b_eq` | Static loss of the model, in the units of `model.b` (per minute). The regulation does not use it. `b_eq / a` must agree with `energy_balance_loss_per_c` within 5 % for a publication (nothing is published before a first heat balance) |
| `b_air` | Total loss rate of the air, to the outside and to the walls (per minute); `null` for the simple model |
| `b_wall` | Steady share of that loss that goes through the walls (per minute), with `b_eq` = `b_air` − `b_wall`; `null` for the simple model |
| `forecast_c` | Forecast room temperature in `1h`, `2h`, `6h` and `12h` if the current heating power were kept (°C); `null` while the tracking is not running |
| `forecast_error_c` | Root mean square error of the past forecasts per horizon over the last 7 days, against the measured temperature (°C); the forecasts are replayed with the power actually applied and the measured outdoor temperature |
| `forecast_checks` | Number of past forecasts checked per horizon |
| `unchanged_temperature_error_c` | Same error for a forecast that keeps the temperature unchanged, as a reference |
| `wall_extra_power_percent` | Extra power the walls currently absorb beyond their steady share, in % of full power (negative when they give heat back); `null` without identified walls, without a precise sensor or while the tracking is not `ok` |
| `identified_day` | Day of the values in use (the day their last quiet period ended), `null` before a publication |
| `last_identification_day` | Day of the last identification (the day its last quiet period ended) |
| `last_refusal_reason` | Why the last identification published nothing (for example `waiting for a second series of quiet periods to confirm`, `the quiet periods do not determine the model precisely enough yet`, `heating response delay not known yet`, `the heating response delay does not match the measured temperature`, `the heating response differs too much from the one measured by the regulation`, `the model's heat loss disagrees with the measured heat balance` or `waiting for a qualified heat balance to check the model's heat loss`), `null` when it published |
| `energy_balance_loss_per_c` | Heat loss of the heat balance in force: the power needed per °C of indoor-outdoor difference, in the units of `model.b / model.a`. It is the slope of a straight line through the daily heat balances of the whole days kept (up to 7), computed once a day. The regulation does not use it: it is the reference that the model's `b_eq / a` is checked against. A day whose heat balance is refused keeps the previous values; `null` before a first accepted value |
| `energy_balance_free_gain_percent` | Constant free heat gain of the heat balance in force, in % of full power: heat from a warmer room next door or from steady occupants, negative for a loss to a colder room. `0` while the indoor-outdoor difference has not varied enough between the days to tell a gain apart from the losses (and the days show none); `null` before a first accepted value |
| `energy_balance_days` | Number of days used by the heat balance in force, `null` before a first accepted value |
| `energy_balance_day` | Day the values in force were computed, `null` before a first accepted value |
| `energy_balance_refusal_reason` | Why the last daily heat balance gave no new value (`not enough recorded days yet`, `heating response not known yet`, `too few usable days (missing data or no heating)`, `indoor-outdoor temperature difference too small`, `too little heating`, `free heat gains detected; the outdoor temperature has not varied enough yet to separate them from the losses`, `the heating need varies too much from one day to the next`, `the heating need is still drifting from day to day (walls storing or releasing heat)`, `value out of the plausible range` or `computation failed`), `null` when it gave one |
| `sensor_resolution_c` | Smallest step of the temperature sensor seen in the recorded history (°C) |
| `quiet_periods` | `reason`: why no quiet period can be found (`home position unknown: the absence of sun cannot be checked`), `null` otherwise; `count`: number of quiet periods in the catalogue; `last`: `start`, `end` and `regulated_from` (local times) of the last closed quiet period, `regulated_from` being the start of its regulated part, `null` when the room never regulated at its low setpoint; `last` is `null` without a period |
| `data_invalid_reason` | Why the data currently recorded are excluded (for example `window open`), `null` when they are valid |
| `history_h` | Hours of recorded history |
| `last_error` | Why the last computation failed (`the calculation failed, see the log`; the details are in the log), `null` when none |

### Feed-forward

`feedforward` starts with the source of the holding power (the structural
feed-forward):

| Field | Meaning |
|---|---|
| `source` | Always `learned model`: the A/B model, `model.b / model.a`. The room model never enters the holding power (`room_model.used_by_regulation` is `false`) |

`analysis.feedforward` publishes `u_ff1`, the holding power injected into the command, and its `reason` (`no water sensor` on hot-water heating without a water sensor, where `u_ff1` is `0`); `u_ff_final` and `u_ff_effective` carry the same value.

### Hot-water heating

`water` describes the option [Hot-water heating](vtherm_smartpi.md#hot-water-heating). It is always present.

| Field | Meaning |
|---|---|
| `mode` | `off` (option not checked), `with sensor` or `without sensor` |
| `emitter` | `radiator` or `floor`; `null` when `mode` is `off` |
| `water_temperature` | Filtered supply water temperature in °C, one decimal; `null` without a sensor and before the first value |
| `heat_output_factor` | Share of the reference power that the emitter delivers at the water temperature, between 0.05 and 1; the command is divided by it. `1` while the command is not divided: option off, `without sensor`, cooling, or no first factor yet |
| `heat_time_share` | Share of the time with heat over the short pauses of the boiler (heating unavailable entity on for less than 30 minutes), between 0.25 and 1; the command is divided by it too. `1` without the entity, without such pauses, and while the command is not divided |
| `water_too_cold` | `true` while the mean water of the emitter is less than 4 K above the room (until it exceeds 5 K); `false` when the command is not divided |

The reasons that go with the option:

- `learning.last_reason` and `analysis.learning.window_outcomes_24h.a`: `skip: water too cold` while `water_too_cold` is `true`, `skip: water output limited` while the factor is at its floor or the water is above the reference temperature, `skip: waiting for water sample` before the first factor. The learning of `b` is not concerned;
- `learning.block_reason`: `water temperature missing` while the sensor gives no value (every learning is paused, the integral stays free); `waiting for water sample` while it gives one but the first factor is not known yet: it waits for three heating samples taken at least an hour apart (each once the emitter has been commanded on for 5 minutes in a row) and only the learning of `a` waits;
- `analysis.feedforward.reason`: `no water sensor` without a sensor.

With a sensor, `model.a` and the holding power are expressed in power at the reference water temperature.

## Publication cadence

The diagnostic sensor is refreshed for meaningful control inputs, cycle
boundaries, explicit forced calculations and diagnostic services. The internal
60-second recalculation timer does not publish when its inputs and committed
power are unchanged. The sensor also suppresses a write when both its state and
complete attribute envelope are identical to the preceding publication.

This limits state-machine and Recorder churn without changing SmartPI control
timing.

## Consumer paths

Live consumers must read from `attributes.live`. Historical graph consumers
must read from `attributes.history`. Consumers should verify
`attributes.schema_version == 2` before interpreting the nested structure.
