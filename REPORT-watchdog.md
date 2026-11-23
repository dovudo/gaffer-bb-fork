# REPORT: stuck-task watchdog (branch `feat/watchdog`, ADR 0086)

## What was done
A running task (stage passes `runningStage`, ADR 0059) with no sign of life for 4 h gets one nudge per stage visit; still stuck 4 h after it, it is parked in needs_human with «Задача зависла: …» and a push. Per project on/off (`watchdog`), plugin settings `stuckAfterHours` (4), `stuckCheckMinutes` (60).

| Case | Nudge | Then |
|---|---|---|
| Builder thread live but silent | one message via `threads.send` (steer-if-active), English | park |
| Builder thread `error` / deleted / archived | `lifecycle.failed` (same as bb `thread.failed`: completion, checks decide) | park if still there |
| Builder waits on an interaction | none (ADR 0045 ask path) | — |
| Effect running | comment only | park; `block` replaces the effect |
| Machine stage, nothing running, no builder | comment only | park |

## Coordinator's questions, answered from the code
- **Does `block` preempt a running effect?** Yes. `gaffer/src/api/call.ts` → `startEffect` (`transitions/startEffect.ts`) cancels the current workflow (`DBOS.cancelWorkflow`) when `task.effectName` is set; `InternalEffect.Block` is in every stage's effects (`src/versions/union.ts`). No fallback needed.
- **Can `core.update(stuckNudge)` fence a legitimate call?** No. `gaffer/src/api/update.ts` changes `data` only; counter untouched; an effect's `finish` applies its data function to the latest data, so the mark survives. Mark stays in `data.stuckNudge`, no plugin table.
- **`updatedAt` hypothesis: refuted.** In bb's server bundle (`server/dist/start-server.js`) `threads.updatedAt` is set by status transitions and metadata/pin/archive/delete updates; event appends (`appendThreadEventsInTransactionWithAttention`) don't touch it, so it does not move while a turn streams. Used instead: the newest event's `createdAt` (`ThreadEventRowBase.createdAt`, `threads.events.list` desc limit 1) — `Threads.lastEventAt`. Not checked live (no writes allowed).
- `core.enteredAt` is a counter, not a time; stage entry time comes from `stage_visits`.

## Files
New: `src/watchdog/{index,types,settings,text,sign,stuck,nudge,park,check,service}.ts` + tests `{sign,settings,service,nudge}.test.ts`, `src/settings/watchdog-mode.ts`, `test/sim/watchdog-world.ts`, `test/sim/watchdog.sim.test.ts`, `docs/adr/0086-stuck-task-watchdog.md`.
Changed: `src/settings/{schema,defaults,flags,index}.ts`, `src/cli/settings-{options,input,rows}.ts` (+ `settings.test.ts`), `src/ui/{settings-form,settings-fields,types-setup}.ts` (+ `setup.test.ts`), `app/settings/field-list.ts`, `src/flow/types-data.ts`, `src/threads/{types,bb,fake}.ts` (+ `bb.test.ts`), `src/effects/noop-ports.ts`, `src/server/{index,observer}.ts` (+ `observer.test.ts`), `README.md`, `docs/adr/README.md`, `FORK.md`.

## Tests
- `npx --no-install vitest run src/watchdog src/server src/threads src/settings src/cli/settings.test.ts src/ui/setup.test.ts src/store/settings.test.ts src/autonomy src/lifecycle src/queue test/sim/watchdog.sim.test.ts test/sim/autonomy.sim.test.ts test/sim/tidy.sim.test.ts` → 27 files, 260 tests passed.
- `tsc --noEmit`, `tsc --noEmit -p tsconfig.plugin.json`, `biome check .` clean. Full suite / Postgres not run (rules); `npm run check` not run for that reason.

## Simulation (`test/sim/watchdog.sim.test.ts`, 22 tests): input → expected = actual
| Scenario | Expected / actual |
|---|---|
| Silent builder 4 h | 1 message, comment, mark, no push; idle after it completes the stage, no park |
| Silent 4 h after nudge | parked, exact Russian reason, 1 park comment, 1 push, still 1 message |
| Long build writing events 12 h | nothing |
| Agent replies 2 h after nudge | park waits 4 h after the reply |
| bb refuses the message | warning, no mark/comment; next check sends |
| Idle event during the nudge | stage completes; old mark ignored; new visit (hanging verify) gets its own nudge, no park |
| Builder thread in error / deleted | failed handler, stage leaves building, no message |
| Effect (verify) running 8 h | comment at 4 h, park at 8 h, effect replaced |
| Idle machine stage (verifying, nothing running) | comment, then park |
| review, needs_human, todo, backlog, done, canceled 12 h | untouched (counter unchanged) |
| Project `watchdog off` | untouched |
| Builder waiting on an interaction | no message (ask path) |
| Restart after the nudge | no second message; park after 4 h |
| Replayed passes at same time | 1 message, 1 comment |
| Counter moved in the visit | clock reset, no nudge |
| Person's click just before the park | park refused (stale), reason restored, no park comment |

## Mutation checks (each reverted after)
13 mutations, all caught: runningStage filter removed (6 fail), project off ignored (1), moved counter ignored (1), mark ignored (6), mark not bound to visit (1), unreadable thread → ended (1), park without counter fence (1), refused park keeps reason (1), ended handler not called (2), thread events ignored (2), no first-interval wait (2), silent builder not messaged (7), nudge without freshness check (1; caught after adding `nudge.test.ts`).

## Not verified / risks
- Not run live (no build/reload). `lastEventAt` against real bb not exercised; based on SDK types.
- After a restart the "counter moved" sign is lost (memory): a task whose counter moved inside the same visit may be nudged early (message/comment only, never a park).
- A legit silent command over 4 h gets one message; park needs another 4 h of silence.
- The park keeps the builder thread running (not stopped).
- The decision card classifies «Задача зависла: …» as a question when the stage offers `answer` (`src/ui/needs-you-ask.ts`); answering resumes the builder with the owner's text. A dedicated kind is a follow-up.

## Decisions for the owner / follow-ups
- Card line «Gaffer подтолкнул…»: not done (agreed), follow-up after `feat/review-lane` merges.
- Own `needsYouAsk` kind for a stuck park (touches `src/ui/needs-you-ask.ts`).

## Merge-conflict hot spots
- `src/server/index.ts` (one import, `...WATCHDOG_SETTINGS`, one `watchdog:` entry in `pluginObserver`), `src/server/observer.ts` (optional dep, one line in `task`, one entry in `pass`).
- Settings fan-out shared with any branch adding a project setting: `src/settings/{schema,defaults,flags,index}.ts`, `src/cli/settings-*.ts`, `src/ui/{settings-form,settings-fields,types-setup}.ts`, `app/settings/field-list.ts`, `src/ui/setup.test.ts`, `src/cli/settings.test.ts`.
- `src/threads/types.ts` (new port method): any other `Threads` implementation on another branch needs `lastEventAt`.
- `src/flow/types-data.ts` (one field), `README.md`, `docs/adr/README.md` (row 0086), `FORK.md` (appended section).
- No files of `feat/review-lane` touched; `src/notify/*`, `src/engine/projection.ts` untouched.
