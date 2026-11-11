# REPORT-mt: flow metrics and the bottleneck hint (ADR 0061)

## Done
- Stage visits: table `stage_visits` (migration 23, appended last; migration-count test bumped to 24), written by the projection pass. Decision: the existing history was not used because the "Gaffer: stage X" comments cover only store `Stage` values (no custom stages such as ops `check`) and carry the store's catch-up time.
- RPC `flowStats({trackerId | "all", days 1..90 = 14})`: per lane wip, avg, p85 (nearest rank), visits; per project the same plus throughput; top-level throughput; `bottleneck {lane, reason, cards, waitMs} | null`.
- UI: muted "avg" with p85/visits tooltip on board and list lane headers; one-line banner above board and list only when bottleneck is set ("Show them" applies the attention filter for Needs you; To start gets the explanation, no link); "Flow, last N days" table on Activity.
- ADR 0061 (+ index row), FORK.md section.

## Files
New: `src/store/{sql-migrations-flow,stage-visits,stage-visits.test}.ts`, `src/engine/visits.ts`, `src/board/{flow-stats,flow-stats.test,flow-reads,flow-time,schema-flow}.ts`, `src/ui/{flow-text,flow-text.test}.ts`, `app/flow/*`, `app/shared/flow-context.tsx`, `test/sim/flowstats.sim.test.ts`, `docs/adr/0061-flow-metrics.md`.
Changed: `src/store/{sql,index}.ts`, `src/store/flow-versions.test.ts`, `src/engine/{projection,types,plugin,types-store}.ts`, `src/board/{contract,reads,input-types,ui}.ts`, `src/queue/text.ts` (`WAITS_FOR_SLOT` constant, same texts), `src/ui/{index,lane-table}.ts` (`laneOfRole`; imports ColumnRole from spec to keep engine free of board), app column/list/activity/page/shared files, `docs/adr/README.md`, `FORK.md`.

## Decisions
- Bottleneck wait = max(lane average over window, mean age of cards now); thresholds: at least 2 cards, at least 30 min (constants `MIN_CARDS`, `MIN_WAIT_MS`). Tie order: Needs you, To start, Waiting, Working.
- To start counts only tasks whose queue reason is "waits for a free slot" (not blockers, manual queue, held).
- Done/Canceled visits stay open (wip there = closed tasks, no average). Throughput = tasks entering done in the window per day; shown as a line under the table, not a column.
- Duration format "20 min", "9 h", "3 d" everywhere (header "avg 2 h", slight difference from "avg 2h").
- Clock: new optional `Engine.now` (plugin: queue clock or Date.now); the sim sets it to the world clock after creating the world (no e2e-world.ts edit).
- Tasks existing before the upgrade get a visit from first sight; no backfill of earlier history.

## Tests
- Unit: `flow-stats.test.ts` (lane numbers, window, percentile, throughput, bottleneck cases), `flow-text.test.ts`, `stage-visits.test.ts`.
- Sim `test/sim/flowstats.sim.test.ts` (7 tests): visits with lanes/times, restart no duplicates, Needs you bottleneck, lane average over finished visits, To start by WIP limit, manual queue gives null, short waits give null.
- Mutation checks (each made tests fail, then restored): remove `recordVisit` call (4 failures), drop the slot-waiter filter (2), MIN_CARDS 2 to 1 (1), tie `>` to `>=` (1), wait as mean age only (1), drop repeat-stage guard (4).
- Checks run: both tsc projects, biome check (clean), vitest `src test/sim`: all pass. The first full run under machine load (load average about 60, other agents) timed out 14 tests in 11 files; rerunning those files with fewer workers, all pass (108 + 128 tests). Nothing failed because of this change.

## Not verified
- UI not rendered or clicked; app code only type-checked and linted. No test for the React components.
- `bb plugin build` not run; bundle-safe test is part of `src` run.
- test/integration (Postgres) not run. Live data and the live plugin untouched.

## Merge-conflict files
`src/engine/{projection,types,plugin,types-store}.ts`, `src/store/{sql,index}.ts` (migration order: other branches also append), `src/board/{contract,reads,input-types,ui}.ts`, `src/ui/{index,lane-table}.ts`, `app/board/{column,column-header}.tsx`, `app/list/section.tsx`, `app/activity/index.tsx`, `app/page/{board-page,main-content,main-props,page-body}`, `app/shared/{index,use-feeds}.ts`, `docs/adr/README.md`, `FORK.md`, `src/store/flow-versions.test.ts` (count). Migration id 23 will collide with any sibling migration.
