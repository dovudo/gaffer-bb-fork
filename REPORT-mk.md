# REPORT-mk: problem-solving methods (ADR 0062)

## Done
1. KT MUST/WANT: `priority` on criteria (default must, old stored contracts read as must), at least one must required; done needs musts only; wants excluded from stall/progress/cycle counts; "(want)" in anchor, evaluator prompt, round todo, CLI/text view, comment, detail panel; MUST/WANT toggle in the brief editor.
2. KT problem analysis: `analysis` in gaffer_verdict (IS/IS NOT What/Where/When/Extent + cause + test); required by the tool when the report stops the task (second stalled round, last round, second major drift), derived from counters the effect puts in the round context; table in the stop comment; reason carries cause/test and points at the comment; investigate prompt asks for the same structure.
3. TRIZ: the forced "Different approach required" `next` must contain Contradiction / Ideal final result / Try with a named principle; refusal prints the 10-principle list; seed shows contradiction and IFR first; the evaluator prompt shows the list only when the last round already moved nothing.
4. Interview: SKILL.md pre-mortem and IDEF0 rules; brief `risks` with validation; `gaffer_intake_propose` refuses a brief missing Inputs/Controls/Outputs/Mechanisms; brief card shows four groups + risks.
5. ADR 0062 + index row, FORK.md section.

## Decisions
- Evaluator prompt cannot know before judging whether a round will be stuck, so the TRIZ template is taught by the tool refusal; the list is in the prompt when `evalPivoted` (differentApproach). The analysis paragraph is in the prompt only near a stop (stalled>=1, majorDrift>=1, last round).
- ICOM from existing fields: Inputs = description >= 20 chars; Controls = any of outOfScope/gates/assumptions; Mechanisms = runbook or any non-owner criterion. `risks` optional (default []), but each entry is validated. The editor uses the same validation, so Approve is blocked for a brief missing a part.
- Cycle view counts musts only (matches evalProgress).
- Analysis is accepted but not required when the loop goes on. Drift/owner-nonblocking paths covered the same as continue.
- No migration added.

## Tests / mutation checks
New: src/contract/priority.test.ts, src/evaluator/methods.test.ts, src/prompt/methods.test.ts, src/intake/methods.test.ts, src/ui/methods.test.ts, test/sim/methods.sim.test.ts. Updated existing tests for priority field, TRIZ template and required analysis.
Mutations killed (12/12 after adding a drift test): remove must filter in done; passedIds counts wants; analysis never required; TRIZ check off; ICOM check off; risk validation off; differentApproach always on; stopRisk always on; want mark removed; at-least-one-must off; analysis dropped from drift reason.

## Not verified
App components (.tsx) were not rendered or built; only typechecked. No `bb plugin build`. test/integration not run. Prompt byte-identity is asserted by absence/equality tests, not a golden snapshot of the old text. Slow machine: some existing tests (planner-clone, settings, gates sim combos) timed out at 60s in early runs; see final run.

## Merge-conflict files
docs/adr/README.md, FORK.md, src/contract/*, src/evaluator/{validate,decide}.ts, src/effects/evaluate*.ts, src/prompt/{evaluator,round}.ts, src/intake/{validate,types,schema}.ts, app/intake/*, src/ui/index.ts.
