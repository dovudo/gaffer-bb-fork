# ADR 0066: A merge conflict goes back to the builder by itself, twice

## Status

Proposed. Branch `fix/stabilise`.

## Context

Five times in two days a task passed every check and stopped at `merging` with `merge conflict in: <files>`, then waited for the owner to press "Resolve conflicts". That button is the `rebuild` action: the builder gets the conflict as context, rebases and resolves. The owner's rule: Gaffer does reversible steps by itself and writes one line about it.

## Decision

- The engine, not the flow, resolves: on the projection pass (`src/engine/conflict.ts`, beside the outage retry), a task in `needs_human` with no running effect, whose reason starts with `merge conflict in:` and whose pinned stage offers `rebuild`, is sent back through `rebuild`, fenced on the core counter inside the project lock. No flow version changes; a flow without `rebuild` in `needs_human` is left alone.
- At most twice per task, counted in the task's data as `conflictResolves` (durable, never reset). The third conflict waits for a person as before.
- Each resolve writes one system comment: "Gaffer: the merge stopped on a conflict in <files>; sent the agent to resolve it by itself (1 of 2)."
- A refused call (stale counter, a person acted first) takes its count back.

## Alternatives

- A `resolve` parameter on the merge block that routes to the build stage directly: needs a new flow version for every code flow and a migration of running tasks.
- Counting in memory, like the outage retries: a restart would allow two more each time.

## Consequences

- The task still enters `needs_human` for one pass before it is sent back. That entry is not announced (no toast, chime or push, ADR 0045); the third conflict is.
- `BoardData` gains the optional `conflictResolves`.
