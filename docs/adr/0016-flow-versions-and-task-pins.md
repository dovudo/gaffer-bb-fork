# ADR 0016: Flow versions and task pins

## Status

Proposed

## Context

ADR 0015 made a flow a JSON spec, but only the built-in `KANBAN_SPEC` runs. Item 4 stores a spec per project and lets it change while tasks are in flight. A task started under one spec must keep running that spec's effects, or its durable steps replay against different code.

## Decision

- A project's flow is a list of immutable versions in the store table `flow_versions(id, project_id, version, spec, created_at)`, `UNIQUE(project_id, version)`, deleted with its project. `version` counts 1, 2, … per project; `id` is global. `spec` is `JSON.stringify` of the spec `parseFlowSpec` returned (the normalized output, not the raw input), so a stored version reads back equal to what was checked.
- The latest version of a project is its active one. A project without versions runs `KANBAN_SPEC`.
- A task is pinned to one version: `null` means `KANBAN_SPEC`, otherwise a `flow_versions.id`.
- `createTask` pins a new task to its project's latest version (`tasks.flow_version_id`, nullable, referencing `flow_versions.id`).
- The core task's data holds the authoritative pin: `BoardData.flowVersionId?: number | null`; a missing field means built-in. `ensureCoreTask` writes it from the store pin. Readers check it at runtime (`pinOf`): a present value that is neither `null` nor a positive integer is malformed, refused like an unreadable version with `task <id> has a malformed flow version pin: <value>`, and never read as built-in.
- `tasks.flow_version_id` is the creation pin and afterwards a mirror for listing. Only a migration to a newer version changes a pin; it writes the core data first and the mirror after.
- `src/store` stores the spec as text and does not import `src/spec`; parsing is the reader's job.

## Alternatives

- One mutable spec per project: tasks in flight would run changed effects.
- A separate launch-version table per effect run: the core already snapshots the task, including its data, when an effect starts.
- A pending version activated later: no case needs it yet; the latest version is active at once.
- The store column as the only pin: the core could not see it from inside an effect, and a crash between the two writes could split them.

## Consequences

- A stored version must stay parseable by later code; one that is not cannot run its tasks, which are then refused as invalid.
- Versions are never deleted, so whatever is built from all of them only grows.
- Two pin copies exist; the mirror is re-synced when a migration is reconciled or rerun.
