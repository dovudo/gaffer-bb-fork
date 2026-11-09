# ADR 0050: Task contract

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p1`, phase 1 of `docs/plans/autonomy-loop.md`)

## Context

"Done" lived in the task description as free text. Nobody could compare a result with it mechanically, and an
agent that writes "confirmation comes tomorrow" ended its task in review. The autonomy loop (intake, evaluator,
rounds) needs a structured, stored definition of done that the builder reads but cannot move, and that the
builder's prompt can quote by code, not by a model's retelling.

## Decision

- **Storage.** Table `task_contracts (task_id PK, body TEXT, approved_at, updated_at)`, migration id 18
  (`src/store/sql-migrations-contracts.ts`, registered last in `sql.ts`). `body` is JSON owned by `src/contract/`;
  the store only keeps it (`getContractData`, `saveContractData`, `addContractData`), like the epic plan.
- **Shape** (zod, `src/contract/schema.ts`): `goal`; `criteria` 1..20 of `{id, text, check: {kind: command |
  inspect | owner, how}, status: pending | passed | failed, evidence}`; `gates` of `{kind: deploy | send | spend |
  delete | other, note}`; `assumptions`; `outOfScope`; `runbook`.
- **Two shapes, one writer each.** An owner writes a *draft*: a criterion has `id?`, `text`, `check` and nothing
  else. A draft carrying `status` or `evidence` is refused with a message that names the evaluator. Statuses and
  evidence change only through `applyEvaluation` / `recordEvaluation` (`src/contract/evaluate.ts`), whose callers
  will be the evaluator (phase 3). `src/contract/boundary.test.ts` fails if `src/board`, `src/cli`, `src/rpc` or
  `src/autonomy` mention these functions or the raw writers.
- **Validation lists every problem** (like `validatePlan`): empty goal, no criterion or more than 20, a criterion
  without a way to check (`check.how` empty), a repeated id, an unknown kind, status or evidence in a draft.
- **Owner edits.** RPC `contractGet`, `contractSave` and CLI `contract show <KEY> [--draft]`,
  `contract set <KEY> --file <json>`. Saving merges by criterion id: a criterion whose text and check are unchanged
  keeps its status and evidence, an edited or new one is pending again. A save stamps `approved_at`. A thread
  attached to the task (its builder or a reviewer, not an imported reference) is refused by `contract set`, other
  threads (a coordinator) are not.
- **Anchor.** `anchorBlock(contract)` renders Goal, Out of scope, Criteria with statuses and Gates as text. The
  seed prompt of a builder gets it as a `Definition of done` section right after the title. A task without a
  contract gets no section and the prompt is byte for byte the old one.
- **Plans.** `approvePlan` gives each created task a contract: each `acceptance` line is a criterion with
  `check.kind = inspect` and `how` equal to the line; the goal is the task's title and description. The acceptance
  lines stay in the description. A replay adds a contract only to a task that has none, so an owner's edit survives.
- **Panel.** A `Contract` section in the task detail (goal, criteria with status marks and collapsed evidence,
  gates, out of scope, assumptions); hidden for a task without a contract. Display only; editing is by RPC and CLI.

## Alternatives

- Contract columns on `tasks`: rejected, the contract is JSON with its own validation and lifecycle.
- Accept and ignore `status`/`evidence` in an owner's input: rejected, silent ignoring hides the mistake.
  `contract show --draft` prints exactly what `contract set` takes, so a round trip works.
- Limit `contractSave` to some stages: rejected for now, stage ids differ between custom flows.

## Consequences

- Later phases import `readContract`, `anchorBlock`, `recordEvaluation`, `validateDraft` and `saveDraft` from
  `src/contract/index.js`.
- Editing a criterion while a round runs makes it pending; the evaluator judges the new words next round.
- The panel has no editor yet.
