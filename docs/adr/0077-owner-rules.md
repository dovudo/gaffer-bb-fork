# ADR 0077: Owner rules: "do not ask me about this again"

## Status

Proposed. Branch `feat/rules`. Extends [0069](0069-owner-brief.md) (the brief and its unused `rule`),
[0074](0074-owner-attention.md) (the card's path, accept all, the digest) and [0045](0045-agent-autonomy-and-attention.md)
(stops that are not announced).

## Context

The owner answers the same kinds of stops again and again, and most did not need them. The briefer already
proposes "a general rule Gaffer could apply next time" with each brief, and nothing uses it. The owner asked for a
self-learning list of rules, readable and editable, written from their answers. Agreed conditions: a rule is
written only when the owner confirms or edits its wording; a hard list no rule can lift; every decision by a rule
says which rule, with a "this was wrong" control; rules for all projects and for one project.

## Decision

- **Data** (migration id 33). `owner_rules`: id (the rule's number, «№N»), `scope` (`global` or a project id),
  `text` (the owner's wording: the condition and what to do, ≤300 characters), `prefer` (the action of the answer it
  came from), `source_task` and `source_at` (null for one written by hand), `enabled`, `uses`, `last_used_at`,
  `wrong`, times. `rule_uses`: one row per decision Gaffer took by a rule (rule, task, core counter, stage, stop
  reason, option label and action, time, `wrong`). `task_briefs.rule_outcome`: what became of the rule the brief of
  a stop named (JSON: rule id, `pending | applying | applied | hard | loop | failed | off`, reason). Times are ms.
- **Writing a rule.** After the owner answers a briefed stop with one of its options (the card or «Принять все
  рекомендации»), the panel shows «Не спрашивать о таком?» with the briefer's proposed `rule` (or «Когда задача
  спрашивает «<question>», выбирать «<option>».») in an editable field, «Все проекты» / «Только <проект>»,
  «Сохранить правило» / «Нет». The card's "⋯" has «Всегда так»: answer with the picked option and open the same line.
  Nothing is saved without «Сохранить правило». No line is offered for an option on the hard list. The line lives in
  a small client store keyed by task, so it outlives the card, which goes once the task moves on. Rules are also
  added, edited, turned off and on, removed and exported with `bb gaffer-bb rules …`, and in the toolbar's «Правила»
  panel. `rules export` and «Экспорт» give one markdown text, global rules first, then each project's.
- **Applying a rule.** The briefer's prompt lists the enabled rules of the task's project (global and its own) with
  their numbers and says: apply one only when the stop plainly matches its condition, never stretch or combine
  rules, when in doubt apply none. Its report may name `appliedRule: { id, option, why ≤160 }`; the tool refuses an
  id it was not given and an option that does not exist, and stores the brief with the outcome `pending`. Then code,
  not the model, decides (`src/rules/decide.ts`) on the observer's pass after the briefer: the rule must still be on
  and the option one of the stage's actions; never an option or a stop on the hard list; at most one decision per
  stop (the outcome moves once from `pending`); and never the same rule twice in a row on the same task with the
  same stage and stop reason (the loop guard: the task's newest `rule_uses` row). Otherwise Gaffer runs the option
  exactly as the card's «Ответить»: `ownerSubmission` over `decisionBriefOf` (both lifted to `src/ui/`), then
  `runSubmission` (lifted out of the card's `submitDecision`) through the board's own RPC handlers (`runAction`,
  `requestChanges`, `investigate`, `questionAnswer`), with the board's `actor` set to Gaffer so their comments say
  "by Gaffer". It records the decision, counts it on the rule, and writes one system comment «Gaffer: решил сам по
  правилу №N «<text>»: <option label>». A refused run is `failed` and the card stays.
- **The hard list** (`src/ui/hard-list.ts`, the one place): actions `approve`, `accept`, `adopt`, `markMerged`,
  `merge`, `mergeRetry`, `epicDone`, `approvePlan`, `approvePlanStart`, `toReview`, `toDone` (accepting or merging
  work, including work whose checks or review failed); `openPr`, `prRetry`, `reworkPr` (pushing to GitHub);
  `raiseBudget`; `cancel`, `revert`, `stop`, `backlog`, `retry`, `rebuild`, `restart`, `toDismissed` (canceling,
  deleting or throwing work away); `plan`, `planGoal`, `replan`, `rewritePlan`, `decompose` (the task's scope or
  contract); and any action the card asks to confirm (`actionNeedsConfirm`) or named or toned like a merge or a drop
  (`flowNeedsConfirm`, even when it takes text). Stops: one the token budget stopped (`budgetStage` or its reason),
  and a goal's (a task with children: its pull request merge is the owner's). The card then shows the muted line
  «Правило №N подходит, но такое Gaffer всегда спрашивает»; the loop guard shows «Правило №N уже применялось и не
  помогло».
- **Quiet.** While the project has an enabled rule and a stop's brief is not written yet or names a rule not decided
  on, the stop is held (`src/engine/rule-hold.ts`): no toast, chime or push, at most 7 minutes (the briefer's 5 and
  a margin), so a stop whose brief never comes is still announced. A stop left to the owner is announced when the
  hold ends, through the same path as a stop Gaffer stopped healing by itself. A stop decided by a rule is never
  announced.
- **"This was wrong".** The task panel shows the task's last decision by a rule as a muted line with «Это было
  неверно»: «Сузить правило» (edit its text), «Отключить правило», «Только отметить». Each counts once per decision
  on the rule's `wrong`; at two the rule is turned off and the owner is told once (the answer of the click and one
  system comment on the task). Then the line points at the card when the task waits again, or offers the stage's
  Stop.
- **Digest.** «Gaffer справился сам» adds «по правилам: N (№…)» from `rule_uses`; the health and notice areas are
  not touched.

## Consequences

- A project with a rule announces each stop only once its brief is written (up to 5 minutes later), or after 7
  minutes at the latest.
- `retry`, `rebuild` and `toReview` are on the hard list (the card asks to confirm the first two; the third skips a
  failed check), so a rule cannot rerun a flaky check by throwing the branch away; `aiRetry`, `evalRetry`,
  `verifyRetry`, `gateRetry`, `wakeNow`, `answer`, `rework` and `investigate` can be decided by a rule.
- The loop guard compares the stage and the core's stop reason as text; a reason that differs in a detail lets the
  rule decide again once.
- The rule's text is all the model sees; how well a rule is matched depends on the briefer. The code check keeps
  a wrong match within the actions the hard list allows.
