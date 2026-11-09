# ADR 0047: Task dependencies are an engine rule

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/planner`, see FORK.md)

## Context

`blockedBy` on board rows was always empty and `relate`/`unrelate` refused. A plan (ADR 0042) needs real dependencies:
a task with open dependencies must not start, and when the last one is done the dependent should start by itself.

## Decision

- **Storage.** `task_edges (blocker_task_id, blocked_task_id)`, cascade on delete, no self edge; `tasks.autostart` marks
  a task that starts by itself. A cycle is refused when an edge is added (`wouldCycle`, a recursive query). RPC
  `relate` / `unrelate` (`from blocks to`; `from parent to`) replace the stubs; `blockedBy` / `blockedOn` on rows list
  the open blockers, `deps` on the detail lists all.
- **The rule is in the gate.** `snapshotOf` (used by `callEffect`, `callUnlocked` and `checkedCall`, so the board's
  buttons, drags, `runAction`, the CLI and the scheduler) refuses an effect that starts work while a blocker is not
  `done`: `Gaffer: start waits for dependencies: ABC-1, ABC-2 (not done yet)`. "Starts work" is read from the pinned spec
  (`launches`): a `goto`/`retry` whose target stage begins with a `claim` or `workdir` block, so custom flows count.
  Only `done` releases a dependent; a dependency in `needs_human` keeps its dependents waiting.
- **Automatic start.** `scheduleDependencies` runs at the end of every projection pass (1 s), after the store followed the
  core. It is level-triggered: it reads durable state (edges, marks, stages), never an event, so a restart loses nothing
  and a repeated pass does nothing. A marked task whose blockers are all done is started through its own start action
  with `callEffect` fenced on the counter (a second attempt is `stale`); the mark is cleared when the start is accepted, or
  when the task has already started another way. An event-driven start was rejected: an event missed while the engine is
  down would leave the chain stuck.
- **Canceled dependency.** A task that has not started and waits for a canceled blocker is moved to `needs_human` with
  the reason `зависимость KEY отменена` by the internal effect `block` (reason written first, `requestId`
  `block:<task>:<counter>`), once. Starting it by hand is refused ("dependency X was canceled"); the person removes the
  edge or reopens the blocker. Dependents of a task in `needs_human` are not touched.
- A deleted task takes its edges with it, which releases its dependents.

## Consequences

- `InternalEffect.Block` appears in every stage's effects (`unionStages`); tests that list internal effects changed.
- Queueing (`plan`: backlog to todo) stays allowed for a blocked task; only starting is gated.
- Dependencies across projects are allowed; the gate does not care.
