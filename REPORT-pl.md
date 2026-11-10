# REPORT-pl: clean board columns, one "Needs you" lane

Branch `feat/pl`. ADR `docs/adr/0060-board-lanes.md`, FORK.md section added.

## Done

- `role` per layout column, computed server-side from the pinned spec (`src/spec/column-role.ts`, `column-roles.ts`; `layoutOf`; `mergeLayouts` makes a stage attention if any project's flow says so). Layout RPC stays backwards compatible: raw columns still returned, one new field.
- Pure lane logic in `src/ui`: `lane-table.ts` (ids, canonical titles, icons), `lanes.ts` (`groupByLane`, `boardLanes`, `listLanes`, `stageChip`), `lane-drop.ts`, `lane-refusal.ts`, `lane-order.ts` (list order), `lane-count.ts` (`needsYouCount`, `needsYouTotal`), `lane-collapsed.ts` (key migration).
- Board (`app/board/*`): lanes as columns, yellow frame + count on Needs you, stage chip on cards of multi-stage lanes (`card.tsx`, not `card-body.tsx`), drop resolves to the one accepting stage, Working never a drop target, collapse keyed by lane id. List (`app/list/*`): same lanes, attention > priority > updated. Per-project boards use the same lanes. Header counter = `needsYouTotal`.
- Removed: `needsYouLane`, `NEEDS_YOU_STAGES`, ui `PR_OPEN`, `app/board/needs-you-lane.tsx`, their tests.

## Files

New: `src/spec/{column-role,column-roles,column-roles.test}.ts`, `src/ui/{lane-table,lanes,lane-drop,lane-refusal,lane-order,lane-count,lane-collapsed,types-lanes}.ts`, `src/ui/{lanes,lane-drop,lane-order}.test.ts`, `test/sim/lanes.sim.test.ts`, `test/fixtures/proposed-flows.ts`, `docs/adr/0060-board-lanes.md`.
Changed: `src/board/{schema-layout,layout,layout-merge,ui}.ts`, `src/spec/index.ts`, `src/ui/{index,needs-you,layout-group}.ts`, `app/board/*`, `app/list/{index,section,use-list-state}`, `app/page/page-header.tsx`, tests/fixtures that build layout columns (`role` is required).

## Tests and mutation checks

Checks: both tsc configs clean, biome clean, `vitest run src test/sim` vitest 357 files, 2570 tests passed.
Tests: roles per flow (kanban, ops.v4, claude-sol.v8, rename-proof), lanes for all 11 proposed flows + kanban (each column in exactly one lane), Russian titles canonicalized + chip, attention from any project (both merge orders), hide-empty rules, drop resolution (one taker, none, several, Working, own lane), refusal texts, list ordering, counter equality (lane + off-lane effect errors, no double count), collapsed-key migration, and `test/sim/lanes.sim.test.ts` (merged layout from the real flows).
Mutations (each made a test fail, then reverted): merge attention-any removed; Working drop exclusion removed (first run survived, test tightened, then killed); own-lane exclusion; list attention-first; list priority; effect-error count; waiting role; goal role; legacy collapsed migration; hide-empty; ambiguous-drop rule.

## Decisions

- backlog/todo/done/canceled roles come from the core's fixed stage ids (the engine moves by them); everything else from the spec. Goal stage = `next` of an `approvePlan` effect. Unknown stage = machine (attention when a row there says so).
- A card's own lane takes no drop (use the panel's status menu for moves inside a lane).
- Lane header count on the board = cards in the lane; the header chip counts also off-lane effect-error cards. `needsYou(row)` (filter chip, sidebar) unchanged and a subset of lane membership in the rare case a stage is attention only in another project's flow.
- Old collapse keys: backlog, todo, needsHuman, done, canceled are migrated; others ignored.

## Not verified

- UI not rendered in a browser: only type-check. Drag behaviour, yellow frame styling and the chip layout are unseen.
- Sidebar counters (`project-counts`) were not changed and do not read lanes.
- `test/integration` not run (fixtures it shares were updated).
- Live flows were not read; the lane list below comes from `flows-proposed/` plus builtin kanban.

## Merge-conflict files

`app/board/*`, `app/list/*`, `app/page/page-header.tsx`, `src/ui/{index,needs-you,layout-group}.ts`, `src/board/{layout,layout-merge,schema-layout,ui}.ts`, `src/spec/index.ts`, `test/fixtures/{layouts,kanban-frozen/columns}.ts`; `app/board/card.tsx` (sibling queue-line work touches `card-body.tsx`).

## Final lanes for the live installation (all projects, all flows)

1. Backlog: backlog
2. To start: todo
3. Working: claiming, building, verifying, ai_review, merging, preparing, working, evaluating, planning, approval, pr_opening
4. Waiting (hidden while empty): waiting
5. Needs you (yellow): review, pr_open, check, plan_review, needs_human
6. Goals (hidden while empty): epic
7. Done: done
8. Canceled: canceled

Six lanes on an empty board; eight at most.
