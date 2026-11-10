# REPORT-p4: the wait stage and its waker (phase 4 of `docs/plans/autonomy-loop.md`)

Branch `feat/p4`, worktree `gaffer-stack/wt/p4`. ADR 0053. No dependency added, nothing pushed, no live data, no
`bb plugin build|reload|install`, `gaffer-stack/flows/*` and `app/detail/**` untouched. Two commits.

## What was done

- **Block `wake`** (`BlockKind.Wake`, `src/effects/wake.ts`, param `stage`): clears `waitUntil`/`waitFor`, sets
  `evalNext` = "The wait is over: check <waitFor>, update PROGRESS.md.", one durable comment, goes to the build stage,
  whose `fresh` build starts a NEW thread (anchor, round rules, this instruction); from there the usual path through the
  evaluator. In both proposed flows the waiting stage's `wakeNow` effect is now this block, so the person's button and
  the waker are one effect (no second button).
- **Waker** (`src/engine/wake.ts`, `wake-action.ts`; run by `createProjection` after `watchPrs`; no bb schedules):
  finds tasks whose pinned stage has an action of block `wake` (by spec, never by the stage's name) and whose
  `waitUntil` has passed (a missing or unreadable time counts as over). Under the project's key it re-reads the task
  and calls the action only if stage, counter, no running effect and the passed time all still hold, then goes through
  `callUnlocked` (the normal gated, counter-fenced call). Once: after the wake the task is in another stage, so a second
  pass or a restart finds nothing; no state outside the task. Errors counted like pr-watch: a thrown error or a refused
  call (not stale / not-allowed) adds one, 5 in a row (`MAX_WAKE_ERRORS`) park the task through `parkUnchecked`
  ("cannot wake the task: ..."), a failed try is repeated no sooner than 30 s later. Clock: `engine.wake.now` (plugin:
  `Date.now`, set in `src/engine/plugin.ts`).
- **Limits** (`src/evaluator/wait.ts`, used by the evaluate effect in a durable step `evaluate: wait limits`, with a
  comment step): a `waitUntil` not in the future becomes now + 1 minute; beyond the project's `maxWaitHours` it is cut to
  it; the sixth wait goes to `needs_human` ("Waited 5 times already ..."). `waitCount` (+1 per wait) is reset with the
  loop's data (`resetEvaluation`: done, back to backlog, person's restart). Optional `Ports.now` is the effects' wall
  clock (the simulations give the world's).
- **Setting `maxWaitHours`** (project settings, default 24, 1 to 24; added the way `roundTokenLimit` was: schema, defaults,
  flags, CLI `--max-wait-hours`, rows, UI form, `app/settings/field-list.ts`).
- **Not an attention stage**: `waiting` has `attention: false` (already, now tested); no push, not under Needs you.
- **Card and panel data**: board row and task detail carry `waiting: { until, waitFor, count } | null` (schema in
  `src/board/waiting-view.ts`, builder `src/board/waiting.ts`); the card text "Waiting until <time> . <waitFor>" is in
  `app/board/card-body.tsx` via `waitingLine` (`src/ui/wait-text.ts`, exported from `src/ui`, so the sibling panel can use
  it). The detail panel itself is not rendered by me.
- **Flows**: `flows-proposed/ops.v4.flow.json` and `claude-sol.v8.flow.json`: only `wakeNow`'s block changed from
  `goto` to `wake`; both still pass `flow validate`; no other version bumped.
- Docs: `docs/adr/0053-waiting.md`, `FORK.md` section. `docs/adr/README.md` row not added (as in phase 3, the coordinator
  owns it): `| [0053](0053-waiting.md) | The wait stage and its waker | Proposed |`.

## Decisions (no questions asked)

1. **"At most 5 waits"**: five waits are allowed and the evaluator's sixth `wait` goes to `needs_human` (the plan says
   "the fifth exhausts the limit"). If you meant "the fifth goes to a person", change `MAX_WAITS` to 4 in `src/evaluator/wait.ts`.
2. **One effect for the hand button and the waker** (`wakeNow`, block `wake`), found by block kind like `checkPr`.
3. **The tool's 24-hour cap stays** (phase 3). So `maxWaitHours` above 24 would do nothing; the setting is capped at 24.
   The clamp matters for a project limit below 24 and for a time that is stale when recorded.
4. **A missing or unreadable `waitUntil` in a waiting stage wakes at once** instead of leaving the task for ever.
5. **Time in the card** is shown in the reader's zone; `waitingLine` defaults to UTC text for tests.
6. The waker re-reads the task under the key (like `parkUnchecked`), so a newer verdict that replaced `waitUntil`
   without moving the counter is honoured.

## Files

New: `src/effects/wake{,.test}.ts`, `src/engine/{wake,wake-action}.ts`, `src/engine/{wake-action,plugin-wake}.test.ts`,
`src/evaluator/wait{,.test}.ts`, `src/board/{waiting,waiting-view}.ts`, `src/board/waiting.test.ts`,
`src/ui/wait-text{,.test}.ts`, `test/sim/wait.sim.test.ts`, `test/sim/wait-world.ts`, `docs/adr/0053-waiting.md`.
Changed: `src/blocks/{types,stage-keys,catalogue-agent}.ts`, `src/effects/{params,types,index,ports,evaluate,evaluate-route}.ts`,
`src/engine/{types,index,projection,plugin}.ts`, `src/evaluator/index.ts`, `src/flow/{types-data,eval-data,index}.ts`,
`src/board/{schema-row,schema-detail,board-rows,detail}.ts`, `src/settings/{schema,defaults,flags}.ts`,
`src/cli/settings-{input,options,rows}.ts`, `src/ui/{index,settings-fields,settings-form,types-setup}.ts`,
`app/board/card-body.tsx`, `app/settings/field-list.ts`, both flows, tests (`src/cli/{flow-proposed-evaluator,settings}.test.ts`,
`src/ui/setup.test.ts`, `src/effects/eval-reset.test.ts`, `test/fixtures/stage-keys.ts`, `test/sim/{e2e-world,evaluate-world}.ts`:
`now` on the world's ports), `FORK.md`.

## Tests and results

- `tsc -p tsconfig.json` and `-p tsconfig.plugin.json`: clean. `biome check .`: clean.
- `npx --no-install vitest run src test/sim`: **321 files, 2169 tests passed in one run** at the end (load average 24 to
  48 from other agents; no timeouts). New tests: 53 in 7 new files plus 3 changed files (settings, setup, eval-reset,
  flow-proposed). `test/integration` (Postgres) not run.

## Simulation (`test/sim/wait.sim.test.ts`, 29 tests; the real `ops.v4` and `claude-sol.v8` files are the specs)

The world is the e2e world (real store, projection, effects, lifecycle, real `gaffer_verdict` tool; fake core and fake
bb threads; fake clock `world.now`, moved only by `w.time`). Evaluator threads answer with scripted reports.

| Scenario | Result |
|---|---|
| wait (3 min) -> not woken before the time, woken exactly at it -> new builder on a fresh thread with the anchor and "The wait is over: check ..." -> evaluator -> done; waitCount gone; nothing woken later; no push, no warnings | pass |
| waiting is not attention: no push, not in Needs you; row and detail carry `{until, waitFor, count}` | pass |
| restart during the wait (twice), then wake once | pass |
| engine down past the time: first pass after restart wakes once | pass |
| restarts after the wake: no second wake | pass |
| crash inside the wake effect (before its comment): replay finishes it, one comment, one builder | pass |
| `wakeNow` by hand: new round at once, the original time wakes nothing more; a second click refused | pass |
| `maxWaitHours` 2 and a 5 h request: cut to 2 h, comment, wake at 2 h | pass |
| default limit: 23 h kept as asked, no comment | pass |
| time already past when recorded (evaluator turn took 5 min): now + 1 min, comment, woken then | pass |
| five waits allowed, the sixth -> `needs_human` with reason, attention, nothing woken later | pass |
| count starts over after done and after a manual backlog | pass |
| cancel / backlog / toHuman during the wait: the wake at its time does nothing (no spawn, no warning, no comment) | pass |
| cancel lands after the pass read the task as due: left canceled, nothing woken | pass |
| three passes in a row, and three at once: woken once, one comment, one builder | pass |
| hand wake then a second wait: the first wait's time wakes nothing, the second's does | pass |
| `waitUntil` replaced in data between the pass's read and the call: honoured | pass |
| waiting stage with no time at all: woken at once | pass |
| waker errors: counted, pause of 30 s between tries, success clears; five in a row -> `needs_human`, once, calls stop | pass |
| four failures, success, four more: not parked (a row, not a total) | pass |
| core refusal: stale / not-allowed are not errors, another reason is | pass |
| a task someone else moved is not an error | pass |
| the same path on `claude-sol.v8` (verify, AI review, evaluator, wait, wake into building, new builder, done verdict) | pass |

## Mutation checks

Each change applied by script, the 12 targeted test files run (wait sim, evaluate sim and units), file restored (script
outside the repo; the table is the record). 30 of 33 killed; 3 survive, all overlapping guards (below).

| # | Mutation | Failing tests |
|---|---|---|
| 01 | waker ignores the time (wakes any waiting task) | 17 |
| 02 | a time exactly due is not yet due | 16 |
| 03 | stage found by its name, not by the spec | 6 |
| 04 | waker does not re-read the task under the key | 2 |
| 06 | wake call not fenced on the counter | SURVIVED |
| 07 | five errors are not enough (needs six) | 1 |
| 08 | no pause between failed tries | 2 |
| 11 | the waker never parks the task | 1 |
| 12 | a missing time is not over | 1 |
| 13 | projection does not run the waker | 20 |
| 14 | plugin gives the engine no clock | 1 |
| 15 | wake effect keeps the wait data | 5 |
| 16 | wake effect gives no instruction | 2 |
| 17 | wake effect writes no comment | 7 |
| 18 | sixth wait allowed | 2 |
| 19 | past time not corrected | 3 |
| 20 | time over the limit not cut | 2 |
| 21 | wait count not incremented | 6 |
| 22 | reset leaves the wait count | 9 |
| 23 | limits not applied by the effect | 3 |
| 24 | project `maxWaitHours` ignored | 1 |
| 25 | board row has no wait | 3 |
| 26 | waiting counts as attention (flow) | 3 |
| 27 | `wakeNow` a plain goto again (flow) | 22 |
| 28 | `maxWaitHours` default 12 | 3 |
| 29 | card text drops what for | 2 |
| 30 | re-read: stage check removed | SURVIVED |
| 31 | re-read: counter check removed | SURVIVED |
| 32 | re-read: running-effect check removed | 1 |
| 33 | re-read: time check removed | 1 |
| 34 | any core refusal counts as an error | 1 |
| 35 | a thrown error's text is `String(error)` | 1 |
| 36 | no pause after errors | 2 |

Survivors 06, 30, 31: the re-read's stage and counter checks and the call's own counter fence overlap, and the
engine's gate refuses the same cases (stale counter, not allowed in the stage) with a benign reason; removing one alone
changes nothing observable. Removing all of the re-read (04) is killed. During the work two more survivors were found and
fixed: a pre-filter on the running effect and the explicit clearing of errors on success were both redundant (the re-read
and the pruning of tasks no longer due do it); the code was removed, not tested. Another survivor (a thrown error's text)
was a test that was too loose; tightened.

## Not verified

- The card text is rendered by `app/board/card-body.tsx`, not run in a browser; only `waitingLine` and the data are tested.
- No real bb ran: the plugin's `engine.wake` clock is `Date.now` set in `plugin.ts` (tested that it exists and reads real
  time), the waker was never run against the real gaffer core, only the fake core of the simulations. `test/integration`
  (Postgres) not run.
- The effect's durable step `evaluate: wait limits` (time fixed over a replay) has no replay test of its own; the evaluate
  sim's replay tests pass with it.
- `maxWaitHours` UI form field is covered by the draft-to-patch test, not rendered.
- The woken builder's round number is the earlier one (a wait is not a round); the sim checks the seed, not a long run.
- A wake is about one pass (a second) late; not measured on the real engine.

## Likely merge conflicts

`src/settings/{schema,defaults,flags}.ts`, `src/cli/settings-{input,options,rows}.ts`, `src/ui/{settings-fields,settings-form,types-setup}.ts`,
`app/settings/field-list.ts`, `src/ui/setup.test.ts`, `src/cli/settings.test.ts` (the runbook sibling adds fields in the same
lists: additive, mine are one line each beside `roundTokenLimit`), `src/board/{schema-row,schema-detail,detail,board-rows}.ts`
(the cycle sibling may add a field next to `waiting`), `src/ui/index.ts`, `src/blocks/{types,stage-keys,catalogue-agent}.ts`,
`src/effects/{params,types,index,ports,evaluate,evaluate-route}.ts`, `src/engine/{types,index,projection,plugin}.ts`,
`src/flow/{types-data,eval-data,index}.ts`, `test/fixtures/stage-keys.ts`, `test/sim/{e2e-world,evaluate-world}.ts`, `FORK.md`,
both proposed flows (phase 3 changes the same files), `docs/adr/README.md` (row not added).
