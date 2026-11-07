# ADR 0023: Moves from the pinned spec

## Status

Proposed

## Context

A board move is translated into an effect by the closed table `candidateOf` in `src/flow/moves.ts` (ADR 0010), and under a pinned spec it runs only where `kanbanRouted` holds (ADR 0017). A spec with custom stages has no move into or out of them, so the board cannot use its own columns ([ADR 0022](0022-board-layout-from-the-active-spec.md)).

## Decision

- `moveEffect(spec, version, from, target)` (`src/engine/move-effect.ts`) picks the effect in five steps:
  1. `target` is not a stage of the spec: `unknownStageReason` (`src/engine/move-target.ts`) answers `Gaffer: <target> is not a stage in flow version <v>`.
  2. Both are kanban stage ids: the kanban candidate `E` (`kanbanMove`, today's table), if the pinned `from` stage lists it and `kanbanRouted` holds.
  3. The first `builtIn = false` action of `from` ([ADR 0024](0024-spec-actions-on-the-board.md)) with `actionTarget(spec, effect) === target`.
  4. `E` listed but not routed: `Gaffer: <from> → <to> is not a board move in flow version <v>; use the task's actions`.
  5. `Gaffer: <from> → <to> is not allowed`, with `; use <labels joined ' or '>` only when `from` lists actions.
- `kanbanMove(from, target)` (`src/flow/moves.ts`) is the pure candidate table, with no stage check. The engine applies the pinned stage's listing in step 2, so the dependency direction stays engine → spec → blocks → effects → flow and flow never imports spec. Under `KANBAN_SPEC` the pinned listing is today's `STAGES` check.
- `actionTarget(spec, effect)` (`src/spec/action-target.ts`) is `params.stage` of an effect whose block is `goto`, `stopThen` or `notify`, else undefined. Board drag targets use the same rule.
- `requestStage(engine, taskId, target: string, expectedCounter?)` resolves the pin right after reading the task and returns `{ ok: true, effect, label }`; the board writes `<label> by You`.
- The board `move` input's `to` is `column | stageId` (a plain `string` once inferred). `moveStageOf(to)` (`src/board/columns.ts`) maps a `Column` value through `stageNameOf`, found with `Object.values(Column)` and no cast, and passes any other value on as a stage id; `moveTo(ports, task, stageId)` takes the result.
- The CLI `move` takes any stage id the task's pin defines and calls `requestStage` ([ADR 0037](0037-cli-operates-custom-flows.md)); it prints the effect name.

## Alternatives

- A per-spec move table: one more format to write and validate for every flow.
- Every action of `from` as a move candidate: blocks without a target stage (build, merge) have no destination to compare.

## Consequences

- Under `KANBAN_SPEC`, `moveEffect` equals today's table for all 100 pairs (`test/fixtures/kanban-frozen/`).
- Only `goto`, `stopThen` and `notify` blocks move into a custom stage.
- `src/flow/labels.ts` and the `STAGES` export of `src/flow` are removed; `effectForMove` and `notAllowedMessage` give way to `kanbanMove`.
- CLI moves by custom stage use these rules ([ADR 0037](0037-cli-operates-custom-flows.md)).
