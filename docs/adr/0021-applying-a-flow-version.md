# ADR 0021: Applying a flow version

## Status

Proposed; extended by [0029](0029-expected-latest-guard-on-flow-apply.md)

## Context

A new version (ADR 0016) must reach tasks already in flight. Tasks idle in a stage the new version removes cannot stay there, and a running effect cannot be switched mid-run. Moving a pin is two writes plus a core call; a crash between them must not leave a task half-migrated.

## Decision

`applyFlowVersion(projectId, spec, mode)` checks, stores (`JSON.stringify` of the parsed spec, ADR 0016), registers and then migrates, under `flow-registry` and then the project key (ADR 0019).

- Refusals, before anything is stored: reserved names (`enter`, `displace`, `repin`); changed `limit`, `group` or `retries`; a new limited effect; an `onEnter` that would become `enter` where some spec's `onEnter` has options; no `backlog`; no `needs_human`; an `onEnter` on `needs_human`; a build block as an action; a build `onEnter` without a goto to its finished stage. Stage ids outside the store `Stage` enum are warnings, returned with the result.
- `ApplyMode.Drain` stores and registers only: no task is touched, tasks keep their pins and finish under their version, new tasks get the new one, and the result's task lists are empty.
- `ApplyMode.Migrate` moves each task of the project to the new version without re-entering a stage: an idle task in a kept stage is repinned (`repin`); an idle task in a removed stage is displaced to `needs_human` with the reason `stage <stage> was removed in flow version <n>` (`displace`); a task with a running effect or a live thread drains; closed tasks keep their pin; a task with a pending intent or an unreadable pin is left unfinished.
- Durable intent protocol: write `flow_migrations(task_id, flow_version_id, expected_counter, created_at)` (one row per task, deleted with the task), `core.update` the pin, call `repin`/`displace` with `expectedCounter` and `requestId: migrate:<taskId>:<target>:<counter>`, write the mirror, delete the intent.
- Repin or displace is decided when the call is made, from the intent's target and the current core snapshot.
- A migration targets a stored version only; `migrateFlow` in a project without versions changes nothing.
- Counter rule: the intent's counter decides whether the call landed; the `requestId` only guards a duplicate submit. A pending intent is never overwritten.
- Reconciliation resumes or drops intents at build, before a gated call of that task, and in `migrateFlow`. It is lock-free; callers hold the project key.
- RPC: `flowVersions` (each version with its stored spec and an `issue` when unreadable, and each task's key and pin), `applyFlow`, `migrateFlow`. Results name tasks by key and versions by their per-project number.

Mechanics (the per-task loop order, what counts as closed, re-displacing a task already at the target, the gate's refetch after reconciliation) are in the [Reference, Applying a version](../reference.md#applying-a-version).

## Alternatives

- Re-entering kept stages: re-runs `onEnter` work such as claims and builds.
- A fence-only check without intents: a crash after `core.update` leaves a pin no one finishes.
- Setting the pin when the running effect finishes: needs a core hook.

## Consequences

- History shows `repin` and `displace` rows.
- A failed reconciliation blocks that task's calls with `Gaffer: <effect> waits for a flow migration; run migrateFlow`.
- Draining and unfinished tasks are moved by the migrateFlow RPC or `bb gaffer-bb flow migrate` ([ADR 0031](0031-flow-migrate-command.md)).
- A counter taken before a migration is stale afterwards.
