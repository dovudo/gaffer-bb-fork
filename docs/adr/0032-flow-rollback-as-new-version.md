# ADR 0032: Flow rollback as a new version

## Status

Proposed

## Context

An agent or a person wants an earlier flow back. Versions are append-only and tasks are pinned to them (ADR 0016), so the earlier row cannot become latest again. A corrupt latest version also blocks `flow show`, the usual start of an edit (ADR 0030).

## Decision

- `bb gaffer-bb flow rollback <N|builtin> --base <N|builtin> [--mode drain|migrate]` stores the target's spec as a new version through `applyFlowVersion(…, {latest: base})`, drain by default.
- Check order: the inputs (target and `--base` versions, `--mode`; invalid → `invalid_value`), the project, the engine (not running → `engine_starting`), then:
  1. a stale `--base` → `refused` + `rollbackBaseHint`: `pass the active VERSION from \`bb gaffer-bb flow history\` as --base`, even when the target equals the active spec. A rollback has no edit to redo, and `flow history` still works when the latest version is corrupt, where `flow show --json` fails;
  2. the target: looked up by per-project version within the selected project (none → `version_not_found` + `rollbackHint`; the code joins ADR 0030's error-code list for `flow rollback`), then resolved by its flow_versions id; unreadable → `invalid_version` + `rollbackHint`;
  3. the active spec readable and `canonicalJson` equal to the target → exit 0, `ABC already runs version K; nothing stored` (or `… the built-in kanban; nothing stored`), where K is the active version read in this step (equal to `--base`, which step 1 checked); when K is another row than the target, the line adds `(the spec of version T)`. JSON `{project, target, version, stored: false}` with `version` = K, no publish. An unreadable active version skips this check.
- Success: `Rolled back ABC to version K as version N (<mode>)` (or `… to the built-in kanban as …`); drain adds `; existing tasks stay on their version. To move them: bb gaffer-bb flow migrate --project ABC`. JSON `{project, target, version, stored: true, warnings, migrated, displaced, draining, unfinished}`. Rollback shares apply's reply helper: it passes the headline as a function of the stored version, `rollbackBaseHint` as the stale hint, and adds `target` and `stored` to its JSON body.
- Non-stale refusals, such as a stored version the current build rule rejects → `invalid_spec` + `rollbackHint`: `pick another version from \`bb gaffer-bb flow history\``.
- Corrupt latest: `showHint` is `run \`bb gaffer-bb flow history\`; roll back with \`bb gaffer-bb flow rollback <older VERSION> --base <the active VERSION from flow history>\`, then run \`bb gaffer-bb flow show --json\` again`. This is the one case where `--base` comes from `flow history` instead of `flow show --json`, so rollback's `--base` help names `flow history` (apply's names `flow show --json`).
- Every hint repeats the command's `--project`, as in ADR 0030.

## Alternatives

- `already_active` as a failure: a retry after success would fail.
- A no-op check by version number only: misses a later version with the same content.

## Consequences

- History keeps every version; a rollback is one more row with the target's stored JSON.
- `src/setup` exports `canonicalJson`, and the CLI gains a `cli → setup` edge beyond ADR 0011's `Store`, `Engine` and `Threads`. It imports only this pure helper, no RPC contract or handler, so the CLI stays testable with the fake core and fake threads. The setup preview's no-op check and rollback's compare the same way. The helper stays in `src/setup` to keep the change small.
- Rollback reads the target and the active spec through the resolved engine (`engine.store`, `engine.versions.pinned`), not `pinResolver`, because it requires the engine anyway.
