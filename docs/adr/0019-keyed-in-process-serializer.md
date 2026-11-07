# ADR 0019: Keyed in-process serializer

## Status

Proposed

## Context

A gated call (ADR 0018), a migration and a registry refresh (ADR 0017) each read state, decide, then write. Two of them on one project, or a refresh racing a plugin reload, must not interleave. The core has no lock for this, and the plugin runs in one process.

## Decision

- One keyed promise chain per process (`Serialize`): work on a key runs after every earlier work on that key; different keys run independently.
- Keys: the project id for calls, lifecycle finish, `migrateFlow`, build-time reconciliation and task deletion of that project (the deletion guard, its cancel and the delete as one unit); `flow-registry` (`REGISTRY_KEY`) for plugin load and `applyFlowVersion`.
- Order: `REGISTRY_KEY` is always taken before a project key, never after.
- The chain lives on `globalThis.gafferBbSerialize` (`sharedSerialize()`), so a reloaded plugin shares the old instance's chain.
- Not re-entrant: work must not wait on its own key. Code that runs inside a held key (reconciliation, `callUnlocked`, the migration loop, the deletion cancel) is lock-free and says so.

## Alternatives

- A database lock: the store is SQLite and the core is Postgres; neither covers both, and both are in one process.
- Optimistic retries on stale counters only: does not order registry refreshes.

## Consequences

- Correct only within one process; a second process on the same data is not ordered.
- A slow apply delays the next plugin load and that project's calls.
