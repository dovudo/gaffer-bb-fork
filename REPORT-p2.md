# REPORT-p2: intake interview window (phase 2 of `docs/plans/autonomy-loop.md`)

Branch `feat/p2`, worktree `gaffer-stack/wt/p2`. ADR 0051. No dependency added, nothing pushed, no live data touched,
no `bb plugin build|reload|install`. Contract module (phase 1) is reused, not copied: the brief's `contract` is
`src/contract`'s own `draft` schema, checked by `validateDraft`; approval writes the contract with `saveDraft`.

## What was done

- `src/intake/` (service, tools, validation, prompt, settings, workspace, view) and table `intake_sessions`
  (migration id 19, new file `src/store/sql-migrations-intake.ts`, registered last in `sql.ts`; expected migration
  count 19 -> 20). Store functions in `src/store/intake.ts`; every status change is a guarded write
  (`patchIntakeSession(id, patch, fromStatuses)`).
- Tools `gaffer_intake_ask` / `gaffer_intake_propose` (`src/intake/tools.ts`, registered in `src/server/intake.ts`):
  only the thread of a session that is `interviewing` may call them; another thread, an ended session or a session
  that waits for the person is refused with a clear message; an invalid brief is refused with every problem listed and
  the last good brief stays. They are registered with plain JSON schemas (from the zod schemas), so bb passes calls
  through and our handler produces the full problem list instead of bb's first schema error.
- RPCs `intakeStart({tracker,text})` (returns the id at once, the thread starts in the background),
  `intakeState`, `intakeAnswer`, `intakeRevise`, `intakeApprove({id, brief})`, `intakeDiscard` (`src/board/contract-intake.ts`,
  `intake-handlers.ts`). Approve: task -> backlog task + contract, nothing started; goal -> `planCreate` with
  `contract.goal` as goal and the rest of the brief as notes. Discard stops and deletes the thread and the clone.
  `sweep()` runs at plugin start.
- Agent configuration: role `intake` gets the two tools and skill `gaffer-intake` instead of `gaffer-bb`; planner and
  everything else unchanged; still exactly one `.configure(` in `src/server`.
- Setting `intakeModels` (default opus then sol; first available wins via `pickModel`).
- Thread: spawned on the project's machine (`resolveHostId`) in an isolated clone (`cloneForPlanner` + `verifyClone`,
  `<worktreeRoot>/int_<id>.plan`); a project without a repository: its own `worktreeRoot` (never deleted).
- UI `app/intake/` (window), integrated in `app/page/` (New task button toggles the window over the work area; old
  `new-task-form.tsx`, `new-goal*.tsx` and `createGoal` removed; `createTask` kept for `Skip interview`).
  Pure UI logic in `src/ui/intake.ts` (tested).
- Docs: `docs/adr/0051-intake-interview.md`, section in `FORK.md`. Row for `docs/adr/README.md` (not added, like p1):
  `| [0051](0051-intake-interview.md) | Intake interview | Proposed |`.

## Decisions (no questions asked)

1. Brief fields: `{title, description, size, flow, contract, proposedCriteria, questionsAsked}`. `proposedCriteria`
   (ids of criteria the model added on its own) is mine: the skill says "mark" them but defines no field.
   `flow` uses the existing `PlanFlow` values; it is advisory and not used to create the task.
2. Chat: `ThreadChat` variant `timeline` plus our own answer box, because the built-in composer cannot be placed under
   the question card. The answer goes through `intakeAnswer`, which clears the card. Switching to `compact` is one file
   (`chat-column.tsx`) at the price of the card sitting above the whole chat.
3. The question card is shown only while the thread is not working (`waiting` in `intakeState`), so an answer typed
   elsewhere does not leave a stale card.
4. No hard cap of 8 questions in the tool (the skill owns it); the card shows "n of up to 8".
5. Close (X) only hides the window; the session id is kept in localStorage and New task reopens it. Discard ends it.
6. `Skip interview` title = first line cut at 80 chars; description = the whole text when it is more than the title.
   Enter never skips (Cmd/Ctrl+Enter starts the interview; Skip is a separate button).
7. Narrow layout is decided by measuring the window (ResizeObserver, 760 px), not by a Tailwind variant.
8. Approve crash window: the task key is stored between creating the task and saving the contract, so a second
   approve reuses the task. For a goal the key is stored after `planCreate`; a crash in between could make a second goal.
9. Thread deletion uses `bb.sdk.threads.delete({childThreadsConfirmed: false})`; failure only warns (the session still ends).
10. Sessions whose thread was deleted are failed when the window looks or at the sweep; a thread in bb status `error`
    is not failed (the chat shows it).

## Files

New: `src/intake/*` (types, schema, validate, session, tools, service, start, approve, finish, workspace, prompt,
settings, view, brief-text, deps, fixtures, index, 5 test files), `src/store/intake.ts`, `src/store/intake.test.ts`,
`src/store/sql-migrations-intake.ts`, `src/board/contract-intake.ts`, `src/board/intake-handlers.ts`,
`src/board/intake.test.ts`, `src/server/intake.ts`, `src/server/intake.test.ts`, `src/ui/intake.ts`,
`src/ui/intake.test.ts`, `test/fakes/intake-world.ts`, `test/sim/intake.sim.test.ts`, `app/intake/*` (15 files),
`docs/adr/0051-intake-interview.md`, `REPORT-p2.md`.
Changed: `src/store/sql.ts`, `src/store/index.ts`, `src/store/flow-versions.test.ts`, `src/board/contract.ts`,
`src/board/handlers.ts`, `src/board/types.ts`, `src/effects/index.ts` (exports of the clone helpers),
`src/server/index.ts`, `src/server/agent-config.ts`, `src/server/agent-config.test.ts`, `src/ui/index.ts`,
`app/page/{board-controls,board-page,create-task,new-task,page-body,page-header,types-header}`, `FORK.md`.
Deleted: `app/page/new-task-form.tsx`, `new-goal.tsx`, `new-goal-form.tsx`.

## Tests and results

- `tsc -p tsconfig.json` and `-p tsconfig.plugin.json`: clean. `biome check .`: clean.
- `vitest run src test/sim` (not `test/integration`): 293 files, 1873 tests. Under a machine load of ~25 six files
  timed out (`planner-clone`, `contract.sim`, `e2e.sim`, `exits.sim`, `pr.sim`, `prwatch.sim`: 44 timeouts of
  5/30 s, none an assertion); re-run alone after the load dropped: 6 files, 129 tests, all passed. The intake
  files (`src/intake`, `src/store/intake`, `src/board/intake`, `src/server/{intake,agent-config}`, `src/ui/intake`,
  `test/sim/intake.sim`) pass: ~80 new tests (intake unit 47, store 4, RPC 4, wiring 6, agent-config +3, ui 8, sim 8).
  The last edits after the full run were in two test files only; both re-run green.

## Simulation (`test/sim/intake.sim.test.ts`, planner sim's engine/board/store, fake threads and git, no Postgres)

| Scenario | Result |
|---|---|
| start -> question -> option click -> brief refused (list) -> fixed brief -> approve with edited title -> backlog task with approved contract, no effect ran, no task thread, clone removed, thread refused afterwards | pass |
| goal: approve -> real `planCreate` -> planner hands a plan -> `plan_review`, record goal/notes from the brief, no children, no contract on the epic | pass |
| discard: thread stopped and deleted, clone removed, nothing created | pass |
| thread refuses to start (HTTP 400) -> failed with reason; retry = discard + start; Skip = plain backlog task without contract | pass |
| tool call from another thread: refused, nothing changes | pass |
| restart mid-interview: new service, sweep keeps the session, brief and approval still work | pass |
| start died with the process: sweep fails it and removes its clone | pass |
| thread deleted in bb: window look fails the session | pass |

## Mutation checks

58 mutations, each applied to a copy of the code, the targeted tests run, the change reverted (script not committed):
all 58 killed. Covered: foreign-thread tool call accepted, status not checked, invalid brief accepted, only first
problem listed, duplicate option labels, asked counter, propose does not end the round, proposedCriteria check,
contract problems not listed, answer not sent, question not cleared, Ask more not returning, discard (stop / delete
thread / remove clone), sweep (dead start, running start, ended clones, deleted thread), comment failure rollback,
approve (no contract saved, goal as task, edited brief not stored, double approve, crash reuse, status, invalid
brief, goal notes, clone left, thread left), start (failure not recorded, no intake role, clone path not recorded,
start-after-discard, missing model), no-repository workspace, `waiting` logic, store guard, migration registration,
unique thread, agent-config (intake role, extra skill, planner tools, second `.configure(`), default model, RPC
registration, all-projects guard, wiring (todo instead of backlog, wrong thread), UI helpers (title cut, step, proposed marker),
and 7 of them again through the simulation. One mutation first survived the sim (discard without clone removal):
the clone's own start also runs the same `rm -rf`; the assertion now clears the call log first and it is killed.
Not mutation-checked: `app/intake/*` components, the sweep call in `src/server/index.ts` (no test reaches it).

## Not verified

- **The UI was never rendered** (no browser): layout 60/40, narrow stack, the question card, editor, all states.
  Typechecked only; pure logic (`src/ui/intake.ts`) tested. Panel heights in the stacked layout (`h-[32rem]` chat,
  natural brief) and `ThreadChat variant="timeline"` inside a flex column are the likeliest to need a tweak.
  Screenshots at 390/1024/1440 are not attached.
- Real bb: tool registration with raw JSON schemas, `configure` returning the intake tools/skill, skill loading by
  name, `bb.sdk.threads.delete` args, thread status values (`idle` after a turn), `resolveHostId` for a remote machine,
  the clone on a remote machine, the first model turn reading the skill. Only fakes were used.
- Race: the model may call a tool in the milliseconds between `spawn` returning and the thread id being stored; the
  call would be refused ("not an intake interview") and the model must retry. Unlikely, not handled.
- `test/integration` (Postgres) not run.

## Likely merge conflicts

`src/server/index.ts` (4 lines before `registerBoard`), `src/server/agent-config.ts` (one branch + imports),
`src/board/contract.ts`, `src/board/handlers.ts`, `src/board/types.ts` (one line each), `src/store/sql.ts`,
`src/store/index.ts`, `src/store/flow-versions.test.ts` (migration count 20 here; phase 0/3 migrations change it),
`src/effects/index.ts` (export lines), `src/ui/index.ts`, `FORK.md`, `app/page/*` (header props: `onCreate/onGoal`
replaced by `onNewTask/newTaskOpen`; `PageBody` got `tracker/trackers/newTaskOpen/closeNewTask`).

## The skill (`skills/gaffer-intake/SKILL.md`, not changed)

- It says to mark criteria added on the model's initiative but names no field; I added `proposedCriteria` (ids), which
  requires criteria to have ids, which the skill does not ask for. The prompt in `src/intake/prompt.ts` tells the model.
- The brief section omits `flow` and `questionsAsked` (in the plan's tool signature); the prompt covers them. `flow`
  values are the Russian enum literals `код` / `операции без git` (existing `PlanFlow`).
- "Read the runbook if present": nothing in the repo stores a project runbook the interviewer could be pointed to.
- The 8-question limit is a rule only; after "Ask more" the model can ask again, uncounted against any budget.
- It never says that `gaffer_intake_ask` ends the turn; the tool answer and the prompt do.
