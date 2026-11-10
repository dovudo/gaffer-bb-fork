# REPORT-pm: project management (branch feat/pm, ADR 0058)

## What was done

- **A. Health.** `src/project-health/`: `projectHealth({sourceHosts, machineOf, now})` returns `{state: ok | bb_missing | no_source_on_machine | unknown, detail}`. Lookup through the existing `sourceHosts` port (`bb.sdk.projects.get`), 3 s timeout, cached 60 s per bb project id (the outage answer too, so a down bb is not asked on every reload; a failed load is not kept by the generic `ttlCache`). Only a clear 404 (`isGone`: `404` or `project ... not found`) is `bb_missing`; a timeout, a 5xx or a refused connection is `unknown`. The machine is read fresh, so a settings change shows at once. A project with no bb link is `bb_missing` ("not linked"). Exposed on the `projects` RPC as optional `health` (absent when the lookup is not wired and for archived projects); also in `project list`.
- **B. Archive.** `projects.archived_at` (migration id 22, last in `src/store/sql.ts`; the count test is 22 -> 23). Store: `setArchivedAt`, `renameProject`, `listActiveProjects`, `assertNotArchived`, task filter `activeProjects`; `listProjects` stays complete. Hidden by default from the `projects` RPC (`includeArchived`), the all board and layout, the activity, the pickers and the chips. `create`, `planCreate` (in `createGoal`, so the CLI `plan` and the interview's goal path too), `intakeStart` and the CLI `create` refuse with "project X is archived; restore it first (bb gaffer-bb project unarchive X)". The engine keeps running tasks already at work; the dependency scheduler skips autostart of an archived project's tasks and keeps their mark (unarchive resumes). CLI: `project archive|unarchive|rename|delete`, `project list [--all]` (state, health, open tasks). Archive refuses while a task is at work (`busyKeys`, exported from `src/project-link`) unless `--force`; delete only for an archived project with no tasks (names the count) and never touches bb.
- **C. RPCs.** `bbProjects` (id, name, default source path, host id and name; cached 30 s; a failure is not cached), `projectCreate({name, prefix?, bbProjectId})` (prefix validation shared with the CLI through `prefixFor`; the RPC also checks the id looks like `proj_...` and that bb can read it), `projectArchive({tracker, archived, force?})`, `projectRename`, `projectDelete` (added: the Archived list needs it). `projectLink` unchanged. All three tracker-keyed ones are wrapped in `realProject` and listed in `all-tracker.test.ts`.
- **D. UI.** Projects button next to the chips opens a panel (`app/projects/`): one row per project (colour dot, name, prefix, bb project and machine, health badge with the detail as tooltip, "N open · M need you", Rename, Relink with a select of `bbProjects` that shows the refusal text, Settings, Archive), an Archived disclosure (Restore; Delete only when allowed, with a reason otherwise), a New project form. A dead project shows a red "bb project missing" badge with "Relink it to a bb project that exists." Chips: up to 6 projects the same row; with more, the 5 busiest (selected ones always) and a "+N" searchable multi-select menu (combobox: focus stays in the search box, arrows/Home/End move, Enter toggles, Escape closes; colour, prefix, name, counts, health dot). Pickers (interview start form, triage panel, header project menu): archived excluded, `bb_missing` marked "(bb project missing)" and disabled, default = last used healthy project, else the first healthy configured one, else the first healthy one. The settings header shows the health badge, the fix line and Relink. Pure logic in `src/ui/project-{health,pick,chips,counts,manager,color}.ts`.

## Decisions (no questions were asked)

1. **Colours.** "Do not change which colour a project gets" and "never change when another is archived" are met together by sending `colorIndex` = the project's index in the full prefix-ordered list (archived included). That is exactly today's index, so no colour changes; creation order would have recoloured existing projects. A new project that sorts before others still shifts them (as before). Old servers without `colorIndex` fall back to the list position.
2. "At work" for archive = `busyKeys` (effect running, running stage, builder held), not tasks waiting for a person. Tasks that wait on a person do not block archiving.
3. Health states other than `bb_missing` never disable a picker entry; `no_source_on_machine` and `unknown` only show in badges.
4. Default project keeps "first configured" as a tie-break among healthy ones (existing behaviour), after the last used healthy one.
5. The sidebar `attention` counters still count archived projects' tasks that wait on a person (not hidden: nothing is lost from "needs you").
6. A plan or interview already in flight when its project is archived is refused at approval (the task creation goes through the guarded board `create`); no extra guard was added there.
7. `isGone` replaced the intake's own, broader `/404|not found/` check (now `404` or `project ... not found`), shared by health and the interview refusal.
8. `Archive` in the UI has no "force"; a refusal for a running task is shown and names `--force` of the CLI. The RPC accepts `force`.

## Files

New: `src/project-health/*`, `src/project-manage/*`, `src/store/{projects-archive,sql-migrations-projects}.ts`, `src/board/{project-handlers,contract-projects,bb-projects}.ts`, `src/cli/{project-list,project-manage,project-refusal,project-state}.ts`, `src/server/{bb-projects,project-health}.ts`, `src/ui/project-{health,pick,chips,counts,manager}.ts` (+ `project-test-fixtures.ts`), `app/projects/*`, `app/filter-bar/{project-menu,projects-bar}.tsx`, `app/settings/health-line.tsx`, `docs/adr/0058-project-management.md`, `test/sim/projects.sim.test.ts`.
Changed: see the "Touches" line of FORK.md (store, board, engine `schedule`/`goal`, intake, cli, server index, ui, app, `test/sim/e2e-world.ts`, README/SKILL rows, ADR index).

## Tests

`tsc -p tsconfig.json` and `-p tsconfig.plugin.json` clean (this is the only check of the UI: **nothing was rendered in a browser**), `biome check` clean, `vitest run src test/sim`: 352 files, 2536 tests, all green (2402 before, +134). One earlier full run had a single failing test that did not repeat in three more full runs; I did not identify it (probably load timing in a real-git simulation). `test/integration` not run (embedded Postgres). A script walking imports from `app.tsx` finds no Node built-in; `bundle-safe.test.ts` is green.
New tests: store (archive, active list, task filter, rename, guard), health (state table, 404 vs outage, timeout, cache, machine fresh), cache, `isGone`, project-manage (archive/force/engine starting, unarchive, delete, rename, create), board RPCs (`projects` with health/archived/colour index/counts, all board and activity, refusals, management RPCs, `bbProjects` cache), CLI (archive, unarchive, rename, delete, list), intake refusal, `src/ui/project-*` (badge, picker, chips, search, keys, counts, manager lists, colour index, import rows). Existing tests updated for the new column and fields: `flow-versions.test.ts` (raw rows for the old-schema upgrade, count 23), `reads.test.ts`, `tasks.test.ts` (list columns), `prompt/*.test.ts` (fixture field), `projects.test.ts` (`newTaskProject` moved).

## Simulation (`test/sim/projects.sim.test.ts`, 17 scenarios, no Postgres)

| # | Scenario | Result |
|---|---|---|
| 1 | health ok with no machine | ok |
| 2 | machine set to one without a source | `no_source_on_machine` at once, detail names the machine and the link command |
| 3 | bb project deleted | old answer for 59.999 s, then `bb_missing` with the command |
| 4 | bb outage | `unknown` (never missing), kept 60 s, `ok` after |
| 5 | `project list` health, relink | `bb_missing` then `ok` after `project link` |
| 6 | archive hides from `projects`, all board, activity; own board and tasks kept; unarchive restores | pass |
| 7 | create, planCreate, CLI create on an archived project | refused with the message; accepted after restore |
| 8 | intakeStart on an archived project | refused, no session |
| 9 | archive with a running task | refused naming the key (CLI and RPC); `--force` archives and the task still reaches `pr_open` |
| 10 | archive with a task waiting on a person | allowed |
| 11 | scheduler and an archived project | dependent not started, mark kept, started after unarchive |
| 12 | scheduler, project not archived | dependent starts |
| 13 | delete | refused when not archived, refused with tasks (count), works when empty |
| 14 | rename (CLI and RPC) | name changes, prefix and keys stay |
| 15 | `projectCreate` for a readable bb project | prefix derived |
| 16 | `projectCreate` with a bad prefix, a taken one, an unreadable bb project | refused, nothing created |
| 17 | `bbProjects` | host name, 30 s cache |

## Mutation checks (each applied to the code, the named tests run, the mutation reverted)

All 49 mutations were killed (one, U2, first survived and got a new test). Health: any error as "gone" (H1), no timeout (H2), no cache (H3), machine mismatch ignored (H4), unlinked reads ok (H5), outage reads missing (H6), a failed lookup kept (H7). Store: active filter dropped (S1), `listActiveProjects` lists all (S2), archived accepts new work (S3). Manage: busy check skipped (A1), busy not refusing (A2), unarchive no-op (A3), delete not archived (D1), delete with tasks (D2), empty rename (R1), prefix not validated (C1), taken prefix (C2). Board: archived listed by default (B1), `includeArchived` ignored (B2), all board (B3) and activity (B4) read archived, colour index by shown position (B5), `bbProjects` cache (B6), guard removed in `create` (B7), `createGoal` (B8), intake (B9), CLI create (B10), no bb read on create (B11), no bb id check (B12), `projectArchive` accepts "all" (B13). Scheduler starts archived dependents (E1, sim only). CLI: `--all` ignored (L1), health left out (L2), closed tasks counted open (L3). UI logic: split for few projects (U1), selected not always shown (U2), no ranking (U3), display order by rank (U4), case-sensitive search (U5), unbounded arrows (U6), dead project enabled (U7), dead default (U8), archived pickable (U9), closed counted (U10), unknown shown red (U11), delete offered with tasks (U12), colour index ignored (U13), dead project preselected in triage (U14). Not mutation-checked: the React components (no test harness renders them).

## Not verified

- No browser rendering: layout, popover position, focus behaviour, keyboard flow of the "+N" menu and the panel were only type-checked. The `+N` menu's keyboard handling is covered only through its pure helper `stepOption`.
- Nothing was run against live bb: `bb.sdk.projects.list` and its shape (`sources[].hostId/path/isDefault`) are taken from the SDK types; real timing of the 3 s health lookup was not seen.
- Relink on the settings screen refreshes the badge, but the read-only "Linked bb project" line there only refreshes on the next load.
- The Projects panel counts come from the all-projects board RPC (one extra call when opened).
- No migration was run on a copy of a real database; the upgrade path is covered by the in-memory upgrade test (23 migrations).
- Integration tests with embedded Postgres were not run.

## Likely merge conflicts

`src/store/sql.ts` and `src/store/flow-versions.test.ts` (migration list and count; ids are positional, another branch's migration 22 must be renumbered), `src/board/{handlers,contract,reads,types,schema-row}.ts`, `src/server/index.ts`, `src/cli/{projects,types,parse}.ts`, `src/ui/{index,projects,projects.test}.ts` (`newTaskProject` moved to `project-pick.ts`), `src/intake/service.ts`, `src/engine/{schedule,goal}.ts`, `app/filter-bar/index.tsx` and `project-toggles.tsx`, `app/page/{board-page,index,types,import-panel,project-option}.tsx`, `app/intake/start-form.tsx`, `app/settings/{index,settings-header}.tsx`, `app/shared/{index.ts,projects/*}`, `test/sim/e2e-world.ts` (adds `health`, `bbProjects`, `now`, `sourcesDown`), `README.md`, `FORK.md`, `docs/adr/README.md`.
