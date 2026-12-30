# Branch status: workstreams, open questions, next steps

BRANCH-SPECIFIC index of the branch it lives on (here `master`, released as 1.2.1). Short index only, at most 60 lines: one to three lines per item (goal, state, next step). Narratives, bench numbers and field follow-ups live in the local task folders (`.agents/local/tasks/`, unversioned); outcomes go to `decisions.md`. On a merge, resolve it to the merged result.

## Released

`master` is released as 1.2.1 (`CHANGELOG.md`); mechanisms in `decisions.md`, details in `algorithm-core.md` and `algorithm-room-model.md`. `0.6-hotfixes` holds the 0.6.x line.

## Workstreams

- **Known at the 1.0**: a 0.6.7 bootstrap on/off output is not resumed at the upgrade (0.6.7 saves no restart context): one hysteresis cycle once, accepted and pinned by a test.
- **Calibration by pulses**: validated by the owner on a frozen bench (switch and valve: good model unchanged and no `a` measure erased; heater power x0.7 and emitter lag x2 corrected sooner than by the learning alone, the lag only by the calibration; pulses within their caps). Known cost, accepted: on a valve whose lag doubled, the gains recomputed from the longer lag leave about +0.04 C above the day setpoint inside the deadband (slower approach, deadband integral at a quarter of its rate). Judged on the response model (shipped in 1.1.1): end on two events agreeing on S, automatic calibration while the mode is unconfirmed, notification only when the user can act; unit-tested, bench pending. The automatic calibration and the calibration report are not yet run in the field.
- **Pulses until something is kept** (shipped in 1.0.1): learning pulses beyond three, service pulse in the direct start's stage, restart wait and unheated pulses not counted; unit-tested; a frozen direct-start bench (1.0.0 against master, four cold-start cells) shows no regression and an identical learning stage, but no gain: the simulated learning stage succeeds in two pulses everywhere (the bench has no restart nor occupant disturbance, the field causes of failures). Next: field follow-up of a tester stuck in the learning stage.
- **Hot-water option on a fixed-temperature supply**: the docs offer the option with a water sensor for any supply whose temperature varies (boiler or tank whose water can drop); not benched yet. Next: harness cells with a fixed supply and its drops (boiler off, hot-water priority, tank shedding), switch and valve, option off / sensor / sensor with the heating-unavailable entity.
- **Heating-unavailable entity as zero delivered power** (shipped in 1.1.0): no learning block, water factor held during a cut and following the ramp after it, active windows over a full entity cycle, learning stage limit (`LearningStart.stage_overdue`). Bench (pump-off burner cycles, VT central-boiler loops): learning stage ends in 11-31 h, a within x0.84-1.20. A separate availability channel in the fits (emitter delay on the command only) was benched and not adopted: no better a, one run never left the learning stage. Shipped in 1.1.2: the heat-return dead-time window no longer sets governance HOLD (bench water_short_burner: accepted A windows x4, a unchanged). Open: burner runs under the 5 min water grace give no heating sample, so no first water factor and no `a` (bench run5 cell, both arms). Open: on burner cycles the response model is never published (pulse rise below the fit minimum); calibrations still wait while a cut is expected.
- **Short boiler pauses in the hot-water command** (shipped in 1.2.1): command divided by the measured share of the time with heat, integral free in pauses under 30 min (`decisions.md`); benched, not yet run in the field. Next: field check on a boiler with frequent lockouts (night plateau, overshoot with an oversized emitter).
- **Field follow-up of this line**: anticipation (horizon, correction, no command swings or steps once settled; owner: attribute the command jumps of a field history before touching the fade ramp, where P reacts at twice Kp between c and 2c; per-tick attribution on four rooms: no fade-ramp jump; settled-room chatter is P on 0.01 C steps through the deadband-edge P option (kp/100 points per step, c = 0, integral frozen); large swings are anticipation and P in equal parts on real moves), response-model outliers after the repair at load, direct start (`a` gate lock, `b` in fast rooms). Items and readings in the local task notes.

- **Passive-episode rule of `b`** (shipped in 1.0.2): field check on a slow room (published `b`, share of windows cut, agreement with the heat balance once one is accepted).

- **Deadband slow integral**: in the code (setting 0-100 %, default 25 %; the damped-P option removed), from a frozen bench (`decisions.md`). The integral-only loop in the band swings slowly on a settled room; the opt-in option **Proportional term in the deadband** damps it (`decisions.md`). Next: field check of the option on a switch room and on a valve (valve moves).

- **Fine valve modulation** (shipped in 1.2.0): adopted (`decisions.md`), option off by default for valve thermostats. Next: field check on a thermostatic valve (valve moves, battery, swing).

- **VT opening remap compensated under valve linearization** (shipped in 1.1.0): repair only when not compensable (max closing < 100, valves set differently). Next: field check on a TRVZB with the 3 % threshold.

- **Stage limit without a fitted model** (shipped in 1.1.1): kept values and no fitted response model in 3 days seed the model from the kept lag (`decisions.md`). Open: slow multi-lag floors keep `a`, `b` and the kept lag about a third low (one-lag delivered-power model); a fit rms bound relative to the rise is not studied.

- **Room model option**: the room history and the room model are an experimental option, off by default (`algorithm-room-model.md`). Shipped in 1.0.2 (Equinox hides its room model tab when the block is absent). Next: field check on one room with the option on.

## Next steps (owner's order)

1. Offline study of learning `b` at medium command (day and night apart). Unverified whether still wanted after the 1.0 release.

## Open questions for the owner

- A heat-need observer replacing the error integral: on hold until field results of the anticipation.

## Process notes for this line

- Every regulation/learning change is a frozen declaration, screened first (`../workflows/benchmarking.md`); the bench harness is local to the maintainer.
- Equinox follow-up: published paths added, removed or renamed on this line must be recorded for the Equinox branch that follows this line (the maintainer keeps the list locally).
