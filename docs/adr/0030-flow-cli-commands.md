# ADR 0030: Flow CLI commands

## Status

Proposed; skill rule, the move/action open question and, for `action --comment`, the no-`changed()` rule superseded by [ADR 0037](0037-cli-operates-custom-flows.md)

## Context

Item 7: an agent changes a project's flow when a person asks ("add a security-review stage"). The setup view (ADR 0026) and the flow RPCs (ADR 0021) can do it, but an agent works through `bb gaffer-bb`. This ADR extends ADR 0011's command list and the skill's scope: flow changes happen only on request; an agent never runs move or action on a task, and flow commands that move tasks (`--mode migrate`, `flow migrate`) run only when a person explicitly asks (ADR 0031). ADR 0011's decision is not changed.

## Decision

- `flow show`: the active spec, read through `pinResolver(...).ofVersion(latest?.id ?? null)` (the flow_versions id; null is `KANBAN_SPEC`). Text mode: the spec on stdout as `JSON.stringify(spec, null, 2)` plus a trailing newline and `ABC runs version N` / `ABC runs the built-in kanban` on stderr, so `> flow.json` keeps only the spec. `--json` gives `{project, version, spec}`, `version` the per-project number or null. This one response is the only source of both the spec to edit and the `--base` to apply it on. An unreadable latest fails with `invalid_version` and `showHint`. `flow show` and `flow history` do not need the engine: show reads through `pinResolver(store, engine())`, which falls back to the store while the engine starts; history reads only the store.
- `flow history`: one row per version, the built-in kanban first: VERSION (`builtin` or the per-project number, never the global id, ADR 0016), CREATED, TASKS, STATE (`active`, `active; invalid: <reason>`, `invalid: <reason>` or empty). The built-in row has an empty CREATED and counts the pins whose flowVersionId is null; stored rows print `createdAt` as stored. TASKS counts all tasks pinned to the version, done and canceled included (`store.taskPins`, the same data as the flowVersions RPC). `--json` gives `{project, versions, pins}`: `versionEntry` rows, the shape the flowVersions RPC returns.
- `flow validate <file>`: `applyChecks` without `expected`; writes nothing. It needs the engine, since `applyChecks` reads `engine.versions.pinned`; while the engine starts it fails with `engine_starting`. Success: `{project, valid: true, warnings}`; text `valid` and one line per warning.
- `flow apply <file> --base <N|builtin> [--mode drain|migrate]`: `applyFlowVersion(engine, projectId, spec, mode, {latest: base})`. `--base` is required and comes only from the same `flow show --json` response; drain is the default. A `--base` that is neither `builtin` nor a positive integer fails with `invalid_value` and `versionHint`. Success: `{project, version, warnings, migrated, displaced, draining, unfinished}`; the drain headline is `Applied flow version N to ABC (drain); existing tasks stay on their version. To move them: bb gaffer-bb flow migrate --project ABC`, the migrate headline `Applied flow version N to ABC (migrate)`. Text output is the headline, then one line per warning, then one `<list>: ABC-1, ABC-2` line per non-empty outcome list (migrated, displaced, draining, unfinished).
- A refusal is one `path: message` line per issue on stderr. `STALE_FLOW` → `refused` + the command's stale hint (`flowHint` for apply; rollback's in ADR 0032); any other refusal → `invalid_spec` + the command's hint (`VALIDATE_HINT` for apply and validate).
- The `refused` message is the engine's shared `STALE_FLOW` text (`…since the preview; preview again`). The CLI has no preview step; its next step is the stale hint. The engine text stays shared.
- Hints and command texts are defined once in `src/cli/flow-hints.ts`. A hint that names a command repeats the command's own `--project` value at the end of that command (`bb gaffer-bb flow history --project XYZ`), so after an explicit `--project` it never points at the thread's linked project. Without `--project`:
  - `showHint`: its text adds the rollback step and is quoted in ADR 0032
  - `flowHint`: `run \`bb gaffer-bb flow show --json\` once, redo the edit on its spec and pass its version as --base (null → builtin)`
  - `VALIDATE_HINT`: `fix each \`path: message\` and validate again`
  - `versionHint`: `a version number from \`bb gaffer-bb flow history\`, or builtin`
  - `migrateCommand(prefix)` and the drain headline always name the resolved prefix.
- Spec files are read through `textOf`, so a relative path resolves against the invoking thread's cwd on its machine.
- Error codes use the ADR 0011 envelope: `invalid_json`, `file_unreadable`, `invalid_spec`, `invalid_version`, `invalid_value`, `refused`, `engine_starting`, `command_failed`.

## Alternatives

- Optional `--base`: two agents or an agent and the setup view race (ADR 0029).
- Base from a separate `flow history` call: the spec and the base can come from different versions, which overwrites a change.
- A CLI-specific stale message: needs an engine change for wording only.

## Consequences

- show, history and validate are read-only.
- The engine publishes `CHANGED_CHANNEL` once per write and the CLI never calls `changed()` for an engine write (`action --comment` calls it for its comment write, [ADR 0037](0037-cli-operates-custom-flows.md)). As with the flow RPCs and other CLI writes, the board watcher may announce the same write again, because CLI deps have no `settled()` port.
- `history --json` grows linearly: at ~3 KB per kanban-sized spec the 1 MiB CLI output limit is reached near 350 versions.
- Open question: CLI move and action for custom stages and spec-only actions, answered by [ADR 0037](0037-cli-operates-custom-flows.md); `list --status` for custom stages is still open.
