# ADR 0009: Agent threads

## Status

Accepted; the fixed `built` completion is superseded by [ADR 0020](0020-build-completion-from-the-pinned-spec.md).

## Context

Gaffer builds each task with an agent. The plugin runs agents as bb threads and must know when one has finished, so that Gaffer can verify and merge.

## Decision

- One bb thread builds a task. It runs in an unmanaged workspace at the task's worktree path, on an explicit `hostId`: the preset's machine, else bb's primary host, else the first connected host.
- The thread is attached to the task in `task_threads` (`live_status` follows `thread.active`, `thread.idle`, `thread.failed`, `thread.deleted`).
- An idle build thread means the agent is done: when the thread is the task's `data.threadId`, the task is in `building` and no effect runs, the plugin calls `built`. Other attached threads (investigators) never trigger it.
- Rework and verify failures steer the same thread (`steer-if-active`) when it is alive; a dead one is replaced by a new spawn. `retry` drops the worktree and the thread id, `rebuild` keeps the reason as context.
- `investigate` spawns a second thread with `SETTINGS.investigateModel` and leaves the stage unchanged.
- All bb thread calls sit behind the `Threads` interface in `src/threads`; tests use a fake.

## Consequences

- The seed prompt is the only guard: nothing stops an agent from leaving the worktree, pushing, or changing files in an investigation. Verify and the review diff catch the damage afterwards.
- A thread that stops without finishing the work is treated as done; verify decides.
- A finish signal that arrives while a `build` effect still runs is dropped; the task then waits for the next idle.
