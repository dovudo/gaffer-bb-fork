# ADR 0026: Setup view and setup RPCs

## Status

Proposed

## Context

A project with no flow opens on the built-in kanban board without saying so, and applying a flow takes a raw `applyFlow` RPC call (ADR 0021). The first open should offer a choice, show what an apply would change, and apply through the version machinery without racing a second apply.

## Decision

- Module `src/setup` serves the setup RPCs. Its contract and handlers are spread into the board contract and `boardHandlers` (`...setupContract`, `...setupHandlers(ports)`), so the app keeps one `Rpc` type. `src/setup` never imports `src/board`; `SetupPorts` is a structural subset of `BoardPorts`. Every input is keyed by `trackerId`.
- `setupState({ trackerId })`: `needsFlow` (no stored version and no tasks), `implicitFlow` (no version but tasks), `configured`, `version` (the latest stored version number, readable or not; null: none), `flowName` (the active spec's name, `KANBAN_SPEC`'s with no version, null when the stored version is unreadable), `describeBlocked` (ADR 0027) and `templates: { kanban: KANBAN_SPEC }`; templates are sent as data. An unknown project throws `Gaffer: project <id> not found`.
- `flowPreview({ trackerId, spec })` writes nothing: `applyChecks` issues, or `{ spec, warnings, columns, changes, baseVersion, base, same, openTasks, currentIssue }`. `columns` come from `spec.columns` and `columnRules` alone. `changes` are `diffLines` of `specDiff` against the active spec, compared as canonical JSON (object keys sorted recursively, array order kept). `baseVersion` is `store.latestFlowVersion(trackerId)?.version ?? null`, read from the store and not from `activeOf`'s `Pinned`, so an unreadable version keeps its number and `setupApply` from it is not refused as stale; `base` is `version N` or `built-in kanban` for it. When that version is unreadable, `currentIssue` holds the reason and `specDiff` gets a null current. `same` = `baseVersion !== null`, `currentIssue` null, and the active spec's canonical JSON equal to the new spec's; so `KANBAN_SPEC` on a fresh project gives `changes: []` with `same: false` (applying it still stores version 1), and the UI disables Apply only when `same`. `openTasks` counts the project's stored tasks whose stage is neither done nor canceled, where the stage is the core task's `stageName`, else the stored stage when there is no core task (the board's `stageIdFor` rule, re-implemented in `src/setup/open-tasks.ts`).
- `setupApply({ trackerId, spec, baseVersion })` is a Drain-only wrapper: `applyFlowVersion(engine, trackerId, spec, ApplyMode.Drain, { latest: baseVersion })`, so an apply from a stale preview is refused with `STALE_FLOW` (ADR 0029). On success it calls `settled()`, never `changed()`.
- With no engine, `flowPreview` and `setupApply` return `Gaffer engine is starting`.
- The preview offers Preview again next to an apply refusal: it runs `flowPreview` on the same spec, so a `STALE_FLOW` refusal gets a fresh `baseVersion` without a new draft.
- Under Drain, open tasks stay on their flow. The preview shows `N open tasks stay on their current flow (Drain). To move them, run bb plugin rpc call gaffer-bb migrateFlow --input-file input.json` with `{"projectId": "<trackerId>"}` (README, Flow versions).
- App screens: the screen opened or closed to is kept per `trackerId` (`OpenedScreens`) for the page session, so Skip and Close on one project hold whatever is done in another; `screenOf` reads that project's entry, a null tracker gives Main. One `setupState` query store is refetched on `gaffer-changed`. Opening Setup or Settings closes the side panel, task and thread, via `openTask(null)`; `<main>` is hidden by `mainHidden(screen, fullPanel)` = `boardControlsShown(screen) && fullPanel`. Board controls are hidden on Setup and Settings. The page keys are unchanged: a view key there changes the view underneath, and that view shows after Skip or Close. `app/setup` and `app/settings` are modules: `app/page` imports `SetupView` and `useSetupState`, and `SettingsView`, only through their `index.tsx`.

## Consequences

- Migrate is not offered from the setup view; the Drain notice keeps the working migrateFlow RPC command (no cli→ui edge; the CLI alternative is `flow migrate`, [ADR 0031](0031-flow-migrate-command.md)).
- The setup view's diff is structural (`SpecDiff`), not a text diff of the JSON.
- `openTasks` treats only the kanban `done` and `canceled` as closed, so a task in a custom spec's final stage counts as open.
