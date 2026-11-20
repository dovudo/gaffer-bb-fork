# ADR 0060: Board lanes

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/pl`). Builds on ADR 0022 (layout), 0038 (all projects), 0048 (stage roles), 0053 (waiting).

## Context

The "all projects" board merged every flow's columns by stage id: about twenty columns, titles from whichever flow came first (some Russian), a yellow "Needs you" lane that held only `review`, `pr_open` and `needs_human` by name, while ops `check` and `plan_review` sat elsewhere.

## Decision

View-layer change; flows, engine and move rules are untouched.

- **`role` per layout column.** The layout RPC adds `role` to each column: `backlog | queue | machine | waiting | attention | goal | terminal-done | terminal-canceled` (`ColumnRole`, `src/spec/column-role.ts`). `columnRoleOf(spec, stage)` (`src/spec/column-roles.ts`) reads the pinned spec: the core's fixed ids backlog, todo, done, canceled; a stage that is the `next` of an `approvePlan` effect is the goal stage; `rolesOf(...).attention` (ADR 0048) is attention; a stage with a `wake` action waits (ADR 0053); everything else, known or not, is machine. For the merged all-projects layout a stage is attention if any project's flow says so (`mergeLayouts`). The raw columns stay in the RPC, so the settings and setup previews are unchanged.
- **Lanes** (`src/ui/lane-table.ts`, `lanes.ts`), in order: Backlog, To start, Working, Waiting, Needs you, Goals, Done, Canceled. One English title per lane whatever the flow's language; the stage's own title stays and shows as a chip on a card in a lane that holds several stages. A lane with no stage in the layout is absent. The board hides Waiting and Goals while empty and draws Needs you as its first column, so it is on screen on a laptop; the list shows only lanes with cards.
- **Drops.** A drop on a lane moves the card to the only stage of the lane for which `humanMoveIn` (per stage, unchanged rules) allows the move. No taker or several: refused, with the existing refusal texts (`laneRefusalIn`, which names lanes instead of columns) or a "holds several stages" text. Working is never a drop target; a card's own lane takes no drop.
- **List.** The same lanes as groups, in the order `LIST_LANE_ORDER` (`src/ui/lane-order.ts`): Needs you; the lanes gaffer drives (Working, Checking, PR / merge, Waiting, Planning); then To start, Backlog, Goals, Done, Canceled. Within a lane: cards that need a person first, then priority, then latest update. A row under Needs you shows the card's question line (`cardQuestion`, at most two lines) and how long it has waited (`waitingSince` on the row: the pending proposal's time, else the open stage visit).
- **Counter.** A card with an effect error or a pending triage proposal sits in the Needs you lane whatever its stage, so `needsYouCount` = the cards in the lane; the header counter reads it, and the bottleneck line (ADR 0061) counts the same tasks (`ownerWaiters`, `src/board/owner-waiters.ts`). `needsYou(row)` stays the per-row rule (filter chip, sidebar counts); it is a subset, because a row's own pin marks only its own flow's attention stages.
- **Collapse state** keys are lane ids; the old keys `backlog`, `todo`, `needsHuman`, `done`, `canceled` are read as their lane's choice, every other old key is ignored, and the first toggle rewrites the map with lane keys only.
- Removed: `needsYouLane`, `NEEDS_YOU_STAGES`, `PR_OPEN` (ui), `app/board/needs-you-lane.tsx`.

## Alternatives

- Naming stages in the UI (as `needsYouLane` did): breaks for every renamed stage and flow. Roles come from the spec.
- Merging lanes on the server: the layout RPC must keep raw columns for the previews.

## Consequences

- Per-project boards use the same lanes. Flow translation to English is a later step; until then Russian stage titles show only in chips.
- A custom stage with no role signal lands under Working.
- Merge conflicts: `app/board/*`, `app/list/*`, `src/ui/{index,needs-you,layout-group}.ts`, `src/board/{layout,layout-merge,schema-layout,ui}.ts`, `src/spec/index.ts`, `test/fixtures/{layouts,kanban-frozen/columns}.ts`.
