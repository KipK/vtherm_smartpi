# Branch status: workstreams, open questions, next steps

BRANCH-SPECIFIC index of the branch it lives on (here `master`, carrying the redesign toward the 1.0). Short index only, at most 60 lines: one to three lines per item (goal, state, next step). Narratives, bench numbers and field follow-ups live in the local task folders (`.agents/local/tasks/`, unversioned); outcomes go to `decisions.md`. On a merge, resolve it to the merged result.

## What this line contains beyond the released 0.6.7 (`0.6-hotfixes`)

- Slope anticipation in HEAT and COOL, the one mechanism of the approach to the setpoint (the setpoint trajectory and its two options are gone).
- Restart bridge and hold of the previous command while the indoor temperature is missing.
- One response model per mode (dead time theta, response time constant tau_e) read by the a/b learning, the holds, the anticipation horizon, the calibration limits and the room model; the dead time after a stop, the heating balance, the emitter lag (T_ar) learning and the ramp-asymptote estimator are deleted.
- One measurement event and one reader giving starting values; learning start option (bootstrap by default, or direct pulses).
- Calibration by pulses (on request, and automatic once after an upgrade); the former automatic calibration is deleted.
- Room history, quiet periods and room model, observation only: the holding power is always the learned `b / a`.
- Learning block (pause, disturbance, heating unavailable); FF2, FF3, thermal twin and command ownership removed.
- Hot-water heating option (command in power at a reference water temperature with a water sensor; no feed-forward without); Home Assistant 2026.11 minimum.
- Valve curve set by two openings measured by hand (last cold, hot radiator); the knee demand is a constant.

`CHANGELOG.md` `[Unreleased]` lists them in user wording; mechanisms in `decisions.md`, details in `algorithm-core.md` and `algorithm-room-model.md`.

## Workstreams

- **1.0 finish** (current): docs, cards and README aligned with the code; states saved by 0.6.7 and 0.7 load in `tests/test_saved_state_upgrade.py`. Known and left: a saved `None` estimator value makes the load fail (strict xfail, as in 0.6.7); a 0.6.7 bootstrap on/off output is not resumed at the upgrade. Docs and cards use two timing names only (dead time, emitter lag) with a glossary. Release notes drafted (local to the maintainer). Next: at the tag, move `[Unreleased]` under `[1.0.0]`, then the 1.0 release.
- **Calibration by pulses**: the code with the owner's fixes is unit-tested; its bench is pending. The automatic calibration after an upgrade and the calibration report are not yet run in the field or benched.
- **Hot-water option on a fixed-temperature supply**: the docs offer the option with a water sensor for any supply whose temperature varies (boiler or tank whose water can drop); not benched yet. Next: harness cells with a fixed supply and its drops (boiler off, hot-water priority, tank shedding), switch and valve, option off / sensor / sensor with the heating-unavailable entity.
- **Field follow-up of this line**: anticipation (horizon, correction, no command swings or steps once settled; owner: attribute the command jumps of a field history before touching the fade ramp, where P reacts at twice Kp between c and 2c; per-tick attribution on four rooms: no fade-ramp jump; settled-room chatter is P on 0.01 C steps through the deadband-edge P option (kp/100 points per step, c = 0, integral frozen); large swings are anticipation and P in equal parts on real moves), response-model outliers after the repair at load, direct start (`a` gate lock, `b` in fast rooms). Items and readings in the local task notes.

- **Calibration across heating cuts** (field request, owner: before the 1.0): entity blocks postpone the calibration, pulses wait while a heating cut is expected (in the code, unit-tested). The zero-delivered-power variant (readings and events through a cut) was rejected by its screening bench (published emitter lag far too short in scheduled-cut rooms, no calibration gain): owner to confirm; nothing of it is in the code.

- **Deadband slow integral**: in the code (setting 0-100 %, default 25 %; the damped-P option removed), from a frozen bench (`decisions.md`). Next: field check on a valve room with coarse steps (slow swing across the deadband expected instead of the offset at the edge).

## Next steps (owner's order)

1. 1.0 finish (above).
2. After the 1.0: bench valve neighbour dithering (alternate the two valve steps around the holding command within the cycle) against the deadband slow integral alone, to shrink the slow swing on coarse valve steps.
3. Offline study of learning `b` at medium command (day and night apart). Unverified whether still wanted after the 1.0 release.

## Open questions for the owner

- A heat-need observer replacing the error integral: on hold until field results of the anticipation.

## Process notes for this line

- Every regulation/learning change is a frozen declaration, screened first (`../workflows/benchmarking.md`); the bench harness is local to the maintainer.
- Equinox follow-up: published paths added, removed or renamed on this line must be recorded for the Equinox branch that follows this line (the maintainer keeps the list locally).
