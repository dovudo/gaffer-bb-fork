# ADR 0059: The queue starts tasks by itself, within a WIP limit

## Status

Proposed. Branch `feat/pq`.

## Context

`todo` was a passive queue: a person had to press Start on each task. Only tasks marked `autostart` by the planner's dependencies were started by the scheduler (ADR 0046). The owner dragged a task into "To start" and nothing happened; what lands there should start and work by itself, but not all at once (a pull system: work starts when capacity is free, the constraint is how many tasks run).

## Decision

- **The queue stage is read from the spec, never from a name** (`src/queue/stages.ts`). Of the stages that wait to start (no `onEnter`, an action that launches work per `startActionOf`, no person expected there) the backlog is the one whose own `goto` action leads to another of them (`plan`); the queue is the single one left. A flow with none or several has no queue and starts nothing. This is `todo` for `KANBAN_SPEC` and every flow in `flows-proposed/`.
- **The engine starts queued tasks** on the projection pass, after the dependency rules (`src/engine/queue.ts`), through the stage's own start action with `callEffect` (serialized per project, fenced on the core counter, so a repeat, a second pass or a restart starts nothing twice). A task is started when it is not held, has no open blockers (`waitingOn`), its project is not archived, is configured (has a settings row) and is not `bb_missing` (health with the 60 s cache of ADR 0058, wired from the server; absent or `unknown` does not block, the link guard parks the task), and a slot is free. Order: priority (urgent, high, medium, low, none), then the time the task entered the queue, then the task number.
- **Entry time** is written by the engine into the core task's data as `queuedAt {counter, at}`, tied to the core counter, so a task that left the stage and came back is stamped again. Until stamped (at most one pass) a task counts from its last edit.
- **WIP limit.** Project setting `maxRunning` (integer 0 to 20, default 2; 0 keeps the queue manual, the old behaviour) and plugin setting `maxRunningTotal` (default 4, 0 keeps every queue manual) across all projects. A task counts as running when its pinned stage is machine-driven (`runningStage`): it has an `onEnter` effect, or (without one) its column's drag is `stop`, and it is not an attention stage (ADR 0048 roles) and has no `wake` action (a timed wait). A queued task whose start is accepted and not yet run counts as running too. One pure function (`decide`) walks the queue in order, takes a slot for every task it starts, and gives the engine and the board the same verdict and the same words.
- **Errors are counted like the PR watch**: a refused or thrown start is counted per task, a failed start is retried no sooner than 30 s later, after 3 in a row the task gets a comment and `queueError` in its data and is left in the queue; the engine does not start it again until a person presses Start or moves it. Benign refusals (stale counter, task already left the stage) are not errors. The counters live in memory, the give-up is durable.
- **A person's stop is respected.** The `stopThen` effect (only ever run by a person's action) marks the task `held: true`. The queue leaves a held task alone. Any `goto` clears `held` and `queueError`: Start, `plan` (backlog to To start), `reopen`. The flag is added to data only when there is something to forget, so tasks that never stopped are unchanged.
- **Visibility.** Board rows and the task detail carry `queue: {position, reason} | null` for a task waiting in the queue stage. Reasons: "starts on the next pass", "waits for a free slot (2 of 2 running in TPOPS)" (or "... in total"), "waits for TPOPS-3", "project not set up", "project archived", "bb project missing", "auto-start is off (max running 0)", and for the two durable stops "stopped by you: press Start to run it" (position null, no place in line) and "could not start (...): press Start to try again". The card shows one muted line, the task panel puts it next to the status chip. The board computes the verdicts from the same module with the plugin's global limit (`BoardPorts.queueLimits`).
- **Start stays the person's override**: it runs the start action at once and ignores the limit.
- **Settings.** `settings set --max-running`, `settings show`, the settings form field with its helper text, the settings schema (so the RPC takes it). `maxRunningTotal` is in the plugin settings entry beside `prPollSeconds` and the notify settings.
- The engine's queue port (`Engine.queue`) is optional: absent (tests, an engine without the host entry) turns auto-start off.

## Alternatives

- Starting from the scheduler's `autostart` mark: that mark is cleared once a task starts and is a one-shot for dependencies; the queue must be level-triggered on a stage.
- Keeping the entry time in memory: a restart would reorder the queue. The core counter makes the durable stamp self-invalidating.
- A `held` that also covers the engine's give-up: two different texts for the owner ("you stopped it" vs "the engine could not"), so two flags.
- Counting `drag: Locked` stages without an effect (a goal's `epic`) as running: a long-lived container would take a slot for its whole life.

## Consequences

- Every existing project now auto-starts up to 2 tasks from To start; `settings set --max-running 0` restores the manual queue for a project.
- Tasks stopped by a person before this change carry no `held`; a stopped task sitting in `todo` starts again once on the first pass after deploying.
- `stopThen` data functions are added for every stop (backlog, canceled too); the flag is harmless there and cleared by the next move.
- A failing start holds its slot for about 90 s (three tries) before the next task is considered.
- The error counters are in memory: after a restart a task that was given up on is not retried (the flag is durable) but one that had failed twice gets three more tries.
- `queuedAt` is a data write on the first pass a task is seen in the queue.
