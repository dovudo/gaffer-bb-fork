# ADR 0083: The check before Review

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/review-lane`, phase B). Builds on ADR 0082 (Review lane), 0052
(evaluator loop), 0056 (gates, `judgedDone`), 0057 (owner questions), 0045 (notifier).

## Context

A task should reach the owner's Review lane only when its result is clean: otherwise the owner does the checking
Gaffer could have done, or accepts something that is not ready.

## Decision

- **Where.** In the `evaluate` effect, at every `done` route except one that completes without a person (`auto`,
  ADR 0056). In claude-sol that is the route through the approval gate (which then goes to `review` or, with
  auto-approve, to a pull request: auto-approve is stricter now), and the `human` route to `review`. In ops, `done`
  and `human` lead to `check`. Kanban has no evaluator: its `verify` passes only on green checks, the one mark it has.
  The owner's own `toReview` moves are not checked; the card shows the real marks.
- **What** (`src/precheck/`, pure): checks green on the reviewed commit; the AI review passed for that commit; the
  evaluator judged that same commit with every must it can judge passed with evidence, and no major drift; no open
  blocking question to the owner. A mark the task's pinned flow does not have (no AI review block, no evaluate
  block) is "not run" and does not block; the effect gets these marks through the port `marksApply` (engine reads
  the pin) and, without it, counts every mark. A must only the owner can confirm, an unmet want, minor drift and an
  open gate are caveats, not failures.
- **Passed:** the route is unchanged; `preCheck {sha, caveats}` goes into the task's data with `judgedDone` (and
  is removed with the loop's counters); the card's recommendation reads the caveats; any return notice is cleared.
- **Failed:** the round goes back to the builder like a `continue` (it counts: `evalRound` = this round), with
  `evalNext` naming the reason. The last round (`round >= maxRounds`) goes to needs_human with «… Круги исчерпаны».
  A return writes a notice (table `review_returns`, migration id 36: reason, round N/M, returns since the last
  Review, keyed by the core counter so a replayed step does not count twice) and the comment «Не прошла проверку
  перед Review: <reason>. Возвращена в работу, круг N/M». The card shows the notice until the task reaches Review
  again or the owner dismisses it (RPC `reviewReturnDismiss`).
- **Steps:** `evaluate: pre-review` (reads the questions and decides; a replay keeps its answer), then
  `evaluate: pre-review clear`, or `evaluate: return notice` and `evaluate: return comment`.
- **Notifications.** A return toasts on the board without a chime. From the second return in a row on, the returns
  that are due go out as one push after the notifier's 60 s window, once each. Entering a Review stage keeps its one
  batched push; its board toast has no chime. Needs you keeps its chime.
- The evaluator's tool already refuses `done` with drift or with an open blocking question; the check repeats both
  as a second guard (a question asked while the evaluator worked).

## Consequences

- Sims that evaluate now give the task green checks and an AI review for the fake HEAD first (`greenBefore`).
- A comment step that crashes after writing may write its comment twice, like the evaluator's other comments.
- Merge conflicts: `src/effects/{evaluate,evaluate-route,ports,noop-ports}.ts`, `src/flow/{types-data,eval-data,index}.ts`,
  `src/store/{index,sql}.ts`, `src/engine/{projection,ports,types-store}.ts`, `src/notify/{notifier,index}.ts`,
  `src/server/index.ts`, `src/board/{board-rows,contract,handlers,schema-row}.ts`.
