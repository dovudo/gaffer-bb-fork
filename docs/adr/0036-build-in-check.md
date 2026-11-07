# ADR 0036: Build in check

## Status

Proposed

## Context

ADR 0004 keeps `npm run build` (`tsc -p tsconfig.build.json`) next to the plugin bundle, but `npm run check` (ADR 0002) never ran it. It rotted to 93 errors: `tsconfig.build.json`'s `exclude` replaces the parent's, so it compiled `src/rpc`, `src/server` and the plugin entry files under the base config. Those plugin-checked files fail type checking there (TS2322 in `src/board/contract.ts` and `src/rpc/contract.ts`; TS18046, TS7006 and TS2345 in the `register.ts` files), because `tsconfig.plugin.json` relaxes `exactOptionalPropertyTypes`. Only `src/store` fails declaration emit (TS4023: an inferred type names the unexported `BetterSqlite3.Transaction`): its transaction-returning leaves (`flow-version-add.ts`, `flow-versions.ts`, `task-create.ts`, `tasks.ts`), `createStore` in `index.ts`, which inherits their types, and `test-db.ts`, which also names `BetterSqlite3.Database`.

## Decision

- `tsconfig.build.json`'s `exclude` mirrors the parent's plugin-checked paths (`src/rpc`, `src/server`, `src/board/index.ts`, `src/board/contract.ts`, `src/board/register.ts`) plus `src/**/*.test.ts` and `src/store/test-db.ts`. When a path moves into `tsconfig.plugin.json`, it joins both excludes.
- The build emits `src/` except the plugin-checked paths (`src/rpc`, `src/server` and the board entry files), which `build:plugin` bundles. `src/index.ts` stays `export {}`.
- The two store leaves that build a transaction (`flowVersionAdd` in `flow-version-add.ts`, `taskCreate` in `task-create.ts`) get explicit `Database.Transaction<…>` return types. Their callers (`flowVersionFunctions`, `taskFunctions`) and `createStore` then emit with their inferred types and stay unannotated; `createStore` is never annotated with `Store`, which is derived from it.
- `npm run check` runs `biome check .`, `tsc --noEmit`, the plugin `tsc`, `npm run build`, `vitest run`, then `build:plugin`.

## Alternatives

- Keep the build out of check: it rots again unseen, as it did.
- Delete `npm run build`: ADR 0004 keeps it, and `main`/`types` in `package.json` point at `dist/`.

## Consequences

- A change that breaks declaration emit fails the check.
- `dist/` is not cleaned before a build; a deleted source file leaves its old output until `dist/` is removed by hand. `dist/` stays gitignored.
- The plugin-checked paths are type-checked only by the plugin `tsc` and bundled only by `build:plugin`.
