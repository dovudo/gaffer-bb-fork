# REPORT-p0: project link and the machine guard (phase 0)

Branch `feat/p0`, ADR 0049 (`docs/adr/0049-project-link.md`), section in `FORK.md`.

## What was done

1. **`bb gaffer-bb project link --project <prefix> --bb-project <proj_id>`** and the RPC `projectLink {tracker, bbProjectId}` (tracker = project id or prefix) share `linkProject` in the new module `src/project-link/` (`link.ts`, `busy.ts`, `types.ts`). Store: `setBbProjectId`.
   - Refusals (CLI error codes, RPC `Gaffer: ...`): `invalid_bb_project`, `bb_project_unreadable`, `project_busy` (names the task keys), `engine_starting` (only for a project that has tasks), `project_not_found`.
   - "At work" = an effect is running, or the stage is in the running list of `src/lifecycle/budget.ts` (now exported as `RUNNING_STAGES`), or the stage holds a builder under the task's own pin (`rolesUnder`). Check and write run under `engine.versions.serialize(project.id)`.
   - The same link again returns success with `changed: false` and announces nothing.
2. **Machine guard.** New optional port `Projects.sourceHosts` (host ids of the sources of the task's linked bb project), `storeProjects(store, sourcePath, sourceHosts?)`, `Host.sourceHosts`, `sourceHostsOf(bb)` in `src/server/source-path.ts` (from `bb.sdk.projects.get().sources[].hostId`). `linkProblem` (`src/effects/link-guard.ts`) is called in `claim`, `workdir`, `spawnAgent` (build, investigate) and the planner: no source on the project's machine means `needs_human` with a reason naming the machine, the bb project and `bb gaffer-bb project link --project <prefix> --bb-project <proj_id>`; a failing lookup is also a reason, not an exception. `settings set --machine` and `project link` print a warning (JSON `warning`) for the same mismatch and still apply.
3. **Settings UI.** `projectSettings` also returns `prefix` and `bbProjectId`; `app/settings/link-info.tsx` shows the linked bb project, the machine and the link command read-only (text from the tested `linkView` in `src/ui/link-view.ts`).

## Files

New: `src/project-link/{index,link,busy,types}.ts` (+ `link.test.ts`), `src/effects/link-guard.ts` (+ test), `src/cli/project-link.ts` (+ test), `src/cli/settings-machine.ts`, `src/board/{contract-link,link-handlers}.ts` (+ `link-handlers.test.ts`), `src/ui/link-view.ts` (+ test), `app/settings/link-info.tsx`, `src/server/source-path.test.ts`, `test/sim/projectlink.sim.test.ts`, `docs/adr/0049-project-link.md`.

Changed: `src/store/projects.ts`, `src/effects/{claim,workdir,spawn,plan,ports,projects,index}.ts`, `src/engine/{ports,types}.ts`, `src/server/{index,engine-host,source-path}.ts`, `src/board/{contract,handlers,types}.ts`, `src/cli/{projects,settings-set,types}.ts`, `src/setup/{handlers-settings,schemas-settings}.ts`, `src/lifecycle/{budget,index}.ts`, `src/ui/index.ts`, `app/settings/index.tsx`, `test/fakes/cli.ts` (optional `machine` argument), `test/sim/e2e-world.ts` (option `sources`), tests of store, `storeProjects`, settings RPC; `docs/adr/README.md`, `FORK.md`.

No migration, no new dependency, no change to values stored in the database or parsed from model replies.

## Tests and results

- `tsc --noEmit` for `tsconfig.json` and `tsconfig.plugin.json`: clean. `biome check .`: clean.
- `npx vitest run src test/sim`: **280 files, 1811 tests, all pass** (baseline on the same tree without my changes: 273 files, 1741 tests; +7 files, +70 tests).
- New test files: `src/project-link/link.test.ts` (24), `src/cli/project-link.test.ts` (10), `src/effects/link-guard.test.ts` (11), `src/board/link-handlers.test.ts` (6), `src/ui/link-view.test.ts` (3), `src/server/source-path.test.ts` (2), `test/sim/projectlink.sim.test.ts` (10). Added cases: store (1), `storeProjects` (2), settings RPC (1).
- `test/integration` was not run (embedded Postgres); nothing there reads the changed shapes (grepped: `storeProjects(store, sourcePath)` still compiles, `projectSettings` is not asserted there).

## Simulation scenarios (`test/sim/projectlink.sim.test.ts`, real git, fake threads)

| Scenario | Result |
|---|---|
| link ok on an idle project; next task spawns in the new bb project | `changed: true`, spawn `projectId: proj_server` |
| link while a task is in `building` | refused `project_busy` naming the key, CLI and RPC; link unchanged |
| link after the task reached `pr_open` | allowed |
| unknown project (CLI and RPC) | `project_not_found` / `project NOPE not found` |
| bad id format (`personal`) and unreadable bb project (`proj_gone`) | `invalid_bb_project`, `bb_project_unreadable`; link unchanged |
| repeat link (CLI then RPC) | `changed: false`, still linked |
| project on `host_server`, linked bb project has a source only on `host_laptop`, task started | task in `needs_human`, reason with `bb gaffer-bb project link --project ABC --bb-project <proj_id>`, no thread spawned, no worktree command, no exception |
| same, then `project link proj_server` and `retry` | task reaches `building`, agent spawned in `proj_server` |
| project without a machine | not checked, task builds |
| link to a bb project without a source on the machine | links, `warning` names machine and command |

## Mutation checks (change removed, test run, restored)

All 24 mutations below made at least one test fail; the files were restored (verified by diff).

| # | Mutation | Failing tests |
|---|---|---|
| M1 | `setBbProjectId` writes nothing | 1 (store) |
| M2 | link ignores running tasks | 8 |
| M3 | link accepts any bb project id | 9 |
| M4 | repeat link not short-circuited | 4 |
| M5 | no guard in `claim` | 2 (unit, sim) |
| M6 | no guard in `workdir` | 1 |
| M7 | no guard in `spawnAgent` | 1 |
| M8 | no guard in the planner | 1 |
| M9 | guard treats every machine as having a source | 8 |
| M10 | guard lets a failing lookup throw | 1 |
| M11 | `projectSettings` omits `bbProjectId` | 1 |
| M12 | `settings set --machine` never warns | 1 |
| M13 | RPC does not announce a change | 2 |
| M14 | unreadable bb project not refused | 3 |
| M15 | running-stage list not consulted | 2 (after adding stage cases with no effect running; first it survived, which showed the gap) |
| M16 | a running effect does not count as busy | 1 |
| M17 | engine starting does not refuse a project with tasks | 1 |
| M18 | link never warns | 4 |
| M19 | `storeProjects` exposes no `sourceHosts` | 10 |
| M20 | `hostIdsOf` does not dedupe | 1 |
| M21 | link view drops the command | 1 |
| M22 | `enginePorts` does not pass `host.sourceHosts` | 2 (sim) |
| M23 | `project link` not registered | 15 |
| M24 | CLI does not announce a change | 2 |

## Decisions (no questions asked)

- `settings set --machine` and `project link` **warn** about a missing source instead of refusing: the machine may be set before the link, and bb may be down. The launch guard is the hard stop.
- A failing source lookup in a launch parks the task with the error in the reason (fail closed) instead of letting it reach bb.
- Live thread rows are **not** used for "at work": in the simulation a finished helper thread stayed `starting` and would block the link for good. Running stages, effects and builder roles are used.
- The RPC input is `tracker` (project id or prefix) like other board RPCs.
- bb project ids must match `^proj_[A-Za-z0-9_-]+$`.
- The settings screen shows the link read-only; no button for it.

## Not verified

- The settings UI component (`app/settings/link-info.tsx`) was not rendered or screenshotted; there is no component test setup. Its text comes from `linkView` (tested), and both `tsc` projects compile it.
- Real bb: `sourceHostsOf` (`bb.sdk.projects.get().sources[].hostId`) and the `project link` command on the live plugin were not run (forbidden here); only the pure part (`hostIdsOf`) is tested. That bb actually returns the machine's host id in `sources[].hostId` equal to `settings.machineId` rests on the SDK types.
- Builder-role-only busy detection (a custom-named builder stage under a pinned flow, outside the running list) has no test; the running list and the effect check are tested.
- `test/integration` (Postgres) not run.
- `locate` still picks the bb project's default source regardless of host (see ADR consequences); not changed.
- A bb project of kind `personal` on a machine that does have a source is not special-cased: the guard follows the plan (sources on the machine only).

## Likely merge conflicts

- `test/sim/e2e-world.ts` (new `sources` option, edited at the options type, the host, cli deps and board ports), `test/fakes/cli.ts`.
- `src/board/contract.ts`, `src/board/handlers.ts`, `src/board/types.ts` (one added line each), `src/cli/projects.ts`, `src/cli/types.ts`.
- `src/setup/schemas-settings.ts`, `src/setup/handlers-settings.ts` (output gained `prefix`, `bbProjectId`).
- `src/engine/{ports,types}.ts`, `src/server/index.ts`, `src/server/engine-host.ts`.
- `docs/adr/README.md` (row 0049 at the end of the table, owned by the coordinator per AGENTS.md; the sibling phase will add the next row at the same place) and `FORK.md` (a section before "Сборка и перезагрузка").
