# ADR 0022: Board layout from the active spec

## Status

Proposed

## Context

The board's columns, titles, icons, drag and drop rules are hard-coded in `src/ui/columns.ts` and `src/ui/stop.ts` over the closed `Column` enum (ADR 0010). A project may now run a stored flow version (ADR 0016) with its own stages and columns, so the board must render from the spec. The built-in kanban template must render exactly as today.

## Decision

- Active spec: the project's latest stored flow version, or `KANBAN_SPEC` when it has none, read as `src/board/create.ts` reads it.
- Spec columns gain optional `drag` (`DragRule`: `free`, `stop`, `locked`) and `drop` (boolean). `KANBAN_SPEC` sets `stop` on claiming, building, verifying and review, `locked` on merging, and `drop` on backlog, todo and canceled. `columnRules(column)` resolves each field from the explicit value, then the `KANBAN_SPEC` column with the same stage id, then `free`/`false`.
- RPC `layout({ trackerId })` returns `BoardLayout { columns, fallback }`, each column `{ stage, title, icon, drag, drop }`. `fallback` holds every `KANBAN_SPEC` column whose stage the spec's columns lack. An unreadable latest version fails with `Gaffer: <reason>`; the error joins the header's error line.
- The page renders over one shown layout (`pageLayout`, `src/ui/layout-group.ts`): nothing while the layout loads (the board and list show `Loading…`); the layout's columns plus one appended column per row stage they lack (its fallback entry, else `{ stage, title: stage id, icon: "", drag: free, drop: false }`); after a failed fetch, the last good layout with every column `locked` and not droppable, or the row stages alone, all `locked`, when none loaded. Grouping, drag and refusals read only this shown layout, so a rule never names a column that is not rendered.
- `boardMark` includes `flow_versions`, so applying a version refreshes the board.
- Rows and details carry the stage fields of each task's pin, resolved once per call (`taskPinned`, `src/engine/task-pin.ts`): rows `{ stage, actions, hiddenEffects, missingStages }` (`missingStages`: the kanban stage ids the pin lacks), details also `stageTitle`, `stageIcon`, `stageDrag`. `stage` is the raw stage id (`core?.stageName ?? task.stage`), so a custom stage such as `security` keeps its id; `column` stays. Actions and `hiddenEffects` are defined in [ADR 0024](0024-spec-actions-on-the-board.md).
- Drag rules are pure functions in `src/ui` over a layout and stage ids; board moves send stage ids. A drop target is a `drop: true` column when both stages are kanban stage ids, the target is not in the row's `missingStages`, and `kanbanMove` has an effect between them that the row's `hiddenEffects` do not hold (`kanbanMove`; the server's move step 2 needs both ids and that effect unchanged), or the stage a row action targets (`actionTarget`, [ADR 0023](0023-moves-from-the-pinned-spec.md)), so the board never offers a drop the server refuses for want of a rule. The refusal names those targets' titles in layout order, joined `, ` with ` or ` before the last, or says no column accepts the task when there is none, after `<title> is driven by gaffer;` for a machine target and `<title> does not accept this task;` for a free one; the Done and Needs human texts are keyed on the stage ids `done` and `needs_human`; a refused drop out of a `stop` column has no text, out of a `locked` column `MERGING_REFUSAL` for `merging`, else `<title> is driven by gaffer; it cannot be moved.`
- Kanban visuals keyed by `Column` (stop menu, hints, status sections) use `kanbanColumnOf(stage)`, undefined for a custom stage, which has none of them. The card's status text is `row.stage` with every `_` as a space. Persisted collapsed columns are keyed by `kanbanColumnOf(stage) ?? stage`, so stored choices survive.
- Icons: `iconColumn(icon)` maps each kanban icon name to the glyph of its column; an unknown name draws a muted ring.
- Browser-safe exceptions to the module rule, reached through `src/board/ui.ts`: `src/spec/drag.ts`, `src/flow/types.ts`, `src/flow/moves.ts`, `src/flow/rules.ts`, `src/board/column.ts`, `src/board/stop-effects.ts`, `src/board/button-effects.ts`, `src/board/types-buttons.ts`. Each imports only `import type` lines, `./types.js` (the two flow files), `../flow/types.js`, `./button-effects.js` or, for `column.ts`, `../store/types.js`.

## Alternatives

- Columns served inside `board`: every row poll would carry the layout, and the contract's row array would change shape.
- Columns from each task's pin: one board would show several column sets.
- Dropping unknown stages: a task pinned to an older version would vanish from the board.
- Rendering only the row stages after a failed refresh: a kanban board would lose its titles and icons on a transient error.

## Consequences

- Kanban renders as today; `test/fixtures/kanban-frozen/` pins its columns, order, drag and drop sets and refusal texts.
- The board shows the latest version's columns, while moves are checked against each task's pin. A non-kanban stage that only an older pin has gets `free`/`false`. The detail's title, icon and lock come from the task's pinned spec, so for an older pin they can differ from the board column the card sits in.
- After a failed layout refresh nothing can be dragged until a fetch succeeds.
- A `drop: false` custom stage receives drags only through a row action targeting it.
- The stop menu, status sections and hints exist only for kanban stage ids; the set-status picker stays on `Stage`; only kanban icon names have glyphs.
