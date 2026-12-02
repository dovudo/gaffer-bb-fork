# ADR 0017: Dynamic registration by pinned version

## Status

Proposed

## Context

The core keeps one flow per name for the whole process (`FLOW_NAME = "board"`, ADR 0015) and has no API to redefine it. `../gaffer` must not be edited, and a restart does not help: the registry and `globalThis.gafferBbFlow` live as long as the process. Tasks of different projects, pinned to different versions (ADR 0016), share that one flow.

## Decision

The single core flow `board` is registered as the union of all versions and changed in place; each effect, and each person's call, uses the spec of the task's pinned version.

- Registered stages are the union of `KANBAN_SPEC` and every readable stored version; registered effects are every effect name of that union plus the internal effects `enter`, `displace` and `repin` (`InternalEffect`).
- Each registered effect `N` runs `N` of the spec pinned in the run's snapshot (`context.task.data.flowVersionId`).
- A person may call only the actions of the pinned spec's stage; internal effects are never callable.
- A new version refreshes the registered definition in place; the newest plugin load's `Ports` build it.

Mechanics (union order, `onEnter` merging into `enter`, the per-version cache, escalation of a missing effect, the registrar, the gate order) are in the [Reference, Flow versions](../reference.md#flow-versions).

## Alternatives

- One core flow per version or per project: the core keeps flows by name for the process and its queues are fixed at `startCore`.
- Restarting the engine: does not clear the core's registry.
- Editing `../gaffer` to add `redefine`: out of scope for item 4.

## Consequences

- Depends on core internals: by-reference reads of `definition.stages` and `definition.effects`. A supported `redefine` and dynamic queues are a needed core change.
- The union only grows: a refresh never removes a registered stage or effect, even after a project and its versions are deleted. `enter` launches are no-ops for pins without an `onEnter`, and history shows raw `enter`/`repin` rows.
- `limit`, `group` and `retries` come from the first spec that sets them; applying a version that adds a limited effect or changes these options is refused.
- An unreadable stored version is left out of the union and its tasks are refused with `flow version <n> of project <id> is invalid: <issue>`.
- Board moves follow the pinned spec ([ADR 0023](0023-moves-from-the-pinned-spec.md)). Only deletion stays guarded: it is refused where the pinned stage rule differs from the built-in, the stage is unknown, a pinned task outside the working stages has a running effect or a live thread, or the engine or the task's core link is unavailable in a project with versions.
