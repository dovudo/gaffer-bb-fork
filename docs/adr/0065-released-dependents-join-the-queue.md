# ADR 0065: Tasks released by their dependencies join the queue

## Status

Proposed. Branch `fix/stabilise`.

## Context

The dependency scheduler (ADR 0046) started a marked (`autostart`) task through its start action as soon as its last blocker was done. That start bypassed the queue's WIP limit (ADR 0059). When TP-3 merged, six dependents of project TP (`maxRunning` 2) started at once; the server went to load 32 on 8 cores, tests timed out and reviewers gave up.

## Decision

- A marked task whose blockers are done **joins the queue** instead of starting, when the queue starts this project's tasks by itself: the engine's queue port is present, the global limit `maxRunningTotal` and the project's `maxRunning` are above 0. A task in the backlog moves through the stage's action whose `goto` leads to the queue stage (`plan`, read from the spec by `queueActionOf`); a task already in the queue stage stays. The mark is cleared and the task gets the comment "Gaffer: dependencies are done, the task waits in the queue for a free slot". The queue then starts it like any other task: in priority and arrival order, when a slot is free (`src/engine/schedule-queue.ts`).
- What holds a slot is unchanged (ADR 0059, `runningStage`): a task in a machine-driven stage (an `onEnter` effect, or a column whose drag is `stop`), and a queued task whose start is accepted and not yet run. A task parked in `needs_human`, waiting in `review` or in a timed wait (`wake`) does not.
- When the queue does not apply (no queue port, a limit of 0, a project without settings, a flow without a queue stage or without an action into it) the task starts at once, as before.

## Consequences

- Dependents of a large plan start a few at a time; the rest show "waits for a free slot (2 of 2 running in TP)" in To start.
- A released task passes one extra projection pass (backlog to To start, then the start).
- A project with `maxRunning` 0 keeps the old behaviour: its dependents start at once.
