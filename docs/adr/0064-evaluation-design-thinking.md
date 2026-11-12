# ADR 0064: Evaluation design thinking in the interview and the planner

## Status

Proposed

## Context

A task to test, benchmark or evaluate something (an LLM module, a classifier, a pipeline, an integration) was only well specified after an owner added, over several turns and with another agent's help, the moves of an experienced engineer: a case matrix with hostile corners, a frozen hold-out, per-item scoring with a zero-tolerance dimension, a judge model only for taste, record once and replay offline, cost caps and isolation, authority, a baseline before the fix, honest scope and a look for earlier work. The interviewer and the planner did not bring these moves themselves; a thin brief or plan produced an unreliable benchmark.

## Decision

1. One reusable checklist, `src/prompt/eval-design.ts` (the ten moves in `eval-moves.ts`, 400-600 words as prompt text), each move with a "when it applies" trigger. A detector `involvesEvaluation(text)` (`eval-detect.ts`, English and Russian phrases) decides whether it is relevant. Words that are common in plain work (`test`, `regression` alone, `metrics`, `evaluator`, a bare `оценка`) do not trigger it.
2. Interview: `skills/gaffer-intake/SKILL.md` gets a section "Tasks that must be evaluated" with the compact checklist. The interviewer PROPOSES the moves as options with a recommended default, preferably as one bundled question ("Use these defaults for the evaluation design?") inside the existing 8-question budget. `src/intake/prompt.ts` appends the checklist only when `involvesEvaluation(request)`.
3. Planner: `src/plan/prompt.ts` adds an "Evaluation work" rule set (`eval-rules.ts`) and the checklist only when `involvesEvaluation(goal + notes)`: a matrix and frozen hold-out task before any fix, a baseline before the fixes, a record-and-replay task, a final report, criteria that name the scoring dimensions and the zero-tolerance one, a cost cap or "offline, free" on every task.
4. A soft hint, not a refusal: when the goal is about evaluation and the plan never mentions a hold-out, a baseline or a replay, `proposePlan` returns `hint` and the tool answer adds "Consider: ...". `validatePlan` is unchanged.
5. Always, for every goal: the planner's job text tells it to look for earlier work (open PRs, branches, tickets, notes) and say in the summary whether the plan continues or replaces it.

Prompts of a goal or request that is not about evaluation are byte for byte as before, except the one added sentence of point 5.

## Alternatives

Prompt-only guidance without the skill: rejected, the skill is the interviewer's only standing instruction. Enforcing the moves in `validatePlan`: rejected, a false hit of the detector would then refuse a good plan. An LLM classifier for "is this about evaluation": rejected, cost and nondeterminism for a hint-level decision.

## Consequences

An evaluation goal produces a longer prompt (about 600 words more) and a longer plan: matrix, baseline, fixes, replay and report. The detector can miss an unusual phrasing (the moves are then simply not proposed) or hit a plain task (the advice is then noise); both cost little. The planner's "Consider:" can make it resubmit once.
