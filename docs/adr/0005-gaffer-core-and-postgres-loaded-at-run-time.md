# ADR 0005: Gaffer core and Postgres loaded at run time

## Status

Accepted

## Context

bb bundles the plugin server with esbuild (ADR 0004). The Gaffer core uses DBOS, which cannot be bundled, and `embedded-postgres` ships native binaries. The core is a sibling checkout, not yet published, and has no `prepare` build.

## Decision

- `gaffer` is a `file:../gaffer` dependency for now. When the core gets a `prepare` build it moves to a git tag. The core's `dist` must be built first (README, Develop).
- `gaffer` and `embedded-postgres` are never imported statically from the bundled entries. `src/core/load.ts` resolves them with `createRequire` from the plugin's `package.json` (the directory from `bb.sdk.plugins.getSource`) and imports them dynamically.
- Each plugin runs its own embedded Postgres: port 54342, persistent data dir `${tmpdir()}/gaffer-bb-pg`, initialised on first run.
- A background service `core` loads, starts Postgres and the core, reports status, and on abort stops the core, then Postgres.
- Status (`starting`, `ready`, `failed: …`, `stopped`) lives on `globalThis`, because Node keeps the core module across a plugin reload; the core itself allows one start per process. RPC `engineStatus` returns `{ ready, message }`.

## Alternatives

- Bundle the core: DBOS breaks.
- A shared Postgres from the user: more setup, no isolation.

## Consequences

- A fresh clone needs the core built before `npm run check` integration tests and before the plugin can start.
- The fixed port allows one plugin instance per machine; a conflict shows as `failed: …`.
- Moving to a published core changes only `package.json`.
