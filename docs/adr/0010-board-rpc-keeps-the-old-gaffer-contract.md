# ADR 0010: Board RPC keeps the old gaffer contract

## Status

Accepted; columns and move rules superseded by [0022](0022-board-layout-from-the-active-spec.md)/[0023](0023-moves-from-the-pinned-spec.md); methods extended by [0022](0022-board-layout-from-the-active-spec.md)/[0025](0025-checked-spec-action-calls.md)/[0026](0026-setup-view-and-setup-rpcs.md)/[0027](0027-flow-drafts-from-an-agent-thread.md)/[0028](0028-settings-over-board-rpc.md)

## Context

The board UI is the old gaffer UI, which talks to its server through a fixed RPC contract (method names, input and output shapes). Rewriting the UI to a new contract would cost more than serving the old one from the plugin's own store and engine.

## Decision

- `src/board` serves the old contract, trimmed to the methods the UI calls: `projects`, `board`, `task`, `activity`, `attention`, `steps`, `create`, `edit`, `update`, `comment`, `move`, `stop`, `cancel`, `approve`, `requestChanges`, `rebuild`, `investigate`, `resolveConflicts`, `adopt`, `markMerged`, `revert`, `release`, `setStatus`, `delete`. Field names are kept.
- Columns are the engine stages (`needs_human` is `needsHuman`). The core's stage wins over the stored one, which follows on the next projection pass.
- A move runs the effect the stage rules pick (`requestStage`; the table is `candidateOf` in `src/flow/moves.ts`). Dragging: building→verifying is Built, building→review and building→merging are refused, review→merging is Approve, needs_human→todo is Retry.
- Every action checks the engine is up and the stage allows the effect before it writes anything, calls it through `callEffect` and writes a system comment `<Label> by You`. A refusal is thrown as an error with the rules' text.
- Delete: a task in claiming, building, verifying, review or needs_human needs `force` and is canceled first; a merging task cannot be deleted until the merge ends.
- A user comment steers the task's newest live agent thread.
- Stubbed with benign values or a refusal: `pool` (running tasks against themselves), `usage` (all unknown), `configGet`, `configSet`, `configReset`, `relate`, `unrelate`; `trackerList` is real. The old pool, config, relations, tokens and update methods have no counterpart in this engine.
- Versions are faked: `version` is the task's `updatedAt` in milliseconds and is never checked, so writes never conflict.
- Realtime: `gaffer-changed` after every write, and once per second when the tasks, comments or threads tables changed (writes from the CLI or other views). `gaffer-task-status` toasts stay with the engine projection.
- Details the engine does not keep (history, events, attachments, deps, tokens) are empty or derived: history shows the build run and the needs-human reason, stamped with the task's update time.

## Consequences

- The UI needs no change to its data layer.
- Two writers editing a task at once overwrite each other; there is no optimistic locking.
- `src/board/contract.ts` and `register.ts` use the plugin SDK and are type-checked by `tsconfig.plugin.json`, like `src/rpc`.
