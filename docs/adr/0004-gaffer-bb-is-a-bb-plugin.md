# ADR 0004: gaffer-bb is a bb plugin

## Status

Accepted; `npm run build` in check per [ADR 0036](0036-build-in-check.md)

## Context

The wrapper runs inside bb. bb builds the server and app bundles of a plugin from a manifest (`bb plugin build .`). DBOS, used by the Gaffer core, cannot be bundled, so the core has to load at run time instead of being part of the bundle (to be decided in ADR 0005).

## Decision

- The manifest is the `bb` field in `package.json`: name, description, icon, `server: ./server.ts`, `app: ./app.tsx`. `engines.bb` and `engines.bbPluginSdk` state the minimum versions.
- `@get-bb/plugin-sdk` is pinned to 0.6.37 as a devDependency. bb shims react, zod and sonner at run time.
- `server.ts` and `app.tsx` stay at the repo root and only wire modules from `src/` and `app/`.
- `tsconfig.plugin.json` type-checks `server.ts`, `app.tsx`, `app/` and `src/rpc` (DOM lib, JSX, no `exactOptionalPropertyTypes` because the SDK types do not satisfy it). The rest of `src/` keeps the strict config.
- `npm run check` ends with `build:plugin` (`bb plugin build .`), so a broken bundle fails the check. `npm run build` (tsc for `src/`) stays.
- The plugin version is a constant in `src/rpc/version.ts`, tested against `package.json`; the bundle cannot read `package.json` at run time.

## Consequences

- `npm run check` needs the `bb` CLI on PATH.
- The plugin is installed with `bb plugin install <path>`.
- Bumping the version means changing `package.json` and `src/rpc/version.ts`; the test catches a mismatch.
