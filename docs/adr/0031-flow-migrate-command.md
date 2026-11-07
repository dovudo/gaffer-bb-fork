# ADR 0031: Flow migrate command

## Status

Proposed

## Context

`flow apply` drains by default (ADR 0030): existing tasks stay on their version. Moving them later needs the migrateFlow RPC (ADR 0021). Re-applying the same spec with `--mode migrate` would store a duplicate version only to move tasks.

## Decision

- `bb gaffer-bb flow migrate [--project ABC]` runs `migrateFlow(engine, projectId)` and moves every task to the latest version. It goes beyond the item-7 command list on purpose: after a drain apply it is the only way to move tasks without storing a duplicate version.
- Output `{project, version, migrated, displaced, draining, unfinished}`. Text: `Migrated ABC to version N` and one line per non-empty list; with draining tasks it adds `run \`bb gaffer-bb flow migrate --project ABC\` again once draining tasks settle`. A project without versions: `ABC has no stored versions; nothing to migrate`, version null, no publish.
- An unreadable latest fails with `invalid_version` and `showHint` (ADR 0030).
- The command text is defined once, `migrateCommand(prefix)` in `src/cli/flow-hints.ts`; apply's drain headline and the run-again line use it.
- Agents migrate only when a person explicitly asks. The skill states this rule; CLI output only names the command.

## Consequences

- The Drain notice and the call-gate text keep naming the migrateFlow RPC, which still works, so there is no cli→ui edge.
- The engine publishes once per migrate and the CLI never calls `changed()`; the board watcher may announce it again (no `settled()` port), as in ADR 0030.
