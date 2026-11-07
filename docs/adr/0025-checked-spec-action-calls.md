# ADR 0025: Checked spec action calls

## Status

Proposed

## Context

Spec-only actions ([ADR 0024](0024-spec-actions-on-the-board.md)) have no hard-coded RPC (ADR 0010). They must be callable from the board without breaking the fenced, gated call (ADRs 0018, 0021), and a change-request action needs its comment written before it runs.

## Decision

- `checkedCall(engine, taskId, effect, prepare)` (`src/engine/checked-call.ts`) runs under the project key: `ensureCoreTask`, then gate steps 0–3 (`snapshotOf`, `src/engine/call-snapshot.ts`), then `actionKind` over that snapshot. `missing` is refused with gate step 4's text (`notAllowedReason`, shared with `gateOf`) before `prepare` runs. `prepare(kind, label)` may refuse; else the call is submitted fenced on the snapshot's counter (`submitFenced`, `src/engine/call-submit.ts`, also used by `callUnlocked`). The pin is read once, after reconciliation.
- RPC `runAction({ key, version, effect, comment? })` runs a `builtIn = false` action through `checkedCall`. Refusals: `builtIn` → `Gaffer: <label> is a built-in action; use the board's buttons or moves`; `needsComment` without a comment → `Gaffer: <label> needs a change request`; a comment on any other kind → `Gaffer: <label> takes no comment`. A change request is written through `addUserComment` before the submit; success writes `<label> by You`. The detail's Flow actions call it.
- RPC `retry({ key, version })` runs the `retry` effect; the Retry and Cancel buttons call `retry` and `cancel` instead of `move`.
- Each `ButtonId` value is its control's RPC method name; a test checks that every `ButtonId` is a board handler that sends `BUTTON_EFFECTS[id]`.
- The CLI `action` checks its name with `knownName` and runs through `checkedCall` with `actionPrepare` ([ADR 0037](0037-cli-operates-custom-flows.md)).

## Alternatives

- Running every button through `runAction`: changes every app call and the old contract (ADR 0010).
- A second gate read inside `runAction`: two pin reads could disagree across a migration.

## Consequences

- A change-request comment stays if the fenced submit is then refused, as `requestChanges` does today.
- CLI action runs spec-only actions and change requests through `checkedCall`, and move takes custom stages ([ADR 0037](0037-cli-operates-custom-flows.md)).
