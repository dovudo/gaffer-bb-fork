# ADR 0027: Flow drafts from an agent thread

## Status

Proposed

## Context

"Describe your flow" turns a person's description into a flow spec (ADR 0015). The plugin calls no model directly; agents run as bb threads (ADR 0009). The draft must be validated with the spec schema and previewed (ADR 0026) before anything is applied.

## Decision

- `describeFlow({ trackerId, description })` (description 1–20000 characters) spawns one unmanaged bb thread with the project's preset (`settings.presetName`, its `permissionMode`), title `<PREFIX> · describe flow` and `draftPrompt(description, path)`: the role, the description, `toJSONSchema(flowSpec, { io: "input", unrepresentable: "any" })`, each `BlockKind`'s params schema, the `KANBAN_SPEC` example, and the rules (you run in `<path>`; do not change files; end with exactly one fenced `json` block). It returns `{ threadId, path }`.
- Path: the linked bb project's source path (`sourcePath(bbProjectId, AbortSignal.timeout(10_000))`), else `settings.repoPath`; a rejecting `sourcePath` (bb unreachable, timeout) counts as no source path. Host: `await threads.resolveHostId(preset.machineId)`. A missing path or host refuses with its reason.
- `describeBlocked` (in `setupState`) is local only, with five reasons: invalid settings (`settings are invalid; open Settings and reset them (<message>)`), not configured, no `presetName`, preset missing, not linked to a bb project.
- `describeFlow` checks the project first, then those five reasons, then the path and host, and throws `Gaffer: <reason>` for every one (`Gaffer: project <id> not found` for an unknown project); it then spawns nothing.
- `flowDraft({ trackerId, threadId })` throws `Gaffer: project <id> not found` for an unknown project, then reads the thread; `threadId` is not checked against the project. `DraftState`:
  - no engine → `Running` with `idle: false`;
  - deleted or status `error` (`ThreadStatus.Error`) → `Failed` with `retry: false`;
  - a throwing `threads.get` or `threads.output` (transient SDK or network errors, unknown thread) → `Failed` with `retry: true` and the error message;
  - idle (`ThreadStatus.Idle`) with no output → `Running` with `idle: true`;
  - idle with output → `replyJson` of the last fenced `json` block: a reason (`no json block in the reply`, `invalid JSON: <message>`) → `Failed` with `retry: true`; else `Done` with `{ preview, draft }`, `preview` being `flowPreview` of the draft;
  - any other status → `Running` with `idle: false`.
- The app polls `flowDraft` every 2 s, stops after 3 idle results in a row, on `Done` or on `Failed`, and offers Check again when it stopped on idle or `Failed` has `retry`. A `Done` draft offers Preview draft. The describe part stays mounted, hidden, while a preview shows, so Back returns to the started thread and its draft.
- The no-edit rule is advisory: the thread runs with the preset's permissions in the source checkout.
- `DraftState` and type-only setup outputs are re-exported from `src/board/ui.ts` (ADR 0012). `BoardPorts` gains `sourcePath(bbProjectId, signal)`, typed as `SetupPorts["sourcePath"]`.
- `src/threads` exports `ThreadStatus { Idle, Error }`, the statuses this mapping reads; `src/effects/build.ts` keeps its literals.

## Consequences

- An agent with write permissions can still change the checkout; the prompt only asks it not to.
- A draft is never applied without a preview and `setupApply`.
