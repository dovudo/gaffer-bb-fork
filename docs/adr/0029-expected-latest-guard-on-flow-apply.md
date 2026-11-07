# ADR 0029: Expected-latest guard on flow apply

## Status

Proposed

## Context

The setup view applies the spec it previewed (ADR 0026). A second apply between the preview and the click, or two clicks from one preview, must not store a version the person did not see. Checking the latest version outside the engine's project lock (ADR 0021) races.

## Decision

- `applyFlowVersion` and `applyChecks` gain an optional last argument `expected: ExpectedLatest` (`{ latest: number | null }`, null: no stored version).
- Right after the project-exists check, inside the project lock, `applyChecks` compares `expected.latest` with `store.latestFlowVersion(projectId)?.version ?? null` and refuses with `STALE_FLOW` (`the flow changed since the preview; preview again`) when they differ. Nothing is stored or published.
- The engine index exports `applyChecks`, `STALE_FLOW` and `ExpectedLatest`.
- `applyFlow` passes no `expected` and is unchanged.

## Consequences

- Two concurrent applies from one preview store one version and publish once.
- An unreadable latest version still has a number, so a preview of it is not refused as stale.
