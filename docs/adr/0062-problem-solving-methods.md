# ADR 0062: Problem-solving methods in the contract and the prompts

## Status

Proposed

## Context

The loop of ADR 0050-0052 judges a task by its criteria, sends the builder back, and stops a task for a person when it stalls, runs out of rounds or drifts twice. Three weak spots remain: every criterion blocks `done` alike; a stop gives the person a list of what is not passed but no diagnosis; and the "Different approach required" round only says "try something else". The interview also does not look for the ways the task may fail, nor check that the brief is whole.

## Decision

Four established methods, each one small and enforced by code (a tool refusal), not by hope.

1. **Kepner-Tregoe decision analysis: MUST and WANT.** A criterion has `priority: "must" | "want"` (default `must`; a stored contract without it reads as `must`). `done` needs every must passed; a want is judged, shown and reported but never blocks `done` and never counts for the stall rule. At least one must is required. Lives in `src/contract/{types,schema,priority,anchor,view}.ts`, `src/evaluator/{validate,progress,decide}.ts` (`doneProblems`, `passedIds`, `openIds`), `src/effects/evaluate-comment.ts`, `src/board/cycle.ts` (counts musts), prompts `src/prompt/{evaluator,round}.ts`, panel `app/detail/contract`, editor toggle `app/intake/criteria-editor.tsx` (`togglePriority` in `src/ui/methods.ts`).
2. **Kepner-Tregoe problem analysis on a stop.** When a report would stop the task for a person (a second round that moved nothing, the last round, a second major drift in a row) it must carry `analysis`: an IS / IS NOT table for What, Where, When, Extent, the most likely cause and the cheapest test. The tool tells such a report from the counters the effect puts in the round context (`stalled`, `majorDrift`, `maxRounds`; `src/evaluator/stop.ts`, `validate.ts` `analysisProblems`). The table is written into the stop comment (`analysisText`, `evaluate-comment.ts`); the `needs_human` reason carries the cause and the test and points at the comment (`decide.ts`). The investigate effect asks for the same structure (`src/effects/investigate.ts`).
3. **TRIZ in the different-approach round.** The `next` that the stall rule forces must be "Different approach required: ... Contradiction: ... Ideal final result: ... Try: <principle named and applied>"; the tool refuses it otherwise and prints the ten-principle reference (`src/prompt/triz.ts`, `validate.ts` `continueProblems`). The fresh round's seed shows the contradiction and the ideal final result first (`src/prompt/round.ts`). The evaluator prompt carries the reference list only when the last round already moved nothing (`differentApproach`).
4. **Kepner-Tregoe potential problem analysis and IDEF0 in the interview.** The skill (`skills/gaffer-intake/SKILL.md`) asks for a pre-mortem; the brief records `risks: [{risk, handledBy}]`, `handledBy` a criterion id, `gate`, `assumption` or `outOfScope`, each checked to exist (`src/intake/validate.ts`). The brief must cover the four IDEF0 parts, read from existing fields: Inputs (description), Controls (outOfScope, gates, assumptions), Outputs (criteria), Mechanisms (runbook, or a criterion checked by command or inspection); `gaffer_intake_propose` refuses a brief missing one and lists it (`src/intake/icom.ts`). The brief card shows the four groups and the risks (`app/intake/icom-summary.tsx`, `icomGroups` in `src/ui/methods.ts`).

Prompts and comments are byte for byte as before for a task with only musts, no stop and no use of the new fields.

## Alternatives

Prompt-only guidance: rejected, an evaluator that agrees too easily is the failure the loop exists to stop. A new stored table for analyses: rejected, the comment and the reason carry it.

## Consequences

Stored contracts gain a `priority` field on the next write; old ones read as musts. An evaluator report at a stop is refused until it has an analysis, so a stop costs one more tool call. The interview refuses briefs with an empty Controls or Mechanisms part. A builder told to "try inversion" still may not move the criterion; then the stop carries the analysis.
