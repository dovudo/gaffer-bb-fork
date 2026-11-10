# REPORT-p5: gates instead of a general human check (phase 5 of `docs/plans/autonomy-loop.md`)

Branch `feat/p5`, worktree `gaffer-stack/wt/p5`. ADR 0056. No dependency added, nothing pushed, no live data, no
`bb plugin build|reload|install`, `gaffer-stack/flows/*` untouched. Two commits.

## What was done

- **Setting `humanCheck`** (`always` default | `gated`): schema, defaults (old rows read `always`), flags, CLI
  `settings set --human-check`, `settings show` row "Human check", RPC (through `settingsSchema`, so `saveSettings`
  accepts and refuses it), settings form select with the helper text "gated: a person checks only when the evaluator found
  a gate; always: every finished task waits for you" (`src/ui/human-check.ts`, `app/settings/human-check-field.tsx`).
- **Routing in `evaluate`**: new optional params `auto` (stage) and `autoComplete` (bool). `autoComplete` absent is
  resolved when the task runs from the project's `humanCheck`, so one flow serves both modes. A clean `done` goes to
  `auto` when completing without a person, to `done` when a person checks first; a gate goes to `human`. A flow without
  `auto` keeps the old route. `src/effects/evaluate-route.ts` (`doneTarget`), `src/effects/evaluate.ts`.
- **When a gate counts as triggered** (gated mode; stops at the person): the verdict's `gate`; an `owner` criterion not
  passed (existing rule in `decide`); anything the builder left under `Needs owner` in the LAST round of PROGRESS.md (not
  "none" and the like); a contract with gates and no PROGRESS.md. The last two are the code's own check
  (`src/evaluator/gates.ts`), independent of the evaluator. No contract: no evaluator, `plain` (ops `check`) or the old
  approval gate (code): never `auto`.
- **autoApprove when-green** (ADR 0042): block `approvalGate` gets `evaluated` (default false, v8 sets true). With it a
  contract task needs `data.judgedDone.sha` = the commit the evaluator passed (recorded with a `done` verdict, removed by any
  other outcome, by an evaluation that did not run, and by every reset of the loop).
- **Completion comment** "Completed without a human check: all N criteria passed" (author = the block's author), durable
  step `evaluate: completed note`. Notifier: no digest hook for custom lines exists (`src/notify` batches stage entries
  only); the `done` stage entry is already batched under notify=all, so only the comment was added.
- **Builder rule** in `src/prompt/autonomy.ts` (round rules, tasks with a contract only; tasks without a contract are
  byte-identical). Evaluator prompt got one line telling it to set `gate` for a prepared gated action or a filled
  `Needs owner`.
- **Flows (minimal)**: `ops.v4` evaluate `done: check, auto: done` (was `done: done`); `claude-sol.v8` evaluate
  `auto: merging`, gate `evaluated: true`. Both pass `flow validate` and their tests.
- Docs: `docs/adr/0056-gates.md`, `FORK.md` section. ADR README row (coordinator owns it):
  `| [0056](0056-gates.md) | Gates instead of a general human check | Proposed |`.

## Decisions (no questions asked)

1. **`approvalGate.evaluated` is opt-in (default false).** Making the evaluator requirement unconditional would end
   auto-approve on every pinned older flow whose tasks have a contract (plan tasks do): the e2e/prwatch sims broke on it
   and plan point 7 says existing projects do not change. v8 sets it. To make it unconditional, change the default to
   `true` and set `evaluated: false` in older flows (none in this repo need it besides the sims).
2. **`ops.v4` in `always` mode ends a clean `done` in `check`** (the proposed file used to go straight to `done`). That is
   what `always` means; it changes the proposed flow's behavior only until the setting is `gated`. Two wait-sim tests that
   expected `done` now run `gated` with a clean PROGRESS.md.
3. **Any non-empty `Needs owner` stops** a gated task, even if the contract has no gates and the evaluator did not set
   `gate` (stopping is today's behavior; the builder's own doubts about a criterion go there too). A contract with gates
   and no PROGRESS.md stops too. Both rules apply in `gated` mode only.
4. Code flow `auto` is `merging` (the stage the person's Approve goes to), so delivery stays the project's: local merge or
   PR under `delivery pr`. The approval gate is skipped in `gated` mode (it only decides person vs auto-approve).
5. The verdict record is `judgedDone` (not `eval*`) so a finished task still carries no `eval*` data, as an existing test
   demands.

## Files

New: `src/evaluator/gates.ts` (+test), `src/effects/evaluate-route.test.ts`, `src/ui/human-check.ts`,
`app/settings/human-check-field.tsx`, `test/sim/gates.sim.test.ts`, `docs/adr/0056-gates.md`, `REPORT-p5.md`.
Changed: `src/settings/{schema,defaults,flags,index}.ts`, `src/cli/settings-{input,options,rows}.ts`,
`src/ui/{settings-fields,settings-form,types-setup,index}.ts`, `app/settings/{field-list.ts,fields.tsx}`,
`src/effects/{evaluate,evaluate-route,evaluate-comment,approval-gate,params,simple}.ts`, `src/evaluator/{decide,index}.ts`,
`src/flow/{types-data,eval-data}.ts`, `src/blocks/stage-keys.ts`, `src/prompt/{autonomy,evaluator}.ts`, both flows, `FORK.md`;
tests: `src/cli/{settings,flow-proposed-evaluator}.test.ts`, `src/ui/setup.test.ts`, `src/settings/resolve.test.ts`,
`src/setup/settings-rpc.test.ts`, `src/effects/{approval-gate,evaluate-params}.test.ts`, `src/prompt/rounds.test.ts`,
`test/fixtures/stage-keys.ts`, `test/sim/{wait.sim.test.ts,wait-world.ts}`.

## Tests and results

`tsc` (both configs) and `biome check .` clean. `npx --no-install vitest run src test/sim --testTimeout=60000`: 330 files,
2298 tests passed in one run (was 2169 after phase 4). `test/integration` (Postgres) not run.

## Simulation (`test/sim/gates.sim.test.ts`, 20 tests; real `ops.v4` and `claude-sol.v8` files, whole engine)

| Scenario | Result |
|---|---|
| ops, always, clean done: waits in `check`, one push, no completion comment | pass |
| ops, gated, clean done: `done`, comment "Completed without a human check: all 2 criteria passed", no push, no warnings | pass |
| ops, gated, `gate: true`: `check`, no comment | pass |
| ops, gated, unconfirmed owner criterion: `check` | pass |
| ops, gated, gates + builder prepared an action, evaluator forgot `gate`: `check`, reason in the comment | pass |
| ops, gated, gates + no PROGRESS.md: `check` | pass |
| ops, gated, gates + `Needs owner: none`: `done` | pass |
| ops, gated, no contract: no evaluator thread, `check` (plain) | pass |
| ops, gated, `continue` then clean: `done`, ONE completion comment | pass |
| ops, setting changed after the task started and an engine restart: honoured | pass |
| code, always, clean: approval gate -> `review`; no comment | pass |
| code, always + when-green + pr: gate auto-approves, PR opened, `judgedDone.sha` set, no completion comment | pass |
| code, always + when-green, evaluator gate: `review`, no push | pass |
| code, gated + merge: merged, `done`, comment | pass |
| code, gated + pr: PR opened, `pr_open`, comment | pass |
| code, gated, gate: `review`, nothing pushed | pass |
| code, gated, prepared action, evaluator said only done: `review`, not merged | pass |
| code, gated, no contract: old route, `review` | pass |
| invariant, 192 combinations (2 flows x 2 modes x 4 contracts x 3 PROGRESS states x gate x done/continue): goes to the flow's `auto` stage exactly when gated, a contract exists, verdict `done`, no gate of any kind (oracle written from the rule, not the code) | pass |
| invariant, gated or always, every evaluator report: a contract with a gate whose action was prepared never reaches `auto` | pass |

## Mutation checks (each mutant applied by script, relevant tests run, tree restored)

All 18 killed: ignore `autoComplete` in `doneTarget` (7 tests), setting not read / always gated (9 / 4), evaluator `gate`
ignored (3), owner criterion ignored (3), builder-gate check off (5), `Needs owner` not parsed (5), "gates without PROGRESS"
off (3), approval gate ignores evaluator (3 unit tests), completion comment removed (6), verdict sha not recorded (2), no
contract routed to `auto` (3), CLI drops the flag (1), UI form ignores the field (1), default `gated` (3), helper text changed
(1), builder rule dropped (1), verdict kept after a rework (1). The RPC round trip test was added after the run and not mutated.

## Not verified

- No live run: nothing was applied to the real plugin, flows or settings; ops.v4/v8 were only run as files in the simulation.
- The settings form select was not rendered in a browser (`app/settings/human-check-field.tsx` is covered by types and the
  helper-text/patch tests only).
- `test/integration` (Postgres) not run. Real evaluator models writing `Needs owner` in other shapes than the parser knows
  (`## Needs owner`, `Needs owner:`, `**Needs owner:**`, list items; "none", "n/a", "-", "nothing" mean empty) are untested; an
  unknown shape that hides content would NOT stop a task whose evaluator also missed the gate.
- A person's `Approve` on a code task in `gated` mode is untouched; the notifier digest line was not added (no hook).

## Merge conflicts to expect

Phase 6 (sibling): `src/settings/{schema,defaults,flags,index}.ts`, `src/cli/settings-{input,options,rows}.ts`,
`src/ui/{settings-fields,settings-form,types-setup}.ts`, `app/settings/{fields.tsx,field-list.ts}` (all additive lines),
`src/effects/evaluate.ts` / `evaluate-route.ts` / `params.ts` (the `done` route and `resultOf` signature gained a third
argument), `src/evaluator/decide.ts` (type line of `Route`), `src/cli/settings.test.ts`, `src/ui/setup.test.ts`
(`loaded` object), `flows-proposed/*`, `FORK.md`, `test/fixtures/stage-keys.ts`.
