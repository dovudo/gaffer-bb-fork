# REPORT-p1: task contract (phase 1 of `docs/plans/autonomy-loop.md`)

Branch `feat/p1`, worktree `gaffer-stack/wt/p1`. ADR 0050. No dependency added, nothing pushed, no live data touched.

## What was done

- Table `task_contracts (task_id PK -> tasks ON DELETE CASCADE, body JSON, approved_at, updated_at)`, migration id 18,
  registered last in `src/store/sql.ts`. Store: `getContractData`, `saveContractData(taskId, body, approved)`,
  `addContractData` (insert only if absent).
- Module `src/contract/`: zod schema, `validateDraft` (lists ALL problems), `saveDraft` (owner path with merge by
  criterion id), `applyEvaluation` / `recordEvaluation` (the only code that changes status/evidence), `anchorBlock`,
  `draftFromPlanTask`, `contractText` / `progressLine` / `statusMark` (CLI and panel text).
- RPC `contractGet({key})`, `contractSave({key, contract})` (`src/board/contract-task.ts`, `task-contract-handlers.ts`).
- CLI `contract show <KEY> [--draft] [--json]`, `contract set <KEY> --file <json>` (`src/cli/contract.ts`).
- Panel section `Contract` (`app/detail/contract/index.tsx`, placed before `Plan` in `app/detail/body/index.tsx`):
  progress line, goal, criteria with status marks and collapsed evidence, gates, out of scope, assumptions. Hidden without
  a contract. Read-only.
- Seed prompt: `Definition of done` section (= `anchorBlock`) right after the title, only for builder spawns of a task
  with a contract. `src/effects/plan-approve.ts` creates a contract per plan task (acceptance line -> `inspect`
  criterion, `how` = the line) and still writes acceptance into the description.
- Docs: `docs/adr/0050-task-contract.md`, section in `FORK.md`, one bullet in `skills/gaffer-bb/SKILL.md`.

## Decisions (no questions asked)

1. Statuses are protected by types and a guard, not by trust: the owner input (`draft`) is a strict zod object without
   `status`/`evidence`; a file/RPC that carries them is refused with "status and evidence are set by the evaluator".
   `contract show --draft` prints exactly what `contract set` accepts, so round trips work.
2. `contract set` refuses any thread attached to the same task (builder, reviewer; not an imported `REFERENCE_PRESET`
   thread). Threads of other tasks (the coordinator) and people are allowed. The RPC has no caller identity, so it relies
   on (1) only.
3. `contractSave` has no stage restriction (stage ids differ between custom flows). The plan's "before start and in
   needs_human" is therefore not enforced; an edit during a round makes the edited criterion pending.
4. Merge rule: a criterion keeps status+evidence iff same id AND same `text` AND same `check.kind`/`check.how`;
   otherwise pending/null. Removed criteria vanish. Ids may be omitted in a draft (next free `cN`).
5. `approved_at` is stamped by an owner's save and by plan approval; evaluator writes do not change it.
6. `passed`/`failed` need non-empty evidence in `applyEvaluation`; `pending` does not.
7. Plan task contract goal = `title + "\n\n" + description`, cut to 5000 chars (the goal limit). No gates/out-of-scope.
8. Anchor sits right after the title in the seed prompt (phase 3 says the prompt "starts with" the anchor).
9. Only `spawnAgent` with `builder: true` reads the contract (investigator threads do not get it).
10. A corrupt stored contract throws on read (visible as an effect error), it is not skipped silently.
11. I did not add a row to `docs/adr/README.md` (AGENTS.md: the coordinator owns it). Row to add:
    `| [0050](0050-task-contract.md) | Task contract | Proposed |`.
12. Inline editor in the panel: not done (read-only; edit through RPC/CLI as the task allowed).

## Files

New: `src/contract/*` (types, schema, validate, record, save, evaluate, anchor, from-plan, view, index, fixtures, world,
6 test files), `src/store/contracts.ts`, `src/store/sql-migrations-contracts.ts`, `src/store/contracts.test.ts`,
`src/board/contract-task.ts`, `src/board/task-contract-handlers.ts`, `src/board/task-contract.test.ts`,
`src/cli/contract.ts`, `src/cli/contract.test.ts`, `src/prompt/seed.test.ts`, `app/detail/contract/index.tsx`,
`test/sim/contract.sim.test.ts`, `docs/adr/0050-task-contract.md`.
Changed: `src/store/sql.ts`, `src/store/index.ts`, `src/store/flow-versions.test.ts` (migration count 18 -> 19),
`src/effects/ports.ts`, `src/effects/noop-ports.ts`, `src/effects/plan-approve.ts`, `src/effects/spawn.ts`,
`src/prompt/seed.ts`, `src/board/contract.ts`, `src/board/handlers.ts`, `src/cli/register.ts`,
`app/detail/body/index.tsx`, `FORK.md`, `skills/gaffer-bb/SKILL.md`.

## Tests and results

- `tsc` with `tsconfig.json` and `tsconfig.plugin.json`: clean. `biome check .`: clean.
- `npx vitest run src test/sim`: 284 files, 1793 tests, all passed (not run: `test/integration`, Postgres).
- 52 new tests: contract unit 26 (validate 8, save 5, evaluate 5, anchor 4, from-plan 2, boundary 2), store 3, RPC 4,
  CLI 7, seed prompt 2, sim 10.
- Note: a test that imports `rpcContract` from `src/board/contract.ts` made `tsc` report StandardSchema errors for every
  entry of that file (nothing else changed). I tested through `taskContractContract` instead. Worth a look at merge.

## Simulation scenarios (`test/sim/contract.sim.test.ts`)

| Scenario | Result |
|---|---|
| save / get round trip through board RPCs (pending, gates, approvedAt) | pass |
| invalid contract lists all problems, nothing stored | pass |
| owner edit resets only edited criteria, keeps others' status+evidence | pass |
| builder cannot set status: RPC and CLI refuse status/evidence; builder thread refused by `contract set` | pass |
| clean file from the builder thread leaves an evaluated contract untouched | pass |
| plan approval creates contracts (inspect criteria), description keeps acceptance, goal has none | pass |
| crash mid-approval + replay: one contract per task, owner edit kept | pass |
| builder prompt has the anchor as `Definition of done` with a contract | pass |
| prompt shows evaluator-set statuses | pass |
| task without contract: no section, no mention | pass |

## Mutation checks (change removed, tests run, restored)

All 20 killed (`python3` script, results in the run log): plan-approve writes no contract (2 failed); spawn passes no
contract (2); seed drops section (3); save always resets (5); save never resets edited (3); no duplicate-id check (2);
empty `how` allowed (2); builder-thread guard removed (2); draft not strict (5); evaluator needs no evidence (2);
`addContractData` overwrites (2); migration not registered (30); RPC handlers not registered (10); anchor drops out of
scope (3); anchor drops gates (2); CLI commands not registered (7); save stamps no approval (3); RPC input not strict
(1); plan criteria kind owner (2); evaluation accepts unknown ids (1). Boundary test: adding the text
`recordEvaluation` to `src/cli/contract.ts` fails it (restored).

## Not verified

- The panel section was typechecked but never rendered (no react-dom/jsdom in the repo, no browser run); only its
  data (`contractGet` output vs `contractViewSchema`, `progressLine`) is tested.
- `test/integration` (embedded Postgres) not run; the coordinator runs it.
- Real `bb` CLI dispatch of the two-word commands `contract show|set` (same pattern as `project show`, tested through
  the fake CLI only).
- The migration on a real populated database (tested on in-memory SQLite and the existing upgrade test).
- The builder-thread guard only covers threads attached in Gaffer's store; a thread that is not attached can still call
  the CLI (like any person).

## Likely merge conflicts

`src/store/sql.ts` (migrations list: phase 0/other branches append too), `src/store/flow-versions.test.ts` (migration
count: 19 here, the coordinator fixes at merge), `src/cli/register.ts`, `src/board/contract.ts`, `src/board/handlers.ts`,
`app/detail/body/index.tsx`, `src/prompt/seed.ts`, `src/effects/spawn.ts`, `src/effects/ports.ts` + `noop-ports.ts`
(PortStore list), `docs/adr/README.md` (row not added), `FORK.md`.

## API for later phases (import from `src/contract/index.js`)

```ts
enum CheckKind { Command, Inspect, Owner }; enum CriterionStatus { Pending, Passed, Failed }
enum GateKind { Deploy, Send, Spend, Delete, Other }
type Contract, Criterion, Gate, Draft   // Draft = owner input with ids filled, no status/evidence
type Checked<V> = { ok: true; value: V } | { ok: false; errors: string[] }
const contract, criterion, criterionDraft, draft, evaluation, gate, check   // zod schemas
validateDraft(input: unknown): Checked<Draft>           // intake tool and `contract set` use this
validateContract(input: unknown): Checked<Contract>
saveDraft(store, taskId, input: unknown): { ok: true; contract } | { ok: false; errors }   // owner/intake approve
mergeDraft(previous: Contract | undefined, input: Draft): Contract
addContract(store, taskId, draft: Draft): boolean       // first contract only, never overwrites
readContract(store, taskId): Contract | undefined       // throws on corrupt body
readStored(store, taskId): { contract; approvedAt; updatedAt } | undefined
freshContract(draft): Contract; writeContract(store, taskId, contract, approved: boolean)  // raw, not for board/cli
anchorBlock(contract): string                           // immutable anchor for builder prompts
applyEvaluation(current: Contract, results: unknown): Applied   // pure; results: {id, status, evidence}[]
recordEvaluation(store, taskId, results: unknown): Applied      // evaluator only; stores on success
draftFromPlanTask({ title, description, acceptance }): Draft
contractText(key, stored): string; progressLine(contract): string; statusMark(status): string
MAX_CRITERIA = 20
```
Store: `getContractData`, `saveContractData(taskId, body, approved)`, `addContractData`. `SeedInput.contract?: Contract`.
Phase 2 intake: create the task, then `saveDraft(store, taskId, brief.contract)`. Phase 3 evaluator: map the
`gaffer_verdict.criteria` array straight to `recordEvaluation` (same `{id, status, evidence}` shape); keep
`src/contract/boundary.test.ts` green by calling it only from `src/effects`.
