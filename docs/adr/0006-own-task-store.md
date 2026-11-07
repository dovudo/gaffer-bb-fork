# ADR 0006: Own task store

## Status

Accepted

## Context

bb Tasks has a fixed status enum and no engine hooks. The demo plugin copied it wholesale. The task stage lives in the Gaffer core, so a second, fixed status model next to it only duplicates state.

## Decision

- The plugin keeps its own tables in the plugin SQLite (`bb.storage.database()`): `projects`, `tasks`, `labels`, `task_labels`, `comments`, `presets`, `task_threads`, `core_tasks`.
- Task keys are `PREFIX-n`: the project prefix (unique, uppercase) and a per-project counter (`projects.next_task_number`).
- `tasks.stage` is a projection of the core stage, written by the core sync; default `backlog`. The core stays the source of truth.
- `core_tasks` links a plugin task to its core task.
- Schema is an ordered statement list (`src/store/sql.ts`), applied with bb's `storage.migrate`.
- Store functions validate input and rows with zod and are plain functions behind `createStore(db)`.

## Consequences

- No bb Tasks UI or CLI for these tasks.
- Importing from bb Tasks is a later decision.
- A stage change must go through the core sync; writing `stage` directly is only for that sync.
- Tests run on in-memory `better-sqlite3` (devDependency).
