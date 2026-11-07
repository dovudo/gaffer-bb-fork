# ADR 0028: Settings over board RPC

## Status

Proposed

## Context

Per-project settings (ADR 0013) are changed only through `bb gaffer-bb settings set`. The setup view needs a configured preset for "describe your flow" (ADR 0027), so the board needs a settings view. The old `configGet`, `configSet` and `configReset` stubs (ADR 0010) have another shape.

## Decision

- Both settings RPCs check the project first and throw `Gaffer: project <id> not found` for an unknown one.
- `projectSettings({ trackerId })` returns `{ configured, settings, issue, presetNames }`. An invalid row gives `settings: null` and `issue: { field: "", message }`; the view then offers only Reset to defaults and Close.
- `saveSettings({ trackerId, patch, reset? })` calls `store.updateSettings(trackerId, patch, reset)`, then `changed()`, and returns `{ ok: true, settings }` or `{ ok: false, issues }`. `patch` is validated by the store. A `ZodError` gives one `{ field, message }` issue per zod issue, `field` being the zod path joined with `.`; an `isInvalidSettings` error (an invalid row) gives one `field: ""` issue; any other error is rethrown, so the RPC fails.
- The view matches an issue to a form field by the path's first segment (`verify.0.name` → `verify`) and shows `""` issues and issues with no matching field at the top.
- The app sends only the changed fields. Verify commands are edited as `name=run` lines: whitespace-only lines are skipped, each line splits at the first `=`, and both sides are trimmed. A loaded command whose name holds `=`, whose name or run holds a newline, or differs from its trimmed form cannot round-trip and locks the verify field.
- The `config*` stubs stay unchanged.

## Consequences

- Settings change from the board and the CLI alike; a change applies from the next launch (ADR 0013).
- `updateSettings` merges the patch into the stored row before resolving it, so a patch can repair an invalid row. A non-reset save that leaves the row invalid, or over a row that is not JSON, is refused with a `field: ""` issue.
