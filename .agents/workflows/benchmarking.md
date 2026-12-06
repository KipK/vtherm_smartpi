# Benchmarks (simulation studies of regulation and learning)

Benches run with the `vtherm_bench` tool (separate repository, command `vtbench`; its `AGENTS.md` is the usage guide): a bench is a folder with a declaration file (arms as git refs of this repository with an optional patch, cells from its plant/emitter/sensor/actuator catalog, timed events, seeds, metrics, rules), frozen before the lot and evaluated by the tool, with a live HTML report. The older local drivers (`tools/`, gitignored) are superseded. This file is the method.

## Method

1. **Declare first** with `../templates/bench-declaration.md`: question, arms (baseline + variants, each a code ref or a knob), cells (plant x emitter x sensor x scenario), seeds, rules, verdict logic. Freeze it (hash or commit) before the first run. Never relax a rule after results. A second pre-frozen verdict may encode accepted deviations when re-declaring on a new base.
2. **Two stages.** Stage 1 screening on the recommended configurations (switch, valve, quantized variants), five plant models (exact, a +-20 %, b +-20 %), HEAT and COOL, decision scenarios: about a third of the runs. Failing variants stop there. Stage 2 full confirmation only for a variant about to be adopted.
3. **Rule grid** (A strict / B comfort / C false value): see `../context/principles.md`. Measure the seed noise floor first; tolerances never below twice the floor; undetermined = add two seeds. HEAT decides; COOL only reported; slow/coarse sensor cells reported only; runs that never leave bootstrap for lack of demand do not block; stratify overshoot by bootstrap-exit delay.
4. **Realism.** Plants calibrated on winter field values (tau hundreds of hours), emitters with pure delay and inertia, sensors per `../context/field-knowledge.md` (0.01 C on change + short heartbeat; 0.1 C on change + long heartbeat; reporting threshold knob). Check the harness publishes the declared sensor quantum (a rounding to 0.1 C once silently changed every sub-0.1 declaration). A restart cell must hide the sensor on every path during the gap. Size the power margin of an emitter (full power over hold power) so the program is reachable: with a margin of about 1.4 a floor in a room of tens of hours cannot recover a 2 K setback within the day, both arms stay saturated and the cell does not discriminate comfort.
5. **Comparing code versions.** The tool snapshots each arm ref, checks that SmartPI and `vtherm_api` are imported from the snapshot, and drives the arm's own handler through the plugin factory. Its probes read the published diagnostics; the few private names it reads are declared internal probes that fail loudly after a rename, so moving a private attribute means updating the tool's SmartPI adapter.
6. **Frozen-model experiments** seeding a/b histories start in STABLE and never learn the dead time (no bootstrap power steps): inject the dead time or compare end-to-end cold starts.
7. **Metrics reading.** IAE in sun scenarios and setpoint-step scenarios is dominated by uncontrollable or tracking parts; steady-state regulation shows in the steady scenario. A bench rule inherited from an older base must be re-derived if the new base already has a mechanism of the same kind (sign of the expected difference may flip).

## Running

- One bench at a time (CPU bound). Never two at once, including from subagents.
- Launch as a normal background task of the session and wait for the completion notification. No polling, no `pgrep -f` wait loops (it matches itself and never ends), no leftover wait tasks. Use `setsid nohup` only for a run that must outlive the session, and say so.
- `vtbench pilot`, then `vtbench lot` (refuses a failed freeze check, resumes an interrupted lot), then `vtbench eval`; the tool sets single-thread BLAS and stops a lot when free memory runs low.
- Typical cost at two processes: about 60-80 s per 288 h run of the current line; about 300 s for 1.0.0, which always builds the room model.

## Reporting

Verdict table per rule and per group, noise floor, undetermined items, exact commands to rerun, and which results are reported-only. Adoption is the user's decision: a rejected variant under the frozen grid can still be adopted by the user as an explicit exception; record it as such in `../context/decisions.md`.
