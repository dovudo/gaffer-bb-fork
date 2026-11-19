# ADR 0070: Raise the budget and continue

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `fix/stops-2`). Builds on ADR 0044 (token budget) and 0067 (decision
card).

## Context

Live OC-7 parked with `Token budget exceeded: 11200410 of 8000000`. The card offered "Rebuild with context"; the owner
pressed it and the task stopped again within a second for the same reason, because a task's use is the sum over all its
threads and a new round starts already over the limit. "Retry" and "Restart" hit the same wall. The only way on,
"Continue with new limit" in the Tokens section (ADR 0044), wants a number typed by hand and is not on the card.

## Decision

- **A flow block `raiseBudget {stage}`** (`src/effects/raise-budget.ts`). For a task the budget stopped
  (`data.budgetStage` set) it reads the use and the limit in one durable step, sets the task's own `data.tokenLimit`
  to `raisedLimit(used, limit)` = ⌈max(used, limit) × 1.5⌉ (the project's `tokenBudget` is untouched), comments
  `Gaffer: raised this task's token budget to N tokens (it used U of L); rebuilding`, and then does what `rebuild`
  does: clears the budget stop, resets the evaluation, attempts and AI review round, keeps the reason as context
  and goes to `stage`. A task the budget did not stop stays where it is, with a comment.
- **Flows.** `flows-proposed/claude-sol.v10` (`stage: building`) and `ops.v6` (`stage: working`) list it in
  `needs_human` as "Raise the budget and continue". Nothing else changes in them except claude-sol.v10's
  `verifyRetry`; they are not applied.
- **Decision card.** A budget stop is its own `AskKind.Budget`: "Задача израсходовала свой бюджет токенов. Поднять
  бюджет и продолжить?", the raise is the recommended option, labelled "Поднять бюджет до N и продолжить" with the
  consequence "агент продолжит; потратит до N токенов". N is read from the stop reason with the same formula
  (`src/ui/budget-option.ts`; a test ties it to `raisedLimit`). The option is hidden on any other stop.
- **Rebuild refuses.** The `rebuild` RPC refuses a task stopped by the budget while it is still over it, with a
  message that names "Raise the budget and continue" and "Continue with new limit".

## Alternatives

- A built-in RPC like `continueBudget` with a computed limit: works on every pinned flow at once, but the card only
  shows stage actions, so it would need a separate control.
- Resuming the stopped stage (`budgetResume`) instead of a rebuild: cheaper for a stop in AI review, but the owner
  asked for the agent to go on with the task's context, which is what a rebuild gives.

## Consequences

- Tasks pinned to claude-sol v9 or ops v5 do not offer the action until v10/ops.v6 are applied; their way out stays
  "Continue with new limit".
- N on the card can lag the real number if a late token report arrives after the stop; the comment has the real one.
- `retry` and `restart` on a budget stop still start and stop again at once; they are not guarded.
- A new block kind `raiseBudget` in the catalogue; flows written by hand can use it in any stage.
