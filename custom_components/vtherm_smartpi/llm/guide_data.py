"""Text of the ``get_guide`` tool: what the published values mean and how to troubleshoot a thermostat.

The guide is installed with the integration so that an assistant can read it. It describes the values the other
tools return, in plain words, without internal names. ``tests/test_llm_tools.py`` checks that it covers the
values the code can publish.
"""

from __future__ import annotations

DOCS_URL = "https://github.com/KipK/vtherm_smartpi/tree/master/documentation"
_DOCS_BLOB = "https://github.com/KipK/vtherm_smartpi/blob/master/documentation"

_GLOSSARY = """\
Units: *_percent fields are percent of full power (0-100); *_s seconds; *_min minutes; *_c degrees C. `a` is degC per
minute at full power, `b` is 1/min. A null is a value not computed or not applicable, never zero.

Timing words (use only these two): "dead time" and "emitter lag".
- Dead time (model.dead_time_s): how long after the heat is turned on the room starts to react.
- Emitter lag (model.emitter_lag_s in get_status): the mean arrival time of the heat, the dead time plus the rest of
  the way the heat takes to reach the room. model.response_time_constant_s is that rest, after the dead time.
- Effective dead time (analysis.control.effective_dead_time_s): the dead time plus half of the rest of the emitter
  lag. The integral holds after a start or a resume last this long.
- model.deadtime_heat_s / deadtime_cool_s: the dead time after a start measured by the detector (HEAT / COOL); the
  gains read it, not the response model.
- Response model: dead time and emitter lag measured by the room's answer to power steps (pulses, bootstrap, calibration,
  comfort returns). Read by the learning, the anticipation, the near band and the calibration.

Room:
- Heating rate `a` (model.a): how fast the room warms per unit of command (the rate of cooling in COOL).
- Loss coefficient `b` (model.b): the share of the gap between indoor and outdoor temperature lost per minute.
- Time constant of the room (model.tau_min = 1/b, minutes): how slowly the room loses heat; 9999 while not reliable
  (model.tau_reliable false).

Command chain (power.*, percent):
- ff_percent: holding power (feed-forward), what compensates the losses at the setpoint and outdoor temperature.
- p_percent and i_percent: proportional and integral terms; pi_percent is their sum.
- command_percent: feed-forward plus PI, clamped to 0-100. applied_percent: what is sent after the rate limit,
  maximum on-percent, minimum on/off times and the valve curve.
- Anticipation (analysis.control.anticipation_c): degrees added to the measured temperature for the P and I errors,
  from the slope over a horizon (anticipation_horizon_s); 0 when off. temperature.anticipated is indoor plus it.
- Deadband (control.in_deadband): tolerance zone around the setpoint where the integral runs at the speed set by
  analysis.control.deadband_integral_percent (0 = frozen; 25 by default) and P is 0, or with
  analysis.control.deadband_proportional acts on the square root of that share of the error (50 % of P at 25 %). Near band
  (control.in_near_band): zone near the setpoint where the regulation takes extra care; past the band above the
  setpoint the heating is cut.
- Integral (temperature.integral_error, integral_mode): accumulated error in degC*min; ki times it is its share.

Hot-water heating with a sensor: the command is the power divided by water.heat_output_factor (what the emitter gives at
this water temperature) and by water.heat_time_share (share of the time with heat over boiler pauses under 30 minutes,
read from the heating unavailable entity; 1 without such pauses). The integral is held only in longer pauses.

Learning:
- Bootstrap: on/off heating around the setpoint while the model is learned (phase Hysteresis). Direct start: normal
  regulation from the first minute with measurement pulses (three at first, more until values are kept and the response
  model is published).
- Calibration: a few pulses near the setpoint that measure the room again and correct the model when it is off by
  more than 30 %.
- Governance (governance.regime): decides whether `a`, `b` and the gains may adapt now.
- Room model (room_model.*): experimental option, off by default (the block is absent while it is off); observation only, it never changes the command.
"""

_VALUES = """\
Published values (strings) with their meaning. Fields are paths under live.

control.phase
- `Hysteresis`: bootstrap, on/off control around the setpoint.
- `Learning`: direct start before the first model, PI regulation with measurement pulses.
- `Stable`: PI regulation.
- `Calibration`: a pulse of a calibration commands the output.
control.mode: `smartpi` (PI regulates), `hysteresis` (bootstrap), `heating cut above the setpoint` (the room went past
the setpoint by the near band above it, heating forced off until it comes back).
control.saturation_state: `NO_SAT`, `SAT_HI` (upper limit reached), `SAT_LO` (lower limit reached), `init`.

governance.regime
- `warmup`: bootstrap phase. `excited_stable`: normal regulation with a significant error. `near_band`: close to the
  setpoint, weak signal. `dead_band`: in the deadband, no action. `hold`: integral hold active. `perturbed`: external
  disturbance (window, shedding). `degraded`: no outdoor temperature. `saturated`: command at 0 % or 100 %.
governance.thermal_update_decision: `adapt_on` (a/b and gains may adapt), `freeze` (keep values), `hard_freeze`
(no update at all: dead_band, hold, perturbed, degraded), `soft_freeze_down` (gains may only decrease, in hold).
Freeze reasons (*_reason): `none`, `regime_transition`, `sensor_invalid`, `dead_band`, `near_band`, `warmup`, `hold`,
`perturbed`, `saturation`, `system_inefficient`.
analysis.governance.kp_source (where the gains come from): `safe` (fallback, model incomplete), `measurement_pulses`
(direct start before the first model), `imc_simc`, `imc_simc_valve` (valve), with suffix `_nearband` (near-band
taper) or `_softfreeze`; `frozen` (governance freeze).

temperature.integral_mode (state of the integral at the last calculation)
- `I:RUN`: integrates normally.
- `I:RUN(deadband)`: inside the deadband, integrates at the deadband speed (analysis.control.deadband_integral_percent
  of the normal speed), in both directions (no overshoot clamp there).
- `I:SKIP(SAT_HI)` / `I:SKIP(SAT_LO)`: output saturated against the error, integration blocked.
- `I:UNWIND(SAT_HI|SAT_LO)`: saturated but within about 1.5 sensor steps of the setpoint, the integral may shrink.
- `I:CLAMP(near_ovr)`: error at or below 0.04 degC, the integral cannot grow (overshoot clamp).
- `I:HOLD` or `I:HOLD(<mode>)`: frozen. temperature.integral_hold_source says why: `deadtime` (effective dead time
  after a start), `deadband_hysteresis_shell` (deadband speed 0 % only), `governance_sensor_invalid` (no outdoor temperature yet), `vt_safety`
  (Versatile Thermostat safety power), `calibration_recovery` (after a calibration pulse until the setpoint),
  `heating_unavailable` (entity on), then `window_resume`, `power_shedding_resume`, `heating_unavailable_resume`
  (dead time hold after the interruption ends; also in temperature.integral_hold_mode, otherwise `none`).
- `I:FREEZE(deadband)`: core deadband with a deadband speed of 0 % (or another hold active), PI frozen, hold power =
  feed-forward + PI.
- `I:FREEZE(missing_sensor)`: indoor temperature unknown, output 0 (or the kept command for a short time).
- `I:FREEZE(hvac_off)`: thermostat off.
- `I:RESET(<reason>)`: power shedding forced the output off.
- `I:OVERRIDE(guard_cut)`: overshoot guard forces 0 % until the temperature falls below its threshold.

feedforward
- `source`: always `learned model`. `deadband_power_source`: `none`, `ff_plus_pi` (holding power in the core deadband).
- `deadband_p_mode` (what the proportional term does around the deadband): `init` (before the first calculation),
  `deadband_frozen` (core deadband, P is 0), `deadband_reduced` (core deadband, deadband_proportional on, P acts on its
  deadband share of the error), `off` (outside the core deadband, error inside the proportional dead zone, P is 0),
  `deadzone_reduced` (the same with P on its deadband share), `deadzone_edge` (error beyond the dead zone, P acts on the
  excess, plus its deadband share of the dead zone when deadband_proportional is on).

learning
- `stage`: `bootstrap`; `measurement pulses` (direct start, before the first model); `learning` (fewer than 31 samples
  of a or b); `monitoring` (history full, time constant reliable); `degraded` (history full, time constant unreliable).
- `bootstrap_status`: `step1 - waiting response model` (no learning window before a response model),
  `step2 - collecting emeas: A:n/5 B:n/5` (collecting a and b measurements).
- `start.mode`: `bootstrap` or `direct`; `start.pulse`: `none`, `rest`, `full power`, `stop`; `start.stage_limit`:
  `no values kept in 3 days` (pulses stopped, windows open without a model), `no response model in 3 days` (model
  from the kept lag) or null.
- `block_reason` (null while learning): `heating unavailable` (entity on; not a pause: the learning goes on and
  counts no power delivered meanwhile); else every learning is paused, in this priority: `disturbance` (entity on),
  `paused` (set_smartpi_learning service), `water temperature missing` (hot-water sensor without value); otherwise `waiting for water sample` (no hot-water factor yet: it waits for three
  samples taken at least an hour apart, each once the emitter has been commanded on for 5 minutes in a row, or half
  of a shorter switch on time); only the learning of a waits then, b and the rest go on.
- `last_reason` (latest decision only; window_outcomes_24h has the 24 h counts): `skip: ...` the window or measure was
  ignored, the rest says why, for example `skip: governance (<reason>)`, `skip: setpoint transient`, `skip: response
  transient`, `skip: power instability (...)`, `skip: observation gap (...)`, `skip: delta too small`, `skip: low
  excitation (u mid)`, `skip: window timeout (...)`, `skip: no external temp`, `skip: resume cool-down`, `skip:
  calibration in progress`, `skip: guard cut`, `skip: water too cold`, `skip: water output limited`, `skip: heating
  unavailable for most of the window`, `skip: b heat mode
  - insufficient heat-loss gradient` or `... outdoor too close to target` (mild weather starves b), `skip: a_meas
  outlier`, `skip: b_meas outlier`, `skip: b low late in passive period` (the late windows of this passive period fall
  far below its first ones: b is not learned until the next power cut), `skip: b passive period not observed` (after a
  restart: no b until the next power cut), `skip: learning stage - response model not yet published`. `pool: ...`
  balance-pool events. `learned a (...)` / `learned b (...)`: a value was accepted. `corrected: calibration`, `recentering:
  calibration confirmed by the learning`, `reset`, `restored: hvac mode`.
- Dominant skip reason in window_outcomes_24h = root cause. Numbers in reasons are normalised to `#` there.

calibration
- `state`: `idle` (none in progress), `waiting` (between pulses, PI regulates), `rest`, `full power`, `stop` (pulse
  steps).
- `result`: null, `in progress`, `response confirmed` (two events confirm dead time and emitter lag), `pulses done`
  (three pulses without that), `time limit` (48 h), `cancelled`, `readings agree` (earlier version).
  `response_confirmed`, `responses_read`, `heating_rate_reading` (`agree`, `disagree`, `not read`): what it measured.
- `last_request`: `started`, `refused: learning stage`, `refused: learning paused`, `refused: thermostat off`,
  `ignored: in progress` (also during a measurement pulse), `started: automatic one taken over`,
  `started: measurement pulse` (direct start, learning stage: one learning pulse, not a calibration; the bootstrap
  start, or kept values with a published response model, is `refused: learning stage`).
- `heating_rate_decision` (two heating-rate readings agree): `kept: close to the reading`,
  `corrected: no learned value yet` (the reading stands until the learning has its own),
  `moving: confirmed by the learning` (3 recent own measures confirm it; the learning moves to it),
  `kept: not confirmed by the learning` (only published). `corrected` lists `heating rate`, `loss coefficient`.
- `interruptions`: list of {reason, at}, reason `setpoint change`, `thermostat stopped`, `mode change`, `learning
  paused`. `automatic`: started by SmartPI.
- `automatic_status`: `not needed` (response model confirmed, or learning stage), `waiting: 3 days after the update`,
  `waiting: quiet night`, `waiting: quiet night (response not confirmed)`, `in progress`, `attempts used` (three),
  `home position unknown`.
- `waiting_reason` (null if none waits): `learning blocked`, `quiet night`, `steady setpoint`,
  `setpoint history`, `heating cut expected` (long cut at the same hours of a previous day, not brief burner lockouts),
  `pulse start conditions`.

model
- `response_confidence`: `measured` (two events agree within 20 %), `provisional` (one event or values carried over),
  `dead time assumed` (half of the emitter lag taken as dead time); null without a model.
- `response_source` (latest accepted event): `measurement pulses`, `bootstrap`, `calibration`, `regulation`,
  `previous version` (saved state, until two events agree), `start readings` (kept lag, no fit in 3 days);
  null without a model.
- `confidence` (a/b model): `ab_bootstrap`, `ab_learning` (direct start before the first model), `ab_ok`,
  `ab_degraded`, `ab_bad`.

analysis.control
- `anticipation_horizon_source`: `response model` (emitter lag of the mode), `measurement pulses` (lag kept from the
  direct start, without a model), `dead time` (dead time after a start, without a model), `none` (no reliable
  horizon: no anticipation).
- `near_band_source`: `auto_model_aware` (sized from the models) or configured thresholds: `no response model`,
  `fallback_no_ext`, `fallback_model`, `fallback_slope_low`; `reset`, `init`.

water.mode: `off` (option not checked), `with sensor`, `without sensor`. water_too_cold true: water under 4 K above the
room, learning of `a` skips its windows; heat_output_factor 1 means the command is not divided.
valve.issues: `dpercent_filter`, `period_filter`, `opening_remap`.
"""

_TROUBLESHOOTING = """\
Symptom -> fields to read -> usual causes -> what to tell the user. Call diagnose first, then get_status; use
get_history and explain_command for what happened over time. Never present a change of settings as done.

1. Never leaves the bootstrap.
 Read: learning.bootstrap_status, bootstrap_progress_percent, model.deadtime_*_reliable, analysis.learning.response_model
 (events, last_reason), analysis.learning.window_outcomes_24h.
 Causes: `step1 - waiting response model`: no learning window before the mode's first response model; every fit
 rejected (for example too few temperature changes with a coarse sensor). `step2 - collecting`: b needs windows with an
 outdoor gradient (`skip: b heat mode ...` = mild weather), a needs heating windows; `skip: response transient` =
 settling wait.
 Tell: it is waiting for measurements, not stuck; it needs clean heating phases, a stable setpoint and a precise sensor.

2. Overshoot after a setpoint rise.
 Read: temperature.error, integral_error, integral_mode; analysis.control (error_p, anticipation_c,
 anticipation_horizon_s, anticipation_horizon_source); model dead time and response_confidence; power p vs ff; model.a.
 Causes: integral wound during the rise; anticipation silent (source `none`, horizon 0, or phase not `Stable`) or a
 horizon too short for a slow emitter; a too high (gains and feed-forward too strong); dead time under-estimated; still
 in bootstrap (hysteresis swing of about +0.5 degC is by design); emitter and room inertia. `I:OVERRIDE(guard_cut)` means
 the cut protected the room.
 Tell: small overshoots (one or two tenths) after a rise are normal and the model refines over days.

3. Stays below the setpoint.
 Read: temperature.error, the power chain (command, limited, applied), control.saturation_state, integral_mode,
 analysis.control.in_core_deadband, feedforward.deadband_power_source.
 Causes: limited below command (Versatile Thermostat maximum on-percent or rate limit); `I:SKIP(SAT_HI)` (emitter too
 small); sticky deadband (error inside the deadband with P at 0 and a deadband speed of 0 %:
 analysis.control.deadband_integral_percent); `I:HOLD(...)`; wrong
 b (loss over- or under-estimated); applied far below limited (minimum on/off times, valve retention: see valve.issues).

4. Oscillation.
 Read: control.ti_min, kp, ki, analysis.governance.kp_source, in_near_band, integral_mode sequence, get_history.
 Causes: gains too high for the real dead time; kp_source `safe` (model incomplete, fixed fallback gains); cycle too long
 for the emitter; guard cut toggling; 0.1 degC sensor quantisation; bootstrap swings of about 0.8 degC are expected;
 a slow swing of about the deadband width over hours with `I:RUN(deadband)`, on a valve whose one-percent step is a
 large share of the holding power: the needed power lies between two valve steps and the deadband integral alternates
 them (a lower analysis.control.deadband_integral_percent, or 0, trades it for a steady offset inside the deadband);
 with P at 0 in the deadband, a slow swing across it with `I:RUN(deadband)` on any emitter (turning
 analysis.control.deadband_proportional on damps it, at the cost of more valve moves).

5. Learning does not progress, a and b not published.
 Read: learning.enabled, block_reason, stage, last_reason, governance.regime, window_outcomes_24h.
 Causes: block_reason set (paused service, disturbance entity on, water temperature missing; waiting for water
 sample holds a only; heating unavailable pauses nothing, a window where the heat was unavailable most of the time is
 skipped);
 regime `dead_band`, `hold`, `perturbed` or `degraded` freezes thermal learning; no outdoor temperature
 (`skip: no external temp`); `skip: resume cool-down` after a window close or restart.
 Tell: say which entity or service holds it; the user decides.

6. Learning rejects windows.
 Read: learning.last_reason (latest), window_outcomes_24h a and b (24 h counts).
 Causes: see the `skip:` reasons of the values topic; the dominant reason is the root cause.

7. Odd or aggressive gains.
 Read: control kp, ki, ti_min, analysis.governance (kp_source, last_decision_gains), model a, tau_min, tau_reliable,
 analysis.control (gain_delay_s, effective_dead_time_s).
 Causes: ki on its floor = long time constant or dead time made the integral time huge, or near-band taper; `safe` =
 fallback; `frozen` = governance freeze; a wrong a or dead time gives a wrong kp.

8. Implausible a, b or time constant.
 Read: model (a, b, tau_min, tau_reliable, stability ratios), calibration.reading_a, room_model.a and b_eq.
 Causes: sun or occupants bias b low (long time constant) or a; the time constant is reliable only with enough b
 updates; model.a disagreeing with calibration.reading_a or room_model.a by more than about 2x points to a bad window set.

9. Valve never opens or flaps.
 Read: valve.* (issues, vt_dpercent, vt_period_min, opening_remap_active, opening_remap_compensated,
 quantization_step_linear_percent),
 power.linear_next_cycle_percent, next_cycle_percent, applied_percent, valve_linearization_enabled.
 Causes: `dpercent_filter` (Versatile Thermostat holds small changes), `period_filter` (it delays them), `opening_remap`
 (an opening remap the linearization cannot compensate: max closing below 100 or valves set differently; a compensated
 remap is normal); wrong valve curve; minimum opening above the demand.
 Tell: these are settings of Versatile Thermostat the user may change; only `opening_remap` is also raised in Home Assistant Repairs.

10. Does nothing after a restart.
 Read: control.last_restart (bridged, downtime_s, reason), restart_reason, temperature.integral_mode, power.
 Causes: restart not bridged (stop too long, heater state not saved, mode changed, temperature jump...): SmartPI starts
 again carefully, learning kept; `I:FREEZE(missing_sensor)` = indoor temperature unknown, output 0 until it arrives;
 `I:FREEZE(hvac_off)`.

11. Command stuck at 0 %.
 Read: integral_mode, saturation_state, power chain, analysis.control.forced_by_timing.
 Causes: `I:OVERRIDE(guard_cut)` (room above setpoint plus the near band above), thermostat off, power shedding, window
 open, `SAT_LO` with a holding power near 0 (mild weather), command below the minimum on-time forced to 0, Versatile
 Thermostat safety (integral_hold_source `vt_safety`).

12. Command stuck at 100 %.
 Read: power chain, saturation_state, temperature.error, model.a, setpoint.boost_active.
 Causes: undersized emitter or large step (normal); bootstrap heats at full power until the setpoint plus 0.5 degC; a
 under-estimated; setpoint boost; forced_by_timing with a minimum off delay.

13. Room model not published.
 Read: room_model (status, last_refusal_reason, walls, tracking, energy_balance_refusal_reason, data_invalid_reason,
 quiet_periods.reason, last_error).
 Causes: the experimental option "Room model" is off (default: the block is absent); mostly waiting states: needs many quiet nights, home position known, no sun; walls need a 0.01 degC sensor;
 unsupported in valve mode (not a fault). It never changes the command.

14. Dead time wrong or jumping.
 Read: model deadtime_*, analysis.deadtime (state, heat_last_outcome / cool_last_outcome), effective_dead_time_s.
 Causes: outcomes `rejected` or `ignored` (the room was already warming before the start), cycle or emitter latency.

15. Coarse (0.1 degC) or slow sensor.
 Read: room_model.sensor_resolution_c, analysis.learning.balance_pool.resolution_c, room_model.walls,
 response_model.last_reason, analysis.control.near_band_source.
 Causes: few level changes starve slope windows (`skip: delta too small`); no a/b window while every response-model fit is
 rejected; walls not identified. Learning is best effort and noisier. Target sensor: 0.01 degC on change plus a 5 minute heartbeat.

16. Setpoint change ignored or slow.
 Read: setpoint.boost_active, temperature (error, integral_error, integral_mode), analysis.control (error_p,
 anticipation_c), power chain.
 Causes: error is on the measured temperature, error_p on the anticipated one (they differ by anticipation_c while the room
 moves fast); a saturated command or an `I:HOLD` source explains a slow rise; the rate limit is lifted only during a
 boost (step of 0.3 degC or more).

17. Calibration never starts or ends early.
 Read: calibration (state, pulses_done, result, last_request, interruptions, automatic_status, waiting_reason), learning.enabled,
 control.phase, temperature.error, power.command_percent.
 Causes: last_request gives the refusal (learning stage with the bootstrap start, learning paused, thermostat off); an automatic one waits for
 automatic_status; waiting_reason names what holds one in progress (a heating cut expected: over 30 min at once, or over
 a quarter of the hours, at the same hours of a previous day; the heating unavailable entity should be on only while no heat
 reaches the emitter); a pulse waits while the room is not between 0.2 degC over and 0.3 degC under the setpoint or the command
 is 80 % or more; `time limit` after 48 hours; `cancelled` on a mode change, learning reset or pause; a stop ends the
 pulse and the calibration continues. learning.stage `degraded` is unrelated.
"""

_EXPLAIN_COMMAND = """\
explain_command compares consecutive recorded records over at most 48 hours. For each change of the command of at least
min_change_percent points (default 3) it returns:
- points: contributions in points of command (percent of full power): feedforward, integral, proportional, and the
  proportional split into p_anticipation, p_setpoint, p_indoor, p_gain (a change of kp) and p_other (the rest, for example
  P frozen or released by the deadband). output is what is left once the three terms are removed: clamp to 0-100, hot-water
  divisor, an output forced by a pulse. Values are recorded to 0.1.
- delta_setpoint_c, delta_indoor_c, delta_anticipation_c, kp, integral_mode, regime and phase before and after,
  and main_cause. summary counts every cause over all events (at most 100 events are returned, `truncated` says so).
- error_sign: the proportional term follows setpoint minus anticipated temperature when heating, the reverse when
  cooling; read from the records, else from the thermostat mode.

main_cause is the first rule that applies; read the points before concluding:
- `regulation_stopped` / `regulation_restarted`: the PI regulated before and not after (or the reverse): phase left or
  entered Stable and Learning, or the integral held by an off thermostat, a missing sensor, a power reset or the guard cut.
- `bootstrap_switching`: bootstrap on/off switching sets the command. `calibration_pulse`: a calibration pulse sets it.
- `setpoint_change`: the largest term is the proportional share of the setpoint, or the feed-forward while the setpoint moved.
- `sensor_step`: the largest term is the proportional share of the indoor temperature, which moved by at most 0.1 degC (one
  sensor step). `temperature_move`: it moved by more.
- `anticipation`, `gain_change`, `integral`, `feedforward`: the largest term is the one named.
- `deadband`: the proportional term released or frozen by the deadband.
- `output_limit`: the command is clamped at 0 or 100. `water_output_factor`: the hot-water divisor moved.
- `other`: no term reaches 0.5 point or output has no known cause. `not_recorded`: a record lacks the proportional or
  integral term (records written before an update lack p and i): say the cause cannot be told.

Known limits:
- Rows are recorded changes, not regular samples; a slow drift below min_change_percent gives no event.
- Anticipation is off once the room settles in the deadband (its correction dies out, then stays 0): a P change at that
  moment can be the anticipation fading, not a new disturbance.
- In the deadband P is 0, or acts on a share of the error only (analysis.control.deadband_proportional): a jump when
  the room leaves it shows as `deadband`.
- The history keeps what was recorded: retention, Recorder exclusions and gaps limit it. Never invent missing samples.
- Pass the period with the same bounds when paging; times are in the Home Assistant time zone.
"""

_FINDINGS = (
    ("water_sensor_missing", "warning",
     "Hot-water heating with a sensor that gives no value: all learning is paused.",
     "Read water.mode and water.water_temperature; the sensor entity must report a value."),
    ("water_sample_waiting", "info",
     "Hot-water heating with a sensor: no heat output factor yet, the learning of a waits for it (b goes on).",
     "Normal after the option is set up: the first factor waits for three water samples taken at least an hour "
     "apart, each once the emitter has been commanded on for 5 minutes in a row (half of a shorter switch on time); "
     "an emitter that seldom heats takes longer."),
    ("heating_unavailable", "info",
     "The heating unavailable entity is on: the learning goes on with no power delivered meanwhile, the integral is held "
     "(with a hot-water sensor, from 30 minutes on: the command accounts for the short pauses of the boiler).",
     "Normal while the emitter cannot produce (boiler off, hot-water priority, defrost); measurement and calibration "
     "pulses go on and wait for the heat. Set it on only while no heat reaches the emitter."),
    ("learning_paused", "warning",
     "Every learning is paused (disturbance entity, or the set_smartpi_learning service).",
     "Read learning.block_reason; ask the user whether the entity is on on purpose or the learning was paused by hand."),
    ("bootstrap_waiting_response_model", "info",
     "Bootstrap waits for the first response model of the mode; no learning window opens before it.",
     "Read analysis.learning.response_model (events, last_reason): fits rejected, for example too few temperature changes."),
    ("bootstrap_collecting", "info",
     "Bootstrap is collecting its first a and b measurements.",
     "Read learning.bootstrap_status and bootstrap_progress_percent; it only needs time and clean heating phases."),
    ("measurement_pulses_running", "info",
     "The direct start is running its measurement pulses.",
     "Read learning.start (pulses_done, pulse); the user should not change the setpoint or stop the thermostat meanwhile."),
    ("learning_degraded", "warning",
     "Learning history full but the time constant of the room is not reliable.",
     "Read model.tau_reliable and tau_min; sun or occupants can bias b."),
    ("learning_skipping_windows", "info",
     "The last learning window was skipped.",
     "Read learning.last_reason and window_outcomes_24h (a and b): the dominant reason is the root cause."),
    ("calibration_refused", "info",
     "The last calibration request was refused.",
     "Read calibration.last_request (learning stage, learning paused, thermostat off) and learning.enabled."),
    ("calibration_interrupted", "warning",
     "The calibration was cancelled or one of its pulses was interrupted.",
     "Read calibration.result and interruptions (setpoint change, thermostat stopped, mode change, learning paused, "
     "disturbance, water temperature missing)."),
    ("calibration_time_limit", "warning",
     "The calibration ended at its 48 hour limit without confirming the heating response.",
     "Read calibration.pulses_done, responses_read and interruptions; an automatic retry follows while attempts are "
     "left (automatic_status), else the user can request a new calibration."),
    ("calibration_not_confirmed", "info",
     "Three pulses did not confirm the heating response (dead time and emitter lag).",
     "Read calibration.responses_read (under 2: too few responses measured; 2 or more: they do not agree) and "
     "analysis.learning.response_model.last; the regulation goes on with its learned values, an automatic retry "
     "follows while attempts are left."),
    ("valve_dpercent_filter", "warning",
     "Versatile Thermostat holds small opening changes (regulation threshold).",
     "Read valve.vt_dpercent; a setting of Versatile Thermostat the user may lower."),
    ("valve_period_filter", "warning",
     "Versatile Thermostat delays opening changes (minimum regulation period).",
     "Read valve.vt_period_min; a setting of Versatile Thermostat the user may lower."),
    ("valve_opening_remap", "warning",
     "SmartPI cannot compensate the Versatile Thermostat opening settings under its valve linearization.",
     "Read valve.opening_remap_compensated and valve.issues; max closing and per-valve openings are Versatile Thermostat settings."),
    ("water_too_cold", "warning",
     "The emitter water is too cold to heat the room: the learning of `a` skips its windows.",
     "Read water.water_temperature and heat_output_factor; it goes back to false once the water is more than 5 K above the room."),
    ("response_model_provisional", "info",
     "The response model rests on one event or on values carried over from a previous version.",
     "Read model.response_source and the events count; two agreeing events make it `measured`; a calibration can provide them."),
    ("dead_time_assumed", "info",
     "No event told the dead time apart: half of the emitter lag is assumed as dead time.",
     "Read model.dead_time_s and response_time_constant_s; the anticipation uses cautious values."),
    ("response_model_missing", "info",
     "Regulating without a response model: the anticipation uses the dead time after a start.",
     "Read analysis.control.anticipation_horizon_source; the model comes with the first accepted event."),
    ("indoor_temperature_missing", "warning",
     "Indoor temperature unknown: the regulation is frozen and the output kept at 0 once the kept command expires.",
     "Check the temperature sensor in Versatile Thermostat; sensor health is Versatile Thermostat's job."),
    ("heating_cut_above_setpoint", "info",
     "The room went past the setpoint by the near band above it: the heating is forced off until it comes back.",
     "Read temperature.indoor and temperature.setpoint."),
    ("output_saturated", "info",
     "The output is at its limit; the integral stops accumulating against it.",
     "Read control.saturation_state and power.command_percent; SAT_HI for long = emitter too small or large step."),
    ("safe_gains", "info",
     "Gains are the safe fallback because the model is incomplete.",
     "Read analysis.governance.kp_source, control.kp and ki; the gains are replaced when the model is complete."),
    ("deadband_integral_frozen", "info",
     "The integral speed in the deadband is 0 %: the integral is frozen there and the room can settle with an offset up to the deadband width.",
     "Read analysis.control.deadband_integral_percent and temperature.error; keeping it is the user's choice."),
    ("restart_not_bridged", "info",
     "The last restart was not bridged: SmartPI started again carefully.",
     "Read control.last_restart.reason (stop too long, heater state not saved, mode changed...); learning is kept."),
    ("coarse_sensor", "info",
     "The indoor sensor moves by 0.1 degC steps or more: learning is best effort and the room model keeps no walls.",
     "Read room_model.sensor_resolution_c; a 0.01 degC sensor reporting every 5 minutes is the target."),
    ("debug_mode_recording", "info",
     "The option \"Record full diagnostics (debug)\" is on: the Recorder keeps the whole live block, which is large.",
     "Tell the user to turn it off once the analysis is done. live/ columns of get_history hold values only while it is on."),
)


def _diagnose() -> str:
    lines = [
        "diagnose returns findings {code, severity, message, fields}: severity `warning` or `info`, warnings first; "
        "fields are the live values read. No finding does not prove the regulation is right. A finding is information: "
        "SmartPI changes no setting because of it, and neither do you.",
        "",
    ]
    for code, severity, meaning, check in _FINDINGS:
        lines.append(f"- `{code}` ({severity}): {meaning} Check: {check}")
    return "\n".join(lines).replace('\"', '"') + "\n"


FINDING_CODES = tuple(code for code, *_ in _FINDINGS)

_DOCS = f"""\
User documentation on GitHub (English and French), for clients that can browse. Browse: {DOCS_URL}
- SmartPI user guide, English: {_DOCS_BLOB}/en/vtherm_smartpi.md
  Glossary: {_DOCS_BLOB}/en/vtherm_smartpi.md#glossary
  Dead time and emitter lag: {_DOCS_BLOB}/en/vtherm_smartpi.md#dead-time-and-emitter-lag
- Diagnostics (every published field), English: {_DOCS_BLOB}/en/diagnostics.md
- Best practices for good learning, English: {_DOCS_BLOB}/en/best_practices.md
- Guide utilisateur SmartPI, francais: {_DOCS_BLOB}/fr/vtherm_smartpi.md
  Glossaire: {_DOCS_BLOB}/fr/vtherm_smartpi.md#glossaire
- Diagnostics, francais: {_DOCS_BLOB}/fr/diagnostics.md
- Bonnes pratiques, francais: {_DOCS_BLOB}/fr/bonnes_pratiques.md
"""

# Topic -> (one line for the list of topics, content).
TOPICS: dict[str, tuple[str, str]] = {
    "glossary": ("Units and the meaning of the terms used by the values (dead time, emitter lag, a, b, deadband...)", _GLOSSARY),
    "values": ("Meaning of every published string value the tools return (phase, regime, integral mode, learning, calibration, model...)", _VALUES),
    "troubleshooting": ("Symptom -> fields to read -> usual causes -> what to tell the user", _TROUBLESHOOTING),
    "explain_command": ("How to read the points and causes of explain_command, and its known limits", _EXPLAIN_COMMAND),
    "diagnose": ("Each finding code of diagnose: meaning and what to check", _diagnose()),
    "docs": ("URLs of the user documentation on GitHub", _DOCS),
}
