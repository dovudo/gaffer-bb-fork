# ADR 0043: Token accounting and task budget

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/review`)

## Context

Nothing counted tokens (`boardRow.tokens` was always null), and an unattended task could loop between
build and review without limit.

## Decision

- **What is counted.** Threads Gaffer launched for the task: builder, reviewers, investigate. A reference
  (imported) thread (`REFERENCE_PRESET`) is the user's own session and is never counted.
- **Where it comes from.** bb's event `thread/tokenUsage/updated` carries a running total
  (`tokenUsage.total.totalTokens`, as the import already reads). `Threads.tokens(threadId)` reads the newest one.
- **Idempotent by construction.** `task_threads.tokens` (migration 12) holds the thread's last total, updated
  only when larger (`recordThreadTokens`). Because the report is a running total per thread, the key is the
  thread: a repeated event, a replayed durable step or a late, lower report changes nothing, and a turn is
  never added twice. (The event has no turn id; the running total makes one unnecessary.) A task's use is the
  sum over its counted threads.
- **When it is read.** After an agent turn: the `idle`/`failed` event handler (`lifecycle/budget.ts`), the AI
  review right after its wait, and the build effect when it finds the agent already finished.
- **Budget.** Project setting `tokenBudget` (null: off; CLI `--token-budget`, settings form). A task may carry
  its own `data.tokenLimit`, which wins. Use strictly above the limit stops the task: the engine's internal
  effect `overBudget` (listed on every stage like `displace`; a person cannot call it) stops the task's
  running threads, comments `Превышен бюджет токенов: X из Y` and goes to `needs_human`, remembering the
  stage in `data.budgetStage`. The lifecycle calls it only when no effect runs and the task is not already
  with a person, so it fires once per excess; the same event arriving again finds `needs_human`.
- **Continue.** RPC `continueBudget {key, limit}` (task detail, "Tokens" section): refused unless the task is
  stopped by the budget and `limit` is a whole number above the use; then writes `data.tokenLimit` and
  calls the internal `budgetResume`, which goes back to `budgetStage` (its `onEnter` runs again: the build
  steers the builder, the AI review runs the same round again).
- **Display.** `boardRow.tokens` and `tokenLimit` (card: `12.3k / 250k`), `task.tokenUsage` with the threads.

## Consequences

- Mid-turn spending is not interrupted: the stop comes after the turn that crossed the limit.
- A stop during the AI review keeps the reviewer's verdict only as a comment; it runs again after resume.
- Migration id 12 is appended to `migrations`; branches adding migrations must keep one order.
- Two new reserved effect names (`overBudget`, `budgetResume`); a flow may not use them.
