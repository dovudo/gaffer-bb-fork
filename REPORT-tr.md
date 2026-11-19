# REPORT-tr: one-click triage (ADR 0063)

Branch `feat/tr`, worktree `gaffer-stack/wt/tr`. Nothing pushed, built, reloaded or installed; no live data touched.

## Done

1. One click. "Triage unfinished" opens a confirmation (`triagePreview`): "N threads to check (M already in Gaffer, K outside), cheap model X, strong model Y for the unfinished ones, at most 15 proposals" (plus the unchanged ones skipped) and Run. `triageStart` returns at once; scan, cheap triage, strong proposals and write go on in the background (KV `triage:last`). Header line: "Triage: checking 12/30…", "Triage: 4 proposals waiting in Needs you". The old panel is now the run summary (counts finished / unfinished / unclear / skipped, links to proposals, errors, unclear threads, threads with no Gaffer project and a "Create project" shortcut that opens the Projects panel).
2. Two sources: outside bb threads as before, and Gaffer tasks (`src/board/triage-tasks.ts`): stage role Backlog, Queue or Attention, project not archived, no live builder (store `starting`/`working`), latest agent thread not reference/evaluator/planner, bb thread not `active`. The cheap model gets title, description, contract goal and criteria with status, stage, last stop reason (core `data.reason`) and the output tail.
3. `triage_marks` + `proposals` tables, migration id 26 (24 on the branch, renumbered at the merge after the owner question options and briefs), registered last in `src/store/sql.ts`; migration count test is 27. Unchanged sources are skipped (counted). A task with a pending proposal is skipped. Dismiss marks the source finished at the proposal's source time.
4. Cheap triage in batches of 10; `finished|unfinished|unclear` + stoppedAt + evidence; a bad batch answer is an error for that batch only. Unclear is unfinished for tasks, reported only for outside threads.
5. Strong proposals: max 15 per run, tasks first, then recency; one thread per source; the brief goes through `validateBrief` (size and questionsAsked filled in), a refusal is retried once with the problems in the prompt, a second refusal is an error (nothing saved, no mark).
6. Outside thread: task created at once in the backlog in the project linked to its bb project (several: the model's pick, else the first; none: no strong call, no task, no mark, listed in the summary), source thread attached as `imported`/idle, comment "Proposed by triage: …". Gaffer task: proposal only. Row field `proposal {id, summary}`; `groupByLane` puts it in Needs you whatever the stage (when the layout has that lane); `needsYou()`, `needsYouCount`, `needsYouTotal` count it; the card keeps its real stage.
7. Task panel "Proposal" section (yellow border) at the top: where it stopped, what is left, plan, MUST/WANT criteria, gates, Accept and start / Edit / Not needed; Enter on the focused section accepts. Accept on a new task: `addContract` + move to To start. Accept on an existing task: `mergeProposed` saved through `saveDraft` (statuses kept, new pending), then rework (plan as the change request) > restart > retry > rebuild > start, checked before anything is written; none offered: refused with a message, proposal kept. Edit: the interview's `BriefEditor` (now takes a small host type and labels), Approve = Accept with the edited, re-validated brief. Not needed: new task canceled with "Dismissed in triage", existing task untouched, source marked finished.
8. Digest: one push at the end of a run with proposals, "Triage: N unfinished found, proposals wait for you (<keys>)", skipped when `notify` is off.
9. `src/ui/bundle-safe.test.ts` green.

## Files

New: `src/triage/*` (types, schemas, prompts, gather, cheap, strong, write, run, service, digest, body, deps, ports, index), `src/store/{triage,sql-migrations-triage}.ts`, `src/contract/merge-proposed.ts`, `src/board/{contract-triage,triage-handlers,triage-tasks,proposal,proposal-restart,proposal-rows}.ts`, `src/server/triage.ts` (was imports.ts), `src/ui/{triage,proposal}.ts`, `app/page/{triage-panel.tsx,use-triage.ts}`, `app/detail/proposal/index.tsx`, `test/sim/{triage.sim.test,triage-world}.ts`, `docs/adr/0063-one-click-triage.md`.
Removed: `src/import/{apply,service,prompts,schemas}.ts` and `service.test.ts`, `src/ui/import.ts` (+ test), `app/page/import-panel.tsx`, RPCs `importScan|Analyze|Run|Apply|Start`.
Edited: see FORK.md "Branch feat/tr".

## Tests

`npx vitest run src test/sim`: 377 files, 2738 tests pass. tsc (both configs) and biome clean.
New: `test/sim/triage.sim.test.ts` (24), `src/triage/{schemas,triage}.test.ts`, `src/contract/merge-proposed.test.ts`, `src/store/triage.test.ts`, `src/ui/triage.test.ts`, additions to `src/ui/{lanes,lane-order,needs-you}.test.ts`, `src/contract/boundary.test.ts` (saveDraft is now also called from `board/proposal.ts`), `src/import/import.test.ts` trimmed to the scan, model choice and settings.

## Simulation (test/sim/triage.sim.test.ts)

| # | Scenario | Result |
|---|---|---|
| 1 | One click, both sources: counts, one cheap thread, one strong per unfinished, new backlog task with reference thread and comment, Gaffer task keeps its stage, unclear thread not proposed, cheap prompt holds contract/stage/statuses, source threads untouched | pass |
| 1 | Digest once (title with keys), none on an empty rerun | pass |
| 1 | Preview numbers; second click refused while a run goes | pass |
| 2 | Unchanged skipped, changed re-checked; dismissed counts as finished until it changes; pending proposal blocks a re-proposal even if the task changed | pass |
| 3 | Unclear: task proposed, thread reported | pass |
| 4 | Cap 15 (tasks first, newest threads), 2 left over unmarked, taken by the next run | pass |
| 5 | Invalid brief retried with the problems listed; second refusal is an error, nothing saved; bad cheap answer is a batch error | pass |
| 6 | No Gaffer project: listed, no strong call, proposed after a project exists; several projects: model's pick | pass |
| 7 | Accept new task: contract, To start, queue starts it (working, 1 builder); Accept in check: merged contract (c1,c2 passed, c3 pending, c2 not dropped), plan as rework comment, back to working; Accept in needs_human via `restart`; stage with no action: refused, proposal kept | pass |
| 8 | Edit then approve: invalid brief refused, valid one retitles the task and writes the edited contract | pass |
| 9 | Not needed: new task canceled + comment + mark; existing task untouched | pass |
| 10 | Needs you lane and counter, real stage kept, counter drops after dismiss | pass |
| 11 | No model available: run fails with the reason, no analyst | pass |
| 12 | Which tasks are looked at (working, reference-only, never-ran, live builder, done are not) and `active` bb thread counts as running | pass |

## Mutation checks

24 mutations applied one at a time, each killed by a test (then reverted): skip-unchanged off, pending-proposal skip off, unclear-task rule, cap of 15, tasks-first order, retry once, no-project handling, Accept's move to To start, Accept's criteria merge (first version survived; the test now has a criterion only the contract has), rework preferred, Not needed cancels, dismiss mark, lane placement, counter outside the lane, `needsYou` with proposal, digest only with proposals, reference attach, merge dedupe, brief validation, live-builder exclusion, stage-role filter, Enter accepts, Edit updates the task, "no action" refusal.

## Decisions

- New English schema keys for the cheap/strong answers (`verdict`, `stoppedAt`, ...); the old Russian enums in `src/import/types.ts` are unused but left unchanged (values are not to be changed).
- "N unfinished found" in the digest is the number of proposals. The confirmation adds a "skipped as unchanged" clause when there are any.
- One strong thread per source (retry per source), width 3. Several linked projects with an invalid pick: first linked project.
- No setting for the window: 14 days (`DEFAULT_DAYS`) as before; the cap 15 and batch 10 are constants.
- No comment is written on an existing Gaffer task when a proposal is attached (it would change its update time and defeat the unchanged check).
- A brief with size `goal` from the model is stored but treated as a task on Accept.
- Accept on an existing task is checked for an applicable stage action before the contract is touched.

## Not verified

- The UI was not rendered or clicked: the confirmation, the header line, the summary panel, the Proposal section, the Edit flow in the panel and the card line are typed and unit-tested at the logic level only.
- No real bb: the bb adapter additions (`thread` via `bb.sdk.threads.get`, the digest through `bbSend`) and real analyst threads were not run. Whether a stopped builder's store `live_status` really leaves `starting` after a stop (the sim sets it by hand) was not checked against bb events.
- `test/integration` (Postgres) was not run, by instruction.
- A proposal editor inside the narrow task panel may be cramped (scroll area of 70vh); not looked at.

## Merge conflicts to expect

`src/store/{sql,index}.ts`, `src/store/flow-versions.test.ts` (migration count), `src/board/{handlers,contract,types,board-rows,schema-row,index}.ts`, `src/server/index.ts`, `src/ui/{index,lanes,needs-you,lane-count}.ts`, `app/page/board-controls.tsx`, `app/detail/body/index.tsx`, `app/intake/brief-editor.tsx`, `app/projects/manager.tsx`, `app/board/card-body.tsx`, `test/sim/e2e-world.ts` (one line: `boardPorts` in the returned world), `docs/adr/README.md`, `FORK.md`. Branches that still touch `src/import/{service,apply}.ts` or `app/page/import-panel.tsx` conflict by deletion.
