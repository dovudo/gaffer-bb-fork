# ADR 0051: Intake interview

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p2`, phase 2 of `docs/plans/autonomy-loop.md`)

## Context

A task entered Gaffer as a title and a description. Nobody asked what "done" meant, what must not be touched or what
needs a person, so later agents drifted and the contract of ADR 0050 had no author. The owner wants one `New task`
button that starts an interview with a strong model, ends in an editable brief with an approved definition of done, and
creates a backlog task only after the owner approves it.

## Decision

- **A session outside any task.** Table `intake_sessions (id, project_id, thread_id UNIQUE, status, text, pending,
  brief, asked, workspace, task_key, error, model, created_at, updated_at)`, migration id 19
  (`src/store/sql-migrations-intake.ts`, registered last in `sql.ts`). `pending` (the question on screen) and `brief`
  are JSON owned by `src/intake/`. Status: `interviewing`, `proposed`, `approved`, `discarded`, `failed`. Every
  status change is a guarded write (`patchIntakeSession(id, patch, fromStatuses)` returns whether it applied), so two
  racing calls cannot both pass a check.
- **A thread of its own.** `gafferRole = "intake"` in the thread metadata. `intakeStart` returns at once with the id;
  the thread starts in the background: first available model of `intakeModels` (default opus then sol, like the
  planner), a private clone of the repository made like the planner's (`cloneForPlanner`, `verifyClone`, directory
  `<worktreeRoot>/int_<id>.plan`), for a project without a repository its own `worktreeRoot`, on the project's machine
  (`resolveHostId`). A start that fails (no model, no machine, copy failed, thread refused) ends the session as
  `failed` with the reason. The clone path is stored before it is made, so a failed or discarded start still cleans up.
- **Two tools, one thread each.** `gaffer_intake_ask` stores a question (2-4 options, labels differ) and answers
  "Question shown to the person. End your turn". `gaffer_intake_propose` takes `{title, description, size, flow,
  contract, proposedCriteria, questionsAsked}` where `contract` is the contract module's `draft` schema, checked by
  `validateDraft`; every problem is listed, the last good brief stays. Both look the session up by `context.threadId`
  and refuse a thread that is not a session's own, a session that is over, and (for both) one that already proposed.
  They are registered with plain JSON schemas, so bb passes every call through and the handler, not bb's schema
  check, produces the full list of problems. `proposedCriteria` lists the criterion ids the model added on its own
  initiative; the window marks them.
- **The window reads one view.** `intakeState` returns the session, the question, the brief and `waiting`: the
  question is shown only while the model's thread is idle, so a question the person already answered is not shown
  again. The window refetches on `gaffer-changed` and every 2.5 s while the model works.
- **Answering.** `intakeAnswer` sends the person's text or an option's label to the thread as an ordinary message and
  clears the question. The window uses the SDK transcript (`ThreadChat`, variant `timeline`) and its own answer box,
  because the built-in composer cannot be placed under the question card.
- **Approval.** `intakeApprove({id, brief})` validates the brief the person edited with the same code as the model's,
  stores it, and creates: for `size: "task"` a backlog task through the board's creation and then the contract through
  `saveDraft` (the owner path, `approved_at` stamped); the task key is recorded between the two writes, so a crash
  and a second approval reuse the task. For `size: "goal"`, `planCreate` with `contract.goal` as the goal and the
  rest of the brief as notes (the planner turns the criteria into task acceptance). Nothing is started. A second
  approval of the same session is refused, and a double click creates one task.
- **Revise, discard, sweep.** `intakeRevise` returns `proposed` to `interviewing` and sends the comment; the last
  brief stays until a new one arrives. `intakeDiscard` ends the session, stops and deletes the thread and removes
  the clone. A sweep at plugin start (and a look at a session whose thread was deleted) fails sessions whose start
  died with the process or whose thread is gone, and removes clones that earlier cleanups could not.
- **Agent configuration.** In the plugin's one agent configuration (`agent-config.ts`), role `intake` gets the two
  tools and the skill `gaffer-intake` (`skills/gaffer-intake/SKILL.md`, packaged by `package.json` "skills") instead
  of `gaffer-bb`. Planner, builder and every other thread are unchanged.
- **The window** (`app/intake/`): header, chat 60% and brief 40%, one column under 760 px (measured on the window,
  not the screen). `Skip interview` is a separate link that creates a backlog task with no contract; Enter in the
  first field never reaches it (Cmd/Ctrl+Enter starts the interview).

## Alternatives

- The provider's native question (`supportsNativeUserQuestion`): not relied on, the embedded chat is unverified for it.
- The SDK's built-in composer (`ThreadChat` variant `compact`): then the question card cannot sit above the
  composer. Switching back is one component (`app/intake/chat-column.tsx`).
- Keep the interview inside a task: rejected, a task must not exist before the owner approves the contract.
- A hard cap of 8 questions in the tool: not enforced; the skill owns the rule, the window shows the count.

## Consequences

- The strong model runs on every New task; `Skip interview` is the cheap way for small things.
- A clone per live interview exists on the project's machine until the session ends; the sweep removes leftovers.
- A project must be linked to a bb project and have settings to be interviewed; otherwise the start fails with the
  reason and offers `Try again` and `Skip interview`.
- Phase 3 (evaluator) reads the contract this phase writes.
