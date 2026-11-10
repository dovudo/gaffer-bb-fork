# REPORT-pq: the queue of To start starts tasks by itself (ADR 0059)

## Done

- The engine starts a task that sits in its flow's queue stage on the projection pass (`src/engine/queue.ts`, after the dependency rules). The queue stage is read from the spec (`src/queue/stages.ts`); it is `todo` for `KANBAN_SPEC` and every file in `flows-proposed/` (a test walks them all).
- Conditions: not held, no open blockers (`waitingOn`), project not archived, configured (settings row), health not `bb_missing` (the 60 s cache of ADR 0058, wired from the server through `Host.queue.health`; `unknown` or absent does not block), a WIP slot free. Order: priority, arrival (stamped in the core data as `queuedAt {counter, at}`), task number.
- Start goes through `callEffect` with the stage's start action (serialized per project, fenced on the core counter). Errors: counted per task, 30 s between tries, after 3 a comment and `queueError` in the data; the task stays in the queue and is not retried until a person presses Start or moves it. Stale or "not allowed in" refusals are not errors.
- WIP: project setting `maxRunning` (0 to 20, default 2, 0 = manual) and plugin setting `maxRunningTotal` (default 4, 0 = manual everywhere), in `QUEUE_SETTINGS` beside the PR watch settings. Running = pinned stage with an `onEnter`, or (without one) column drag `stop`; not an attention stage; no `wake` action. A queued task whose start was accepted and not yet run counts as running.
- Settings: schema, defaults, flag map, CLI `settings set --max-running` and `settings show`, the settings form field with the helper text, RPC (via the shared schema).
- Visibility: `queue: {position, reason} | null` on board rows and the task detail (one pure function, `decide`, for the engine and the board); a muted line on the card, a line next to the status chip in the panel. Start still runs at once and ignores the limit.
- Held: `stopThen` (only ever run by a person's action) sets `held: true`; any `goto` (Start, plan, reopen) clears `held` and `queueError`.
- ADR `docs/adr/0059-queue-and-wip-limit.md` (+ index row), FORK.md section.

## Files

New: `src/queue/{index,types,text,decide,stages,snapshot,settings}.ts` (+ `decide.test`, `stages.test`, `settings.test`), `src/engine/{queue,queue-items,queue-stamp,queue-state}.ts`, `src/board/{queue,queue-view}.ts`, `src/ui/queue-text.ts` (+ test), `src/effects/held.test.ts`, `test/sim/{queue.sim.test,queue-world}.ts`, `docs/adr/0059-queue-and-wip-limit.md`.
Changed: `src/engine/{projection,plugin,types,index}.ts`, `src/effects/simple.ts`, `src/flow/types-data.ts`, `src/settings/{schema,defaults,flags}.ts`, `src/cli/settings-{options,input,rows}.ts`, `src/ui/{settings-form,settings-fields,types-setup,index}.ts`, `src/board/{board-rows,detail,schema-row,schema-detail,types}.ts`, `src/server/{index,engine-host}.ts`, `app/board/card-body.tsx`, `app/detail/editors/index.tsx`, `app/settings/field-list.ts`, `test/sim/e2e-world.ts` (option `queue`, `health` moved above `boot`), tests that recorded the old `stopThen` data (`src/blocks/kanban-simple.test.ts`, `src/effects/{eval-reset,hand-over}.test.ts`), `src/cli/settings.test.ts`, `src/ui/setup.test.ts`, `FORK.md`, `docs/adr/README.md`.

## Tests

`npx vitest run src test/sim --testTimeout=60000`: 358 files, 2601 tests pass. `tsc` (both configs) and `biome check` clean; `src/ui/bundle-safe.test.ts` green. New: `test/sim/queue.sim.test.ts` 27, `src/queue` 29, `src/effects/held.test.ts` 6, plus CLI, form and card-line tests.

## Simulation scenarios (`test/sim/queue.sim.test.ts`, no Postgres)

| # | Scenario | Result |
|---|---|---|
| 1 | Drag into To start: row says "starts on the next pass", the pass starts it, comment written (no-git flow and the git flow); detail shows the same; backlog task untouched | pass |
| 2 | maxRunning 2: third task held ("2 of 2 running in ABC") until one finishes; a task parked for a person frees its slot; maxRunning edited live | pass |
| 3 | Global limit 3 across two projects (and two flows) | pass |
| 4 | Urgent, then high, then arrival order (dragged in the opposite order to the task numbers) | pass |
| 5 | Blocker: "waits for ABC-1", starts when it is done | pass |
| 6 | Archived project, project without settings, bb project missing (starts again when bb knows it), bb outage (still starts) | pass |
| 7 | maxRunning 0 and global 0 are manual; Start works at once and ignores the limit | pass |
| 8 | Stop right after the start was accepted then 3 restarts: one start; three passes at once: one start; restarts with a running task start nobody; an accepted start holds its slot | pass |
| 9 | Person-stopped task is held (no place in line), others move up, Start clears, backlog then To start clears | pass |
| 10 | Errors: 3 tries 30 s apart, one comment, no loop, Start recovers; a stale refusal is not an error; a success resets the count | pass |

## Mutation checks

Each applied to the source, the queue tests run, the source restored. All killed except where noted:
engine never starts; project limit off; global limit off; priority reversed; arrival ignored; blockers ignored; archived ignored; unconfigured ignored; max 0 ignored; bb_missing ignored; held ignored by `decide`; stop does not set held; goto does not clear held; no give-up after errors; no retry delay; pending start holds no slot (first run survived, a weak test, fixed and then killed); entry time not stamped; every stage counted as running; attention stages counted as running; no comment on give-up; `queueError` not persisted; global 0 not manual; benign refusals counted as errors (first run survived, test added, killed); queue stage forced undefined; started comment dropped. One mutant was equivalent (the second `held` branch in `stuck`, redundant with the early one in `decide`).

## Decisions

- Queue stage by spec: stages that wait to start (no `onEnter`, a launching action, not attention) minus those whose own `goto` leads to another such stage (the backlog); exactly one must remain. `needs_human` is excluded by the attention role (it has a `restart` that launches).
- Running stage: `onEnter` present, or drag `stop` (not `locked` without an effect: a goal's `epic` would hold a slot for its whole life). Attention and `wake` stages are excluded.
- `held` is set by every `stopThen` target (backlog, canceled too) except the hand-over to `needs_human`; it matters only in the queue stage and is cleared by the next `goto`. A held task has `position: null`.
- The engine's give-up is durable (`queueError`) with its own reason text; the retry counters are in memory.
- Extra reasons beyond the six requested: held ("stopped by you: press Start to run it"), given up ("could not start (...): press Start to try again"), and "in total" for the global limit.
- Health is read through an optional `Engine.queue.health`; without it the queue skips the check.
- The queue port is optional, so engines built without it (all other sims and unit tests) behave as before.

## Not verified

- Not run against the live plugin, real bb, a real `plugin config set maxRunningTotal`, or the rendered UI (card line, panel line, settings field) in a browser; only types, the pure line formatter and the board RPC output are tested.
- The Postgres integration tests (`test/integration`) were not run, as instructed.
- `bb_missing` in the simulation comes from the fake source lookup, not real bb.
- The owner's "Start button disappeared" complaint is not investigated here: Start is a spec action of `todo` and stays on the board row; whether the sibling board rework hides it is not checked.

## Merge-conflict files

`src/board/{board-rows,detail,schema-row,schema-detail,types}.ts`, `src/server/index.ts` (`health` constant moved up), `src/engine/{projection,types,index}.ts`, `src/effects/simple.ts`, `app/board/card-body.tsx`, `app/detail/editors/index.tsx`, `app/settings/field-list.ts`, `src/ui/index.ts`, `test/sim/e2e-world.ts`, `docs/adr/README.md`, `FORK.md`.
