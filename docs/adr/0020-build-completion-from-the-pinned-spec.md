# ADR 0020: Build completion from the pinned spec

## Status

Proposed

## Context

ADR 0009 calls the fixed effect `built` when a task's build thread goes idle in `building`. With versions (ADR 0017) a pinned spec may rename the build stage or its completing action, so a fixed name would be refused by the gate or run the wrong goto.

## Decision

- An idle build thread submits `completionOf(pinned spec, stage)`: the action of the task's stage that is a goto to the finished stage of that stage's build `onEnter`.
- A stage without such an action submits nothing; an unreadable pin submits nothing and warns with its reason.
- The other conditions of ADR 0009 stay: the thread is the task's `data.threadId` and no effect runs.

This supersedes ADR 0009's fixed `built` in `building`.

## Alternatives

- Keep `built` and require every spec to name it: makes one effect name part of the spec format.
- A completion field on the build block: duplicates the goto the spec already has.

## Consequences

- A stored version whose build `onEnter` has no goto to its finished stage never completes its builds; applying a version must refuse it.
- For `KANBAN_SPEC` the result is `built`, unchanged.
