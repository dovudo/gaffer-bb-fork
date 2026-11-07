# ADR 0007: Stages and effects

## Status

Accepted; the closed-flow decision is superseded by [ADR 0015](0015-flow-spec.md); effects dispatch by pinned version per [ADR 0017](0017-dynamic-registration-by-pinned-version.md).

## Context

The Gaffer core runs one flow per task: stages, and effects that move a task between them. The plugin needs its board to follow the core, and git and thread work to arrive in later stages without reshaping the flow.

## Decision

- One flow, `board`, with stages `backlog`, `todo`, `claiming`, `building`, `verifying`, `review`, `merging`, `done`, `needs_human`, `canceled`.
- Effects: `plan`, `start`, `backlog`, `claim`, `build`, `built`, `verify`, `approve`, `merge`, `rework`, `stop`, `cancel`, `reopen`, `retry`, `rebuild`, `adopt`, `markMerged`, `investigate`, `revert`. `src/flow/rules.ts` lists, per stage, the entry effect and the effects a person may call.
- The core runs one effect per task. A call while an effect runs preempts it: the running effect is cancelled and the new one starts. A board call therefore carries a required `expectedCounter`, so a stale view or a double click is rejected as stale instead of restarting the work.
- The flow is defined before the core starts: the core recovers workflows inside `startCore` and refuses flows with a `limit` after it.
- Every plugin task has a core task (`create` with `requestId = taskId`, linked in `core_tasks`). The core stage is the truth; a projection pass every second copies it to `tasks.stage`, adds a system comment, and publishes `gaffer-changed` and `gaffer-task-status`.
- Effects live in their own files under `src/effects/`; git work sits behind the git port and thread work behind the `Threads` port, so the effects are testable without them.
- The core keeps the first flow definition by reference for the whole process. `defineFlow` rewrites each registered effect to run through the newest load's effects, so a plugin reload takes effect without a new flow.

## Consequences

- The core is unchanged.
- After a reload only the effects' `run` follows the new code; stages, `limit` and `group` stay from the first load.
- The projection's maps reset on a reload: the first pass re-publishes `gaffer-changed`, and stage toasts during the reload are lost.
- Timers and task dependencies are out of scope.
- The effect set is closed: adding an effect means a new name in `EffectName` and an entry in the stage rules.
