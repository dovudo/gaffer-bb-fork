# ADR 0082: Review lane

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/review-lane`, phase A). Builds on ADR 0060 (lanes by role),
0048 (stage roles), 0056 (gates), 0069 (owner brief).

## Context

Since ADR 0060 every stage that calls for a person sits under Needs you. A finished result the owner only accepts or
sends back (`review`, ops `check`, `plan_review`) was mixed with tasks that cannot move without the owner
(`needs_human`: failed checks, questions, budget, effect errors). The owner could not tell "stuck" from "ready".

## Decision

- **Role `review`** (`ColumnRole.Review`). `reviewActionsOf(spec, stage)` (`src/spec/review-actions.ts`) reads the
  pinned spec, never the stage name: a stage that calls for a person (`rolesOf().attention`), is not the core's
  `needs_human`, and offers both an accept action (an `approve` or `approvePlan` block, or a `goto` to `done`) and a
  send-back action (a `rework` or `rewritePlan` block). `columnRoleOf` checks it after the delivery rule and before
  attention. Today: kanban and claude-sol `review`, claude-sol `plan_review`, ops `check`. `needs_human`, a pull
  request stage and the Hermes `checking` stage (no send-back block) keep their roles.
- `rolesOf().attention` is unchanged: Review stages still get pushes, briefs and the decision card in the panel.
- **Lane** `Review` (icon `eye`, blue frame). Order on the board and the list: Needs you, Backlog, To start,
  Planning, Working, Checking, Waiting, Goals, Review, PR / merge, Done, Canceled. The all-projects merge gives a
  stage Attention if any flow says so, else Review if any flow says so.
- **Row field `review`** (absent outside a Review stage): the accept and send-back effects, `plan`, and the marks
  (`src/precheck/`, ADR 0083): Checks, AI review, Evaluator k/n, Questions, on the reviewed commit, plus caveats.
  A mark the flow or task does not have (no AI review block, no evaluate block, no contract, no git) is "not run".
- `needsYou(row)` no longer counts a row with `review`; `inReview(row)` is the Review counter's rule. An effect
  error or a triage proposal still puts the card under Needs you.
- **Header** «Review: N» next to «Needs you: N»; a press filters to the Review cards (filter `review`).
- **Card** in the Review lane: the marks with the short commit, a recommendation («принять», «принять с оговоркой:
  …», or «проверьте сами: …» for a card the owner moved there by hand with a mark not met; never «вернуть»),
  «Принять» (the accept action) and «Вернуть» (asks a comment, runs the send-back action). Built-in actions go
  through their board controls, others through `runAction` (`stageEffect`).
- Also counted as the owner's lanes: the bottleneck candidates, the manager snapshot's waiting list, the triage
  of unfinished tasks, a goal card's task groups, the panel's decision card (replaced by the decision packet once it
  loads, ADR 0084) and its "now" line.

## Consequences

- Stage visits recorded before this change keep lane `needsYou` for `review`; the lane averages of Review start
  empty.
- A custom stage with approve and rework buttons lands under Review.
- Merge conflicts: `src/ui/{lane-table,lane-order,needs-you,lanes,layout-group,filters,types}.ts`,
  `src/board/{board-rows,schema-row,layout-merge,flow-stats,manager-snapshot,triage-tasks}.ts`,
  `app/board/{card,column,column-header,column-cards}.tsx`, `app/page/*`, `test/fixtures/kanban-frozen/columns.ts`.
