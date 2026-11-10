# REPORT-p3: evaluator and loop (phase 3 of `docs/plans/autonomy-loop.md`)

Branch `feat/p3`, worktree `gaffer-stack/wt/p3`. ADR 0052. No dependency added, nothing pushed, no live data touched, no
`bb plugin build|reload|install`, `gaffer-stack/flows/*` untouched. Phase 4 (wait stage) is not done: only its hooks.

## What was done

- **Block `evaluate`** (`BlockKind.Evaluate`, `src/effects/evaluate*.ts`). Params: `done`, `rework`, `human`, `wait?`,
  `plain?`, `reviewers`, `fallback`, `reasoning`, `permission`, `maxRounds` (6), `waitSeconds`, `approvalGraceSeconds`,
  `author` ("Evaluator"). No contract: straight to `plain ?? done`, no thread, no comment, no data change.
- **Evaluator thread**: role `evaluator` (`gafferRole` metadata, preset name `evaluator`), candidates from `reviewers`
  (default: the AI review's pair), fallback, the builder's model skipped, one nudge when it stops without a verdict,
  unavailable -> `needs_human` "Evaluator did not run: ..." (never passes). A git task reads the review copy
  `<worktree>.ai-review` (the AI review's directory, removed after), a task without git the plain directory.
  Changed files come from `git.numstat(worktree, base, HEAD)`; `PROGRESS.md` is read with `git.exec("cat", ...)`.
- **Tool `gaffer_verdict`** (`src/evaluator/`, `src/server/evaluator.ts`, role granted in `src/server/agent-config.ts`,
  still one `.configure(`). Only the evaluator thread the task waits on may answer (table `task_verdicts`, migration 19).
  Refuses, with every problem listed: a criterion not judged; `passed`/`failed` without evidence; `done` with a
  criterion not passed (an owner-kind criterion may stay pending, not fail) or with drift; `continue` without `next`
  naming an open criterion id; a round that moved nothing without "Different approach required:" first; `wait` without
  `waitUntil` (ISO with a zone, future, <= 24 h) or without `waitFor`; `owner` without a question; drift without a note.
- **Verdict applied by the effect** with `recordEvaluation` (the tool only does a dry run through `applyEvaluation`).
  Comment "Evaluator · round N/M: ..." with the criteria, evidence, drift and the next instructions.
- **Routes** exactly as the plan: done -> `done` (or `human` when `gate` or an unconfirmed owner criterion), continue ->
  `rework` (+1 round), wait -> `wait` (data `waitUntil`, `waitFor`; no `wait` param: `needs_human` "wait is not supported
  by this flow"), owner -> `needs_human`, unavailable -> `needs_human`, rounds exhausted / stalled / major drift twice ->
  `needs_human` with the list.
- **Builder side**: `build` param `fresh: true` (new thread each round, the old one stopped); the seed is title, then the
  anchor (`Definition of done`), `Rounds` (PROGRESS.md protocol, narrow-round rule and never-poll rule word for word,
  `src/prompt/autonomy.ts`), `This round` (criteria still to do by id, the evaluator's `next`, read PROGRESS.md and
  DECISIONS.md first). A task without a contract gets a prompt byte for byte as before.
- **Anti-drift in code** (`src/evaluator/decide.ts`, `validate.ts`): data `evalRound`, `evalNext`, `evalProgress`,
  `evalStalled`, `evalMajorDrift` (+ `evalPivoted`, `evalCut`, `waitUntil`, `waitFor`), reset on done, back to backlog and
  on a person's restart; minor drift -> `next` starts with "Revert these unrelated changes: ..."; major -> not credited,
  the second in a row -> person; stall rule with one forced pivot; `maxRounds`; round token slice
  (`src/usage` `roundLimitOf`, `src/lifecycle/round.ts`, sweep hook).
- **Setting `roundTokenLimit`** (default 3 000 000) in project settings: schema, defaults, CLI `--round-token-limit`, rows, UI form.
- **Flows** `flows-proposed/ops.v4.flow.json` and `claude-sol.v8.flow.json`; stages `evaluating` and `waiting` have
  `attention: false`; `waiting` has `wakeNow` (goes back to work), `backlog`, `toHuman`, `cancel`, no `onEnter` (the waker is phase 4).
- Docs: `docs/adr/0052-evaluator-loop-and-drift.md`, a section in `FORK.md`. `docs/adr/README.md` row not added
  (coordinator owns it): `| [0052](0052-evaluator-loop-and-drift.md) | Evaluator loop and drift guard | Proposed |`.

## Decisions (no questions asked)

1. **ops.v4 `plain: "check"`.** The plan says "no contract -> `params.done`". In `ops.v4` `done` is the `done` stage, so a
   task without a contract (a skipped interview) would finish unchecked, unlike ops.v3. I added an optional param `plain`
   (where a task without a contract goes; absent = `done`) and set it to `check` in ops.v4. claude-sol.v8 has no `plain`:
   its `done` is `approval`, the old route. To drop the safety, remove `plain` from ops.v4.
2. **Verdict storage in a table** (`task_verdicts`, migration 19) instead of memory: an engine restart in the middle of an
   evaluation must find the report. Renumber at merge if another branch also adds a migration.
3. **Round semantics.** `evalRound` counts rounds sent back by `continue` only; a `wait` or `owner` does not count.
   `round = evalRound + 1`; a `continue` in round `maxRounds` is "rounds exhausted".
4. **"Moved nothing"** = passed no more criteria than the contract had before the round AND the same set of open
   (not passed) criteria. The first such round requires a "Different approach required:" `next` (the tool refuses a
   `continue` without it); the second in a row stops the task. So "two flat rounds -> stalled, with the pivot round in
   between". Progress clears both counters.
5. **Major drift** counts as a round that moved nothing and is not credited in `evalProgress` (the statuses the evaluator
   judged are still recorded as evidence). Any drift forbids `done`; with drift the verdict is `continue` or `owner`.
   The revert instruction is put first by the code, not left to the evaluator.
6. **Owner-kind criteria** may stay `pending` in a `done`; then the route is `human`. `gate` is the evaluator's flag;
   contract gates alone do not force `human` in this phase (the plan's text), phase 5 may.
7. **Evaluator copy** is the AI review's directory (`<worktree>.ai-review`): both never run at once and stop/cancel/retry
   already remove it. The copy is a detached worktree of the same repository (no read-only mode in bb).
8. **Fresh rounds also on verify/AI-review retries** (they go back to `building`, whose build is `fresh`): a new thread
   with the same round number and the previous `evalNext`; verify `attempts` is reset to 0 for a new round.
9. **Wait** stores `evalNext = "The wait is over: check <waitFor>, update PROGRESS.md."` so the hand action `wakeNow`
   already starts a sensible round. Phase 4 may replace it.
10. **Round slice enforcement**: at an idle event (the turn is over) a builder of a `fresh` stage over its slice is marked
    (`evalCut`, comment) and the stage completes as usual; for a thread still running the existing sweep (every 20
    passes) calls `lifecycle.round`, which stops the thread, marks the cut and completes the stage. The evaluator prompt
    says the round was cut. Only a `fresh` build stage has a slice.
11. **Evaluator timeout** is `waitSeconds` (default 1800); a thread that does not finish is stopped and NOT replaced
    (as in the AI review). A thread that gives no verdict after one nudge is passed over to the next candidate.
12. I added the time now to the evaluator prompt (the tool refuses a `waitUntil` the evaluator cannot compute without it).
13. `lifecycle/budget.ts` RUNNING list got `evaluating` (consistent with `ai_review`); an effect is always running there, so
    there is no behavior test for it (see "not verified").

## Files

New: `src/evaluator/*` (types, schema, validate, decide, tool, progress, mentions, fixtures, index, 3 test files),
`src/effects/evaluate{,-run,-steps,-route,-comment,-reviewers}.ts`, `src/effects/{build-fresh,eval-reset,evaluate-params}.test.ts`,
`src/flow/eval-data.ts`, `src/lifecycle/round.ts`, `src/prompt/{evaluator,round}.ts` + `{evaluator,rounds}.test.ts`,
`src/server/evaluator.ts`, `src/store/{verdicts,sql-migrations-verdicts}.ts` + `verdicts.test.ts`, `src/usage/round-limit.test.ts`,
`src/versions/fresh{,.test}.ts`, `src/spec/roles-evaluator.test.ts`, `src/cli/flow-proposed-evaluator.test.ts`,
`test/sim/evaluate{-world,.sim.test}.ts`, `flows-proposed/{ops.v4,claude-sol.v8}.flow.json`, `docs/adr/0052-...md`.
Changed: `src/blocks/{types,catalogue-agent,stage-keys}.ts`, `src/effects/{params,types,index,build,spawn,claim,workdir,retry,rebuild,rework,simple,merge-done,check-pr,ports,noop-ports}.ts`,
`src/flow/{types-data,index}.ts`, `src/prompt/{autonomy,seed,index}.ts`, `src/server/{agent-config,index}.ts`,
`src/autonomy/sweep.ts`, `src/lifecycle/{index,types,budget}.ts`, `src/store/{index,sql}.ts`, `src/usage/index.ts`,
`src/versions/index.ts`, settings (`src/settings/{schema,defaults,flags}.ts`, `src/cli/settings-{input,options,rows}.ts`,
`src/ui/{types-setup,settings-fields,settings-form}.ts`, `app/settings/field-list.ts`), tests
(`src/cli/flow-proposed-exits.test.ts`, `src/spec/proposed-flows.test.ts`, `src/store/flow-versions.test.ts` (migration count 20),
`src/contract/boundary.test.ts`, `src/server/agent-config.test.ts`, `src/autonomy/sweep.test.ts`, `src/ui/setup.test.ts`,
`src/cli/settings.test.ts`, `test/fixtures/stage-keys.ts`), `FORK.md`.

## Tests and results

- `npx --no-install tsc --noEmit -p tsconfig.json` and `-p tsconfig.plugin.json`: clean. `biome check .`: clean.
- `npx --no-install vitest run src test/sim`: **298 files, 1961 tests passed in one run** at the end (src 1682 + test/sim 279;
  1793 at the end of phase 1). New tests: about 170 (evaluator unit 40, prompts 13, build-fresh 4, resets 7, params 6, roles 3,
  flows 17, verdicts 4, usage 4, fresh 2, sweep 2, agent-config 2, boundary 1, settings 3, sim 41).
- **Caveat on the first full run**: it ran with the machine at load average 26 (other agents) and 39 tests timed out
  (e2e, pr, prwatch, planner sims, one of mine at 5 s). The same files pass when run alone and with `--no-file-parallelism`
  (pr + planner 68 tests; e2e + prwatch + exits + evaluate 122 tests). `test/integration` (embedded Postgres) not run:
  the coordinator runs it.

## Simulation (`test/sim/evaluate.sim.test.ts`, 41 tests; the real `claude-sol.v8.flow.json` is the spec)

| Scenario | Result |
|---|---|
| done in round 1 (route `approval`, criteria recorded, comment, loop data gone, review copy added and removed, changed files and PROGRESS.md in the prompt) | pass |
| task without git: plain directory, no copy, no file list | pass |
| two rounds then done (fresh thread, seed order, stop of the old thread, `attempts` reset) | pass |
| done refused with a failed criterion, then continue accepted | pass |
| an evaluator that insists on a refused done: nudge, next candidate, `needs_human`, nothing recorded | pass |
| `next` without a criterion id refused | pass |
| evaluator unavailable (no model / auth) -> `needs_human` with reasons, nothing passes | pass |
| fallback evaluator after the first model is not offered, comment says so; thread error -> next; builder's model skipped | pass |
| nudge once; timeout is not replaced | pass |
| rounds exhausted (6 of 6) and `maxRounds` param | pass |
| budget exhausted by the evaluator's turn: not applied, parked at `evaluating` | pass |
| engine restart before `record`; crash inside `wait` (verdict stored while down); replay of a finished evaluation | pass |
| task without contract unchanged (`{goto}` only), with `plain` | pass |
| owner criterion unconfirmed -> `review`; gate -> `review` | pass |
| drift minor then fixed; done with drift refused; major (not credited) then second major -> person; clean round resets | pass |
| stalled: flat round needs "Different approach required", second flat round -> `needs_human` stalled | pass |
| progress after a flat round clears the stall | pass |
| wait: no `waitUntil`, > 24 h, in the past refused, valid -> `waiting` with data; no `wait` param -> person | pass |
| owner verdict -> `needs_human` with the question | pass |
| wrong thread (builder, unknown, another task's evaluator, closed evaluation) refused | pass |
| per-round slice: cut + stop + stage completes + evaluator told; a third of the budget; default 3 000 000; marked once; idle path; not-fresh flow untouched | pass |
| `wakeNow`-style restart after a wait: the new round's seed carries the wait instruction | pass |

## Mutation checks

Each change below was applied by script, the targeted tests (unit + `evaluate.sim`) were run, the file restored. All 60
were killed (the script `mutate.py` lived outside the repo; the table is the record). One survived at first (#24, a
duplicate guard in two files) and was fixed by removing the duplicate; it is killed now.

| # | Mutation | Failing tests |
|---|---|---|
| 0 | done allowed with a failed criterion | 5 |
| 1 | continue need not name a criterion | 3 |
| 2 | no forced different approach | 3 |
| 3 | wait without waitUntil allowed | 2 |
| 4 | wait beyond 24 h allowed | 2 |
| 5 | wait in the past allowed | 2 |
| 6 | unjudged criteria allowed | 1 |
| 7 | done allowed with drift | 2 |
| 8 | drift without note allowed | 2 |
| 9 | any evaluator thread of the task may answer | 1 |
| 10 | any thread may answer | 2 |
| 11 | minor drift: no revert prefix | 4 |
| 12 | major drift needs three in a row | 2 |
| 13 | stalled needs three flat rounds | 3 |
| 14 | rounds exhausted one round late | 3 |
| 15 | major drift credited as progress | 2 |
| 16 | gate ignored | 2 |
| 17 | unconfirmed owner criterion ignored | 2 |
| 18 | flat = counts only, not the open set | 1 |
| 19 | no contract still evaluates | 2 |
| 20 | unavailable evaluator passes the task | 4 |
| 21 | verdict not recorded in the contract | 12 |
| 22 | builder's own model not skipped | 1 |
| 23 | budget not checked after the evaluator | 1 |
| 24 | wait without a wait stage still goes there | 1 (after the fix) |
| 25 | no nudge before giving up | 1 |
| 26 | evaluator copy not removed | 1 |
| 27 | evaluator reads the builder's own checkout | 1 |
| 28 | build ignores `fresh` | 5 |
| 29 | spawn drops the round | 6 |
| 30 | seed has no round rules | 1 |
| 31 | narrow-round rule reworded | 1 |
| 32 | evaluator prompt: doubt rule dropped | 1 |
| 33 | reset leaves `evalStalled` | 6 |
| 34 | goto done does not reset | 1 |
| 35 | claim does not reset | 1 |
| 36 | round slice is half, not a third | 3 |
| 37 | cut not marked | 2 |
| 38 | idle path never marks the cut | 1 |
| 39 | cut round not stopped | 1 |
| 40 | cut round stage not completed | 1 |
| 41 | slice applies to a not-fresh build | 1 |
| 42 | sweep never checks the round | 1 |
| 43 | evaluator gets the skill too | 1 |
| 44 | evaluator gets no tool | 1 |
| 45 | verdict row accepts any thread | 2 |
| 46 | ops.v4 `evaluating` counts as attention | 2 |
| 47 | `maxRounds` default 5 | 4 |
| 48 | `roundTokenLimit` default changed | 3 |
| 49 | a wait counts as a round | 2 |
| 50 | wait leaves no instruction for the wake | 2 |
| 51 | a new round keeps verify attempts | 1 |
| 52 | fresh build leaves the old thread running | 2 |
| 53 | nudge does not let the thread start | 1 |
| 54 | changed files not read | 1 |
| 55 | PROGRESS.md not read | 1 |
| 56 | evaluator thread has no role metadata | 1 |
| 57 | evaluator thread attached under another name | 27 |
| 58 | round section drops the instructions | 5 |
| 59 | prompt rule 1 weakened | 1 |

## Not verified

- No real bb thread, tool call or model ran: the tool's schema (`parameters: verdict` with `default(null)` fields) was
  never given to bb's `registerTool` for real; a `.default()` field may be shown as optional or required by bb.
- `bb.agents.configure` giving the tool only to `gafferRole = "evaluator"` is tested as a function, not on bb.
- The sweep hook `overRound` is wired in `src/server/index.ts` and unit-tested in `sweep.test.ts` and through
  `lifecycle.round` in the sim; the wiring itself is not run. Tokens are polled every 20 sweeps, so a long single turn
  can overrun the slice by that delay.
- `lifecycle/budget.ts` RUNNING + `evaluating`: no behavior test (an effect is always running in that stage).
- The two proposed flows pass `flow validate` and role tests but were not applied to a project or run on the engine with
  the real core (the sim runs effects directly over the fake core, like `review.sim`).
- The evaluator's copy is a worktree of the same repository: an evaluator that ignores "do not change anything" can still
  change refs. Uncommitted work in the builder's worktree is not visible to the evaluator (verify commits before it in v8;
  ops tasks have no git).
- Remote machines: `git.exec("cat", ["PROGRESS.md"])` goes through the same port as other git calls; not run remotely.
- UI: no panel shows the loop (round, progress, stall); the comment and `reason` are the only views.
- `test/integration` (Postgres) not run.

## Likely merge conflicts

`src/store/sql.ts` and `src/store/flow-versions.test.ts` (migration list and count: here 20; other branches append too),
`src/effects/ports.ts` + `noop-ports.ts` (PortStore list), `src/server/index.ts` (one `evaluatorWiring` line + `overRound`),
`src/server/agent-config.ts`, `src/effects/index.ts`, `src/effects/params.ts`, `src/effects/types.ts`,
`src/blocks/{types,catalogue-agent,stage-keys}.ts`, `src/prompt/{seed,autonomy,index}.ts`, `src/lifecycle/*`,
`src/settings/*`, `src/cli/settings-*.ts`, `src/ui/*settings*`, `app/settings/field-list.ts`, `src/ui/setup.test.ts`,
`src/cli/settings.test.ts`, `test/fixtures/stage-keys.ts`, `FORK.md`, `docs/adr/README.md` (row not added).

## Suggestions for the evaluator prompt (not applied, none weakens a point)

1. Give it the task's recent comments, so an `owner`-kind criterion can be marked `passed` when the owner's confirmation is
   there; today such a criterion can never pass and always routes to a person.
2. Say what "safe" means for commands (read-only, local, no network writes) with examples from the project's runbook.
3. Ask for the exact command and its exit code in `evidence` and the file path with a line number, to make evidence checkable.
4. Ask it to compare the builder's `Round N: working on ...` line with the files actually changed, as a named drift check
   (item 3 of the plan's drift guard, the round's claim; the prompt asks to compare the diff with the goal, the code does not check the line).
5. Let it see the previous round's `next` and say whether the builder did it, to catch a builder that ignores instructions.
6. A short rubric of what counts as minor vs major drift (major = out-of-scope list, gates, deleted or renamed files
   outside the task, secrets, config of other systems).
