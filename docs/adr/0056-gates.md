# ADR 0056: Gates instead of a general human check

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p5`, phase 5 of `docs/plans/autonomy-loop.md`)

## Context

With the evaluator loop (ADR 0052) a task that passed every criterion on the real system still stopped for a
person: ops in `check`, code in the approval gate and then `review`. The owner wants a person only where an action is
irreversible (deploy, mass messages, spending, deleting). Those are the contract's `gates`: the pipeline never performs
them, the builder prepares them and the person does the last step. Everything else should finish by itself.

## Decision

- **Setting `humanCheck`**: `always` (default, every finished task waits for a person, as before) or `gated`. Old rows
  read as `always`. CLI `settings set --human-check`, a row in `settings show`, a select in the settings form with the
  helper text "gated: a person checks only when the evaluator found a gate; always: every finished task waits for you".
- **One flow, both modes.** Block `evaluate` gains `auto` (a stage) and `autoComplete` (optional boolean). `autoComplete`
  absent means: read the project's `humanCheck` when the task runs (the step reads settings anyway; a restart or a change
  of the setting is honoured). A flow that sets it fixes the mode. A clean `done` goes to `auto` when the task completes
  without a person and to `done` when a person checks first; a gate goes to `human` in both modes. A flow with no `auto`
  keeps the old route in both modes. `ops.v4`: `done: check`, `auto: done`, `human: check`. `claude-sol.v8`:
  `done: approval` (the approval gate, as before), `auto: merging`, `human: review`. `merging` is the stage the person's
  Approve goes to, so delivery is the project's own: a local merge, or a pull request under `delivery: pr` (ADR 0042).
- **When a gate counts as triggered** (the task then always stops at the person):
  1. the verdict has `gate: true` (the evaluator says a gated action is still to be done);
  2. a criterion of kind `owner` is not `passed` (ADR 0052, unchanged);
  3. the builder wrote anything under `Needs owner` in the last round of PROGRESS.md (nothing but "none", "-", "n/a" and
     the like), whatever the evaluator said: that is exactly where the builder puts a gated action it prepared;
  4. the contract has gates and there is no PROGRESS.md: nothing shows that no action was prepared.
  Rules 3 and 4 are the code's own check (`src/evaluator/gates.ts`) and apply in `gated` mode only; in `always` mode the
  routes are untouched. A task without a contract has no evaluator and takes `plain` (ops: `check`) or `done` (code:
  the approval gate): never `auto`.
- **Evaluator prompt**: with `done`, set `gate` when a gated action is still to be done or `Needs owner` has content. A
  gated action the pipeline performed is major drift (it already was).
- **Builder rule** (`src/prompt/autonomy.ts`, only in rounds of a task with a contract): "Never perform an action listed
  under Gates: prepare everything and write exactly what is left under `Needs owner` in PROGRESS.md ...". Prompts of tasks
  without a contract are byte-identical.
- **Auto-approve needs the evaluator** (ADR 0042 refinement). Block `approvalGate` gains `evaluated` (default false; v8
  sets it). With it, `autoApprove: when-green` for a task that has a contract also needs the evaluator's last verdict
  `done` for the very commit that was checked: the effect records `judgedDone: { sha }` (the worktree's HEAD it judged) with a
  `done` verdict and removes it with any other outcome, a verdict that did not run, and every reset of the loop (done, backlog,
  restart). A flow without an evaluator keeps its behavior, otherwise every pinned contract task would lose auto-approve.
- **Every completion without a person** writes the durable comment "Completed without a human check: all N criteria
  passed" (N = the contract's criteria; author: the block's `author`). The notifier has no digest hook for custom lines; its
  batched `done` entry (mode `all`) already reports the finished task, so only the comment is added.

## Alternatives

- Let the evaluator alone decide `gate`: one forgotten flag would finish a task whose gated action is prepared and not
  done. The builder's `Needs owner` is a second, independent witness.
- Fork the flows (a gated and an always version): two versions to keep in step, and the setting would not apply to a
  running task. One `autoComplete` read at run time serves both.
- Make `approvalGate` always need the evaluator: it would end auto-approve on every flow without an evaluator that has
  a contract task (plans create contracts), against "an existing project does not change".

## Consequences

- `Settings` gains `humanCheck`; no migration. `BoardData` gains `judgedDone`. `ops.v4` in `always` mode now ends a clean
  `done` in `check` (before this phase the proposed file went straight to `done`); the proposed flows are not applied yet.
- A builder that writes anything but "none" under `Needs owner` stops a gated task. Conservative on purpose: stopping is
  today's behavior.
- A contract with gates and a builder that never writes PROGRESS.md always stops in `gated` mode.
