# REPORT-ev: evaluation design thinking (ADR 0064)

Branch `feat/ev`. Goal: the interviewer and the planner think like an experienced engineer on tasks that test, evaluate or benchmark something, without the owner dictating the cases. Distilled from the TR-463 worked example into ten general moves.

## What was done

- `src/prompt/eval-moves.ts`: the ten moves, each with a "when it applies" trigger (case matrix, hold-out, per-item scoring with a zero-tolerance dimension, judge for taste only, record once and replay offline, cost caps and isolation, ownership and authority, evidence discipline, honest scope, earlier work).
- `src/prompt/eval-design.ts`: `EVAL_DESIGN` (569 words, intro with apply/skip triggers, numbered checklist, outro), `EVAL_DESIGN_TITLE`, `evalDesignSection(text)` (empty unless the text is about evaluation), re-exports `involvesEvaluation`. Exported also from `src/prompt/index.ts`.
- `src/prompt/eval-detect.ts`: `involvesEvaluation(text)`, English regexes and Russian stems.
- Interview: `skills/gaffer-intake/SKILL.md` section "Tasks that must be evaluated" (compact checklist, propose-with-default rule, one bundled "Use these defaults for the evaluation design? [yes / adjust / keep it simple]" question, the single follow-up questions for budget cap, hold-out share, zero-tolerance dimension, forbidden things, earlier attempt, and what the brief must then contain). No existing rule changed. `src/intake/prompt.ts` appends the checklist only when `involvesEvaluation(request)`.
- Planner: `src/plan/eval-rules.ts` (7 rules: matrix + frozen hold-out before any fix, baseline before fixes, fixes depend on the baseline, record-and-replay task, final report, criteria name dimensions and the zero-tolerance one, per-task cost cap or "offline, free", local stand or synthetic data only) and the checklist, added by `src/plan/prompt.ts` only when `involvesEvaluation(goal + notes)`. Always-on sentence in "Your job": look for earlier work on the goal and say in the summary whether the plan continues or replaces it.
- Soft hint: `src/plan/eval-hint.ts`, `proposePlan` returns `hint` on an accepted plan, `src/plan/accepted.ts` builds the tool answer ("Plan accepted ... Consider: ..."), `src/server/planner.ts` uses it. `validatePlan` untouched.
- ADR 0064 and its index row, FORK.md section.

## Tests

New: `src/prompt/eval-design.test.ts` (detector true/false in English, Russian, plain code, ops; checklist size 400-600 words, pinned move names and order, triggers; SKILL.md section, bundled question, topics, every move named, old rules still present), `src/plan/eval-hint.test.ts`, additions to `src/plan/prompt.test.ts`, `src/plan/propose.test.ts`, `src/intake/prompt.test.ts` (gating, byte-identical outside evaluation by swapping the goal and stripping the block), `test/sim/evaldesign.sim.test.ts` (scripted planner through the planner sim world: thin plan for an evaluation goal gets the hint and still reaches review, complete plan gets none and runs in order, plain goal gets neither the rules nor a hint, notes alone trigger it).

Checks: both `tsc` projects clean, `biome check` clean, `vitest run src test/sim` 376 files / 2763 tests green (includes `bundle-safe`). test/integration not run (as instructed). Of three full runs, two were green and two showed one failure (the same test both times it failed: `src/board/project-handlers.test.ts` "colours projects by the order they were created"; the file is untouched by this branch; run alone it fails about half the time on the base commit 25d2140 as well, so it is a pre-existing flake; not investigated).

Mutation checks (each applied by hand, tests run, change reverted): detector always false (28 failed), always true (18), Russian removed (9), planner rules never added (4), always added (2), notes ignored (2), earlier-work sentence removed (3), interview block always added (2), hint ungated (3), hint always null (6), hint ignores notes (2), `proposePlan` drops the hint (3), SKILL section renamed (2), bundled question reworded (1), a move renamed (1; the first attempt survived because the test used the module's own names, so the names are now pinned in the test).

## Decisions

- Detector is conservative on words common in plain work: `test`, `regression` alone, `metrics`, `evaluator`, bare `оценка`/`метрика` do not trigger; `regression gate|suite|run`, `оценка качества|модели`, `метрики качества` do. Known accepted false positives: `evaluate` in everyday use, `прогон`, `кейс`, `classification`.
- Hint fires when any of hold-out, baseline, replay is missing (not only when all three are), and names the missing ones. It never refuses; wording keeps "stop" if the planner leaves the plan.
- The checklist is added to the planner prompt together with the rules (knowledge plus structure); the planner reads goal and notes only, not the feedback of a rewrite round.
- Direct import `../prompt/eval-design.js` from `src/plan` and `src/intake` (precedent: `src/evaluator` imports `../prompt/triz.js`), to avoid pulling the whole prompt index.
- ADR number 0064 as asked (0063 is not in this branch).
- `vitest --poolOptions...` from the brief no longer exists in this vitest (5.0.5); `--maxWorkers=4` used instead.

## Not done

- Not run: `test/integration` (Postgres), a real planner or interview thread with a live model, so whether a real model follows the new section and rules is untested; only prompts, tool answers and the scripted planner are tested.
- `src/intake/validate.ts` unchanged: the brief is not refused when an evaluation request lacks a hold-out criterion or a spend gate (the skill asks for it; a hard check would be a follow-up and was out of scope). `approve.ts`, `deps.ts`, `contract-intake.ts`, `app/intake/brief-*` untouched.
- No live plugin, live data, `bb` write command, build/reload or push touched.
- Detector is keyword-based: unusual phrasing is missed, and Russian stems match inside words.
