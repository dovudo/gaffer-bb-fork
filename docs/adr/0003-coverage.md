# ADR 0003: Coverage

## Status

Proposed

## Context

Coverage shows which lines of `src/` no test reaches.

## Decision

- `npm run coverage`: `@vitest/coverage-v8` over `src/` for unit and integration tests. Report in `coverage/tests/`.
- Writes text, `lcov` and `coverage-summary.json`. No threshold yet.

## Consequences

- Coverage needs no extra tool beyond Vitest.
- `coverage/` is git-ignored.
