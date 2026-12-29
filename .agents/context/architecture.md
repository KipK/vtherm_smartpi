# SmartPI code map

Home Assistant custom integration `vtherm_smartpi`: registers the SmartPI
self-adapting PI algorithm as a proportional-function plugin of Versatile
Thermostat (VT) through `vtherm_api`. Code is the source of truth; refer to
symbols, not line numbers (`path::symbol`).

## 1. Repo layout (versioned)

```
custom_components/vtherm_smartpi/   integration (root modules + smartpi/ package)
  smartpi/                          algorithm modules (pure Python, no HA import unless noted)
    room_model/  room_history/  quiet_periods/
  llm/                              read-only tools for Home Assistant's LLM API (platform `llm`)
  translations/{en,fr}.json  services.yaml  manifest.json  brand/
tests/                              pytest suite (+ fakes/, fixtures/)
documentation/{en,fr}/              diagnostics.md, technical_doc.md, vtherm_smartpi.md
cards/                              Lovelace diagnostics card docs (smartpi_diags-{en,fr}.md)
container                           dev container helper script
.devcontainer/                      dev container (HA config, pytest.ini, lovelace)
.github/workflows/                  pytest.yml, hacs.yml, release.yml
README.md README.fr.md CHANGELOG.md hacs.json pyproject.toml requirements_*.txt
```
`plans/`, `dev_tests/` and `tools/` are gitignored (local only): not available to other readers.

## 2. Root modules

| File | Role |
|---|---|
| `__init__.py` | `async_setup`: registers the factory with `VThermAPI` (`_register_factory`, kept alive by `_keep_factory_registered`), registers services (`_register_services`), reloads affected VTherms on options change; setup/unload/remove of entries |
| `config_flow.py` | `SmartPIConfigFlow` / `SmartPIOptionsFlow`: global defaults entry and per-thermostat entries; schema builders (`build_main_options_schema`, `build_valve_curve_schema`) whose number bounds and valve validation come from `smartpi/config_fields.py`; step `dashboard` creates a thermostat entry for the dashboard |
| `const.py` | Domain, `CONF_*` keys, `DEFAULT_*` values, `DEFAULT_*` option dict, service names, dispatcher signals |
| `factory.py` | `SmartPIHandlerFactory` (VT plugin factory); builds `SmartPIHandler` |
| `handler.py` | `SmartPIHandler`: VT runtime bridge. Merges config (`_resolve_effective_config`), builds `SmartPI` (`init_algorithm`), loads/saves state, drives `control_heating`, scheduler hooks (`on_scheduler_ready`, receipts), learning-job exclusions, diagnostics publication, `service_*` methods |
| `algo.py` | `SmartPI`: orchestrator that owns all `smartpi/` components; `calculate`, `update_learning`, cycle callbacks, `save_state`/`load_state`, `get_published_diagnostics` |
| `sensor.py` | Diagnostic sensor platform: `SmartPIDiagnosticSensor` and `SmartPIRecordedDiagnosticSensor` (debug profile); attributes via `smartpi/diagnostic_history.py` |
| `llm/` | HA integration platform `llm` (loaded by HA by its name): `async_get_tools` (Assist API only) offers five read-only tools named `vtherm_smartpi__*` for the SmartPI thermostats exposed to the assistant. `__init__.py` wiring and prompt fragment; `tools.py` the `llm.Tool` classes (arguments, access, result); `targets.py` (thermostat = diagnostic sensor registry entry of the integration, exposure, read permission); `status.py`, `findings.py` (diagnose), `history.py` (paths read from `build_history_diagnostics`, presets, rows), `explain.py` (command attribution), `recorder.py` (Recorder read and projection in the Recorder executor, period rules), `common.py` |
| `state_store.py` | HA `Store` wrappers: `SmartPIStateStore` (main + legacy key migration), `SmartPIRoomHistoryStore` (key suffix `.tar_learning`), `SmartPIRoomModelStore` (delayed saves) |
| `valve_config_check.py` | Read-only inspection of VT valve filters; reads the VT opening remap the valve curve compensates (`read_opening_remap`); `opening_remap` Repair only for a remap that cannot be compensated, valve diagnostics, startup cleanup of stale valve issues |
| `hvac_mode.py` | `VThermHvacMode` helpers and `VThermHvacMode_*` constants |
| `commons.py` | `write_event_log` helper |
| `services.yaml` | Service descriptions: `reset_smartpi_learning`, `set_smartpi_learning`, `force_smartpi_calibration`, `reset_smartpi_integral` |
| `translations/` | `en.json`, `fr.json`: config/options steps, errors, services, exceptions, repair issues |
| `manifest.json` | HA manifest (version, requirements: vtherm_api, numpy, scipy) |

## 3. `smartpi/` modules by function

**Control core**
- `controller.py`: `SmartPIController`: integral state, hysteresis output, PWM calculation, anti-windup (`track_output_limit`), bounded integral-power transfer.
- `gains.py`: `GainScheduler`: Kp/Ki from the model (IMC rule), near-band adjustment; `start_dead_time`: delay of the gains (dead time after a start); `effective_dead_time`: delay of the holds (response model, else that dead time).
- `governance.py`: `SmartPIGovernance`: regime (warm-up, stable, perturbed...) and whether learning/gains may adapt.
- `guards.py`: `SmartPIGuards`: guard cut / guard kick safety actions.
- `resume_hold.py`: `deadtime_window_active` (integral hold for the effective dead time after an episode start), `ResumeDeadtimeHold`: integral hold after window, shedding or heating-unavailable resume; `recovery_error_floor_c`.
- `learning_block.py`: `LearningBlock` (`SmartPI.learning_block`): service pause and the disturbance entity block every learning, the heating-unavailable entity gives zero delivered power (`delivered`); tests `test_smartpi_learning_block.py`.
- `water_curve.py`: `WaterCurve` (`SmartPI.water`), the hot-water heating-curve option (`smart_pi_water_*` keys): heat output factor phi from the filtered supply-water temperature, the heating samples whose median (`heating_factor`) gates the first phi and sets the unit-change factor, the power conversions (`apply`, `invert`, `limit`, `ceiling`), the thresholds that mean a share of the actuator (`share`, `level`, `cap`), the skip flags of the learning of `a`, the no-sensor feed-forward cut, `live.water`; tests `test_water_curve.py`.
- `heat_share.py`: `HeatShare`, share of the time with heat over the boiler pauses under 30 min (heating-unavailable entity); `WaterCurve` divides the command by phi x this share (`WaterCurve.phi` is that product, `last_phi` the factor alone); tests `test_heat_share.py`.
- `water_transition.py`: `WaterTransition` (`SmartPI.water_transition`): converts the learned heating state once when the option, its sensor mode or the unit of the saved command changes (learned values at `WaterCurve.heating_factor`, PI state at the phi in force); tests `test_water_transition.py`.
- `anticipation.py`: slope anticipation (`correction_c`, `select_horizon`, `anticipated_error`): the P and I errors read the measured temperature plus the expected travel over the horizon (the emitter lag of the response model), in HEAT and COOL.
- `const.py`: algorithm constants, enums, `clamp`, governance matrix.

**Setpoint / deadband**
- `setpoint.py`: `SmartPISetpointManager`: setpoint boost state only (the regulation works on the raw setpoint).
- `deadband.py`: `DeadbandManager`: deadband / near-band state with hysteresis and auto near-band.
- `deadband_output.py`: error shaping inside the deadband.
- `valve_curve.py`: static valve linearization of the command.
- `valve_sequencer.py`: `ValveSequencer` (`SmartPI.valve_seq`), the fine valve modulation: VT opening chain replica (`remap_opening`, `physical_opening`, `build_step_table`) and the in-cycle split between two adjacent openings.

**Thermal learning A/B**
- `ab_estimator.py`: `ABEstimator`: robust online estimate of a and b (1R1C).
- `ab_aggregator.py`: published a_hat / b_hat aggregation.
- `ab_drift.py`: persistent drift helpers.
- `ab_window_balance.py`: integral-balance pools for windows without a robust slope.
- `learning_window.py`: `LearningWindowManager`: multi-cycle learning windows, acceptance; owns the measurement event detector (`events`).
- `learning_outcomes.py`: bounded counters of window outcomes.
- `tint_filter.py`: adaptive filter on indoor temperature (`t_int_lp`, `t_int_clean`).

**Dead time and emitter lag**
- `deadtime_estimator.py`: dead time after a start (heating in HEAT, cooling in COOL) by state machine on power transitions; the gains read it.
- `deadtime_trend.py`: free-running trend before a power start.
- `power_steps.py`: power steps of the a/b learning (episodes, heating phases), delivered power and settling gates from the response model (`response_model.py`).

**Measurement events and starting values** (one reading chain; see `algorithm-core.md` section 6b)
- `peak_search.py`: `PeakSearch`, the one search of the temperature peak after a cut (300 s bins, earliest strictly highest mean, confirmed by a closed bin 1800 s later, 4 h limit). Used by the detector (so by the heating balance) and by the dead-time estimator in peak mode (which adds the early confirmation, `drop_floor_c`).
- `sensor_step.py`: `step_of` (smallest change that comes back, else the smallest) and `sensor_step` (on the last hour), for the pulses, the estimator's peak search and `event_fit.crossings`.
- `measure_event.py`: `MeasureEventDetector` (rest, constant power, stop until the peak, HEAT and COOL, each event tagged with its source: pulse, bootstrap, calibration (a pulse of a calibration), regulation) and `MeasureRecord` (bounded record of power, room and outdoor temperature on change; for a switch the power channel holds the real on/off edges from the applied-command receipts).
- `event_reading.py`: `EventReader`, reads the closed events of source pulse, bootstrap or calibration on the record; queues the fit, keeps two agreeing readings per mode (`kept_for(mode)`); calibration readings form their own set (`calibration_reading(mode)`, published only).
- `event_fit.py`: the fit job (pure delay, first-order lag, `a`, losses `b`; numpy/scipy lazily imported) and the agreement rule; `fit_response`: profile grid theta x tau_e (bounded scalar search of `b` per cell), Nelder-Mead polish within the grid bounds, residuals at the level crossings, chi-square range of theta and S with n = window after the heat step / S (>= 1), rejects (theta or tau_e on the upper bound, rms > 2 sensor steps, ...); tau_e on the 60 s lower bound accepted, flagged `tau_e_lower_limit` (with theta under `THETA_FLOOR_S` too, `response_model.too_fast`: kept, confirms nothing).
- `response_model.py`: `ResponseModel`, dead time theta and response time constant tau_e (emitter, air and nearby mass) per mode (median of 7 events, prediction rms of the model in force on each fed event, theta = tau_e = S/2 when no split_ok event, confidence, `_confirms` gating every agreement (not `too_fast`, no calibration event unclear against a seed: saved `confirms: False`), calibration replacement, outliers pending until confirmed and the load-time repair of a model saved before that rule, seed of a state saved without it, peak samples), published only; `event_reading.py::ModelReader` feeds it from every event on its own continuous record and job (regulation events: balance rules, SmartPI in control, window heat + 6 H; every source: window cut at sunrise, daylight = heat step out of darkness or < 3 H dark, shown and fed only as a mode's first event until a dark one, via `quiet_periods/solar.py`; except the events of a pulse the user asked for, `MeasureEvent.requested` from `LearningStart.event_requested`: never daylight, no sunrise cut). Owned by `LearningStart` (`model`, `model_reading`), saved as `response_state`.
- `temperature_history.py`: `TemperatureHistory`, raw and filtered room temperature history; created by `SmartPI` as `learn_win.temperatures`, written by `DeadTimeEstimator.update`, read by the learning window, anticipation, pulses and calibration.
- `starting_values.py`: `StartingValues`, `a` and `b` standing for the learning's own until it has them (`a` once per mode, `b` with the first hand-over); the warm-up credit.
- `learning_start.py`: `LearningStart`, option `learning_start` (bootstrap or direct; the configured start and the start of the learning in progress), phase of the algorithm, source of the command, hand-over of the kept values per mode, the calibration request and its end (`request_calibration`), saved keys; `command_is_on_off`; `public()` builds `live.learning.start`, `calibration_public()` builds `live.calibration`.
- `pulse_timing.py` (quiet window, `SetpointLog`), `auto_calibration.py` (`AutoCalibration`, automatic calibration while the response model is not confirmed), `calibration_report.py` (end-of-calibration event and notification, called by the handler): `algorithm-room-model.md` section 2b.
- `measure_pulse.py`: `MeasurePulse`, the light measurement pulses of the direct start (three per mode) and of a calibration (own count); chosen by the user option `smart_pi_learning_start`, which `handler.py` passes as `SmartPI(learning_start=...)`.

**Calibration**
- `calibration.py`: `Calibration`, held by `LearningStart`: the calibration on request (requests and refusals, pulse limits, end rules, 48 h limit, dead times measured, correction rule and its switches, persistence, plain summary); the automatic calibration is in `auto_calibration.py`.

**Feed-forward**
- `feedforward.py`: FF1 holding power (the learned b / a), its warm-up factor and the transfer of a calibration step into the integral (`LearnedStepTransfer`).
- `ff_ab_confidence.py`: reliability policy of a, b (OK / degraded / bad).

**Restart bridge**
- `restart_bridge.py`: one decision on whether a stop (reload/restart) can be bridged; `save`/`load`.

**Diagnostics / history**
- `diagnostics.py`: `build_published_diagnostics`: live tree, one `_build_*` per section.
- `diagnostic_history.py`: `build_diagnostic_attributes` / `build_history_diagnostics`: HA attribute envelope.
- `diagnostic_summary.py`: `build_summary`, the plain `live.summary` block, a pure function of the published tree.
- `config_fields.py`: `FIELDS` table of the entry settings and `validate_patch`, shared by the config flow and the dashboard.
- `dashboard.py` / `dashboard_api.py`: VTherm dashboard UI plugin declaration (static path, `register_ui_plugin`) and the admin WebSocket commands `vtherm_smartpi/config/get|save|scope`. The UI sources are in `ui/` (TypeScript, Lit, Vite; the regulation page charts the recorded `history` attribute with `@kipk/ha-better-history` under the tag `vtherm-smartpi-history`); the built module `www/vtherm-smartpi.js` is committed and checked by the `Dashboard UI` workflow.

**VT glue / misc**
- `device_link.py`: device-registry helpers for config entries.
- `compatibility.py`: VT version guard before registration.
- `timestamp_utils.py`: monotonic <-> wall-clock conversion for persistence.
- `job_abort.py`: stop signal for executor jobs.

**`room_model/`** (air-wall-emitter model: forecasts and diagnostics, observation only)
- `manager.py` orchestration (event loop), `jobs.py` executor jobs (numpy/scipy), `identification.py` output-error fit, `energy_balance.py` daily static model, `gates.py` publication rules, `periods.py` fit periods, `observer.py` Kalman observer, `model.py` discretisation, `linalg.py` small matrices, `emitter.py` applied-command timeline, `feedforward.py` holding power, `scoring.py` forecast errors, `public.py` user-facing values, `const.py` rule constants.

**`room_history/`** (recorded signals and quiet-period catalogue for the room model; built only with the experimental option `smart_pi_room_model`, off by default: `SmartPI(room_model=...)` creates the history and the model; numpy/scipy lazily imported)
- `manager.py` `RoomHistoryManager` (status, recording, catalogue, daily sun scan job, persistence), `history.py` `RoomHistory` bounded signal history, `signals.py` binned signals for the fits, `clock.py` `LocalClock`, `deps.py` lazy numerical deps, `const.py` `HISTORY_*` constants.

**`quiet_periods/`** (stretches without sun, constant setpoint, valid data; pure Python + astral)
- `selection.py` period selection, `solar.py` sun position / darkness intervals, `const.py` constants.

## 4. Tests (`tests/`, pytest, `asyncio_mode = "auto"`)

Find a test by module name: `tests/test_<module>.py` or `tests/test_smartpi_<topic>.py`.

| Area | Files (glob) |
|---|---|
| Root modules | `test_config_flow`, `test_factory`, `test_init_lifecycle`, `test_services`, `test_sensor`, `test_valve_config_check`, `test_device_link`, `test_vtherm_compatibility`, `test_handler_*`, `test_smartpi_handler_*`, `test_smartpi_vt_recalculate_contract` |
| Control core | `test_smartpi_{antiwindup,bumpless_transfer,control_law,feedback,gain_transfer,governance,guards,guard_cut_*,integral_hold,max_on_percent,pause,shedding,robustness*}`, `test_algo_{deadband_hysteresis,off_mode}` |
| Setpoint / deadband | `test_smartpi_setpoint*`, `test_algo_setpoint_boost`, `test_smartpi_deadband_output`, `test_smartpi_near_band_unwind`, `test_smartpi_nearband_model`, `test_smartpi_valve_curve`, `test_smartpi_valve_runtime_sync` |
| Measurement events | `test_smartpi_{peak_search,measure_event,event_reading,starting_values,learning_start,start_per_mode,response_model}` |
| Learning A/B | `test_ab_window_balance`, `test_smartpi_ab_*`, `test_smartpi_learning_*`, `test_learning_outcomes`, `test_smartpi_b_heat_learning_guard`, `test_smartpi_hysteresis_learning`, `test_smartpi_tin_history_coverage` |
| Dead time / emitter lag / calibration | `test_smartpi_deadtime_*`, `test_smartpi_power_steps*`, `test_smartpi_passive_cut_gate`, `test_smartpi_calibration*` |
| Feed-forward | `test_smartpi_feedforward`, `test_room_model_feedforward` |
| Restart | `test_restart_bridge*`, `test_smartpi_restart_*` |
| Assistant tools | `test_llm_tools` (real `hass` with registry entries, fake Recorder reader) |
| Persistence / diagnostics | `test_algo_persistence`, `test_handler_persistence`, `test_diagnostic_history`, `test_published_diagnostics_schema` |
| Room model | `test_room_model_*` (helper `room_model_sim.py`) |
| Room history, quiet periods | `test_room_history`, `test_quiet_periods` |
| Regulation reference | `test_regulation_reference` (helper `regulation_sim.py`) |

Support files:
- `conftest.py`: adds repo, `tests/`, sibling `vtherm_api/src` and `versatile_thermostat` to `sys.path`; the `pytest-homeassistant` plugin registers itself (entry point; `-p no:respx` in `pyproject.toml` keeps httpx from loading before Home Assistant); fixtures `fake_runtime`, `fake_handler_runtime`; autouse custom-integration enabling.
- `fakes/fake_thermostat_runtime.py` (`FakeThermostatRuntime`), `fakes/fake_cycle_scheduler.py`.
- `helpers.py`: e.g. `force_smartpi_stable_mode(algo)`.
- `fixtures/published_diagnostics_paths.json`: expected key paths of the published live tree, checked by `test_published_diagnostics_schema.py`. After an intentional tree change regenerate with `SMARTPI_UPDATE_DIAG_PATHS=1 python -m pytest tests/test_published_diagnostics_schema.py`.
- `fixtures/regulation_reference.json`: pin of a closed-loop regulation run (`test_regulation_reference.py`).

## 5. Where do I change X?

| Task | Files |
|---|---|
| Add a published diagnostic field | builder in `smartpi/diagnostics.py` (`_build_*`); regenerate `tests/fixtures/published_diagnostics_paths.json`; document in `documentation/{en,fr}/diagnostics.md` and `cards/` if shown; keep user-facing values plain (see `room_model/public.py`) |
| Change what the sensor attributes contain | `smartpi/diagnostic_history.py`, `sensor.py`, `test_diagnostic_history.py`, `test_sensor.py` |
| Add or change an assistant (LLM) tool | `llm/tools.py` (class and schema), logic in a small `llm/` module, registration in `llm/__init__.py::async_get_tools`, prompt fragment there; `test_llm_tools.py`; docs section "Assistant tools (LLM)" in `documentation/{en,fr}/vtherm_smartpi.md`. A new recorded `history` series is picked up by `get_history` by itself (`llm/history.py::HISTORY_PATHS`); presets and `explain.py` read named series |
| Add a config option | key and default in `const.py`; field in `smartpi/config_fields.py::FIELDS` (bounds, section, scope); form field in `config_flow.py`; read in `handler.py::_resolve_effective_config` / `init_algorithm`, pass to `SmartPI`; labels in `translations/en.json` and `fr.json`; docs `documentation/{en,fr}/vtherm_smartpi.md`; tests `test_config_flow.py`, `test_handler_effective_config.py` |
| Change a gain rule | `smartpi/gains.py` (and constants in `smartpi/const.py`); tests `test_smartpi_gain_transfer.py` |
| Change learning acceptance / governance | `smartpi/learning_window.py`, `smartpi/governance.py` (matrix in `smartpi/const.py`) |
| Change a/b estimation | `smartpi/ab_estimator.py`, `ab_window_balance.py`, `ab_aggregator.py` |
| Change feed-forward | `smartpi/feedforward.py`, `ff_ab_confidence.py` |
| Change the hot-water heating curve | `smartpi/water_curve.py` (factor, conversions, flags), `smartpi/water_transition.py` (unit change), wiring in `algo.py` (`self.water.*`), `config_flow.py` (`thermostat_water_curve` / `water_curve` steps) |
| Add a persisted state field | `save_state`/`load_state` of the owning component (new key optional with a neutral default on load); wire it in `algo.py::save_state`/`load_state` only if the component is new; tests `test_algo_persistence.py` / `test_handler_persistence.py`; storage keys live in `state_store.py` |
| Add a persisted store (separate file) | new class in `state_store.py`, load/save wiring in `handler.py` (see `_history_store`) |
| Add a service | name in `const.py`; registration in `__init__.py::_register_services`; method `service_*` in `handler.py`; `services.yaml`; `translations/{en,fr}.json` `services`; `test_services.py`; docs |
| Add a Repairs issue | `valve_config_check.py` or `smartpi/compatibility.py`; `translations` `issues`; tests |
| Change the landing on the setpoint (anticipation) / boost | `smartpi/anticipation.py` (rule), `algo.py::SmartPI.calculate` (wiring), `smartpi/setpoint.py` (boost) |
| Change restart behavior | `smartpi/restart_bridge.py`, `handler.py` (`_restart_exclusion`) |
| Add a numerical learning job | new module in `smartpi/<pkg>/jobs.py` style (snapshot in, plain data out, executor, `job_abort.check`); numpy/scipy imported lazily in the job only; give its manager `active`, `async_run`, `stop`, `dirty` and add it to `SmartPIHandler._learning_jobs` (one background loop runs them one after the other) |
| Change the peak search after a cut | `smartpi/peak_search.py` only (its constants `EVENT_PEAK_*` live in `const.py`); callers are `measure_event.py` and `deadtime_estimator.py` |
| Change what a heating event is (rest, phase, cut, source) | `smartpi/measure_event.py`; consumers pick events by source (`event_reading.py`: `EventReader`, `ModelReader`) |
| Change the fit of an event or the agreement rule | `smartpi/event_fit.py` (fit), `smartpi/event_reading.py` (windows, queue, kept values) |
| Change the response model (theta, tau_e) | `smartpi/response_model.py` (aggregation, publication, seed), `event_reading.py::ModelReader` (admission), `event_fit.py::fit_response` |
| Change the starting values, their release or the warm-up credit | `smartpi/starting_values.py`, hand-over in `smartpi/learning_start.py`, release calls in `smartpi/ab_estimator.py` |
| Change the start of the learning (bootstrap or direct) | `smartpi/learning_start.py`; `algo.py` only wires it (`self._start`); the user option `smart_pi_learning_start` lives in `const.py`, `config_flow.py` (selector), `handler.py` (one argument) and the translations (labels, descriptions, selector values) |
| Release / CI | `.github/workflows/*.yml`, `manifest.json`, `CHANGELOG.md` |

Rules for any user-visible change: update `documentation/en` and `documentation/fr` together; docs describe the current behavior only.

## 6. Size and modularization rule

`algo.py` and `handler.py` stay thin. New logic goes into a new or existing module under `smartpi/`; `algo.py` only wires it (construct, call, persist, publish), and `handler.py` only bridges VT. They may grow by the wiring a feature needs; factor it as well as possible (one call per hook, extract before adding).

Current sizes (lines): `algo.py` 2152, `handler.py` 760, all of `custom_components/vtherm_smartpi/smartpi/` (including subpackages) 21606. Largest `smartpi/` files: `ab_estimator.py` 1329, `learning_window.py` 1030, `deadtime_estimator.py` 879, `event_reading.py` 753.

## 7. Names that do not exist (do not look for them)

Mentioned by stale notes, absent from the code:
`reference_governor.py`, `reference_governor_authority.py`, `reference_governor_runtime.py`, `governor_falsification.py`, `braking_release.py`, `integral_guard.py` (its resume hold lives in `smartpi/resume_hold.py`), `eris_tuning.py`, `ff_trim.py`, `ff3.py`, `thermal_twin_1r1c.py`, `command_ownership.py`, `gain_observation.py`, `trajectory.py`, `recovery_plateau.py` (the setpoint trajectory and its plateau detector; the landing is the anticipation), `stop_peak.py` (the peak after a cut is `peak_search.py`).
