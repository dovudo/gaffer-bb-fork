# ADR 0012: Browser-safe board entry

## Status

Accepted; exports extended by [0022](0022-board-layout-from-the-active-spec.md), [0027](0027-flow-drafts-from-an-agent-thread.md)

## Context

The board UI (`app/`) is bundled for the browser. `src/board/index.ts` exports the RPC handlers, which pull in the engine, git and the store. The UI still needs the contract types and the `Column` enum: an RPC input such as `move.to` takes the enum, and a string literal does not fit an enum type.

## Decision

- `src/board/ui.ts` is a second entry of the board module. It exports `Column` (own file `column.ts`, no imports), `Stage` and `Priority` (read from `store/types.ts`, because `store/index.ts` pulls in `node:crypto`) and types only.
- `app/` and `src/ui/` import board types and enums only from `src/board/ui.ts`, never from `src/board/index.ts`, except `import type { rpcContract }`.
- Pure UI helpers live in `src/ui` (with unit tests); components live in `app/`.

## Consequences

- The module-through-`index.ts` rule has one documented exception.
- A runtime import of anything else from `src/board` into `app/` breaks the bundle; `bb plugin build` in `npm run check` catches it.
