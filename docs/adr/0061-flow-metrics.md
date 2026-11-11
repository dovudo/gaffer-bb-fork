# ADR 0061: Flow metrics and the bottleneck hint

## Status

Proposed. Branch `feat/mt`. Builds on ADR 0048 (stage roles), 0059 (queue), 0060 (lanes).

## Context

In Theory of Constraints the throughput of the system is set by one constraint. Here it is usually the owner (the Needs you lane), sometimes the WIP limit, an agent stage or the evaluator. The owner needs to see where work piles up and how long things take, without a dashboard.

## Decision

- **Stage visits.** The existing history cannot give entry times: the "Gaffer: stage X" comment is written only for the stage values of the store (`Stage`), not for custom stages such as ops `check`, and it is written when the store catches up, not when the core moved. So a table `stage_visits (task_id, stage, lane, entered_at, left_at)` (migration 23, last; epoch milliseconds, `left_at` NULL while the task is there) is written by the projection pass (`src/engine/visits.ts`) from the core's `stageName`. A repeat of the open stage changes nothing, so a restart does not duplicate; a different stage closes the open visit and opens the next. A task first seen after the upgrade gets a visit from that moment (its earlier time is unknown). A stage change that begins and ends between two passes is not seen.
- **Lane** is computed on the server from the stage's role under the task's own pin: `columnRoleOf` (ADR 0060) then `laneOfRole` (`src/ui/lane-table.ts`, the single role to lane mapping).
- **`flowStats({trackerId | "all", days 1..90, default 14})`** returns per lane: cards now (`wip`, open visits), average and p85 (nearest rank) of the time in the lane over visits that ended in the window, and the count of those visits; per project the same lanes with `throughput`; the top-level `throughput` (tasks that entered done in the window per day); and `bottleneck`. Lanes with no card and no visit are left out. Pure computation: `src/board/flow-stats.ts`.
- **Bottleneck.** Among Needs you, To start, Waiting and Working, the lane with the largest cards x wait. Wait is the longer of the lane's average over the window and the average age of its cards now. A lane qualifies with at least 2 cards and a wait of at least 30 minutes; otherwise `bottleneck` is null. Ties go to Needs you, then To start, Waiting, Working. For To start only the tasks the queue says wait for a free slot count (`WAITS_FOR_SLOT` reasons of ADR 0059): tasks held by a blocker, a stop or a manual queue (`maxRunning` 0) are not the limit's doing. `reason` is plain text ("Needs you: 3 cards waiting on average 9 h").
- **UI.** Each lane header (board and list) shows a muted "avg 2 h" with a tooltip "p85 5 h · 12 visits in 14 days"; a one-line banner above the board and the list only when `bottleneck` is set, with "Show them" (the attention filter) for Needs you and an explanation for To start; the Activity view starts with a "Flow, last 14 days" table. No chart. Text helpers live in `src/ui/flow-text.ts`.

## Alternatives

- Deriving entry times from the system comments: misses custom stages, and times are the store's catch-up time.
- Counting every To start card for the limit: a manual queue would look like a constraint.

## Consequences

- One small insert per stage change; history before the upgrade is not reconstructed, so numbers fill in over the first days.
- Done and Canceled visits stay open, so their wip is the number of closed tasks and they have no average.
- The 30 minute and 2 card thresholds are constants in `flow-stats.ts`.
- Merge conflicts: `src/engine/{projection,types,plugin,types-store}.ts`, `src/store/{sql,index}.ts`, `src/board/{contract,reads,input-types,ui}.ts`, `src/queue/text.ts`, `src/ui/{index,lane-table}.ts`, `app/board/{column,column-header}.tsx`, `app/list/section.tsx`, `app/activity/index.tsx`, `app/page/{board-page,main-content,main-props,page-body}.ts*`, `app/shared/{index,use-feeds}.ts`, `docs/adr/README.md`, `FORK.md`.
