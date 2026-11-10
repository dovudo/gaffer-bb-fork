# ADR 0052: Evaluator loop and drift guard

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p3`, phase 3 of `docs/plans/autonomy-loop.md`)

## Context

A task ended when the builder stopped, and a person then compared the result with the goal. With a contract
(ADR 0050) the comparison can be done by a second agent on another model, and the builder can be sent back until
the contract is met. The danger of such a loop is that agents do "useful" work nobody asked for, never converge, or
spend without limit. The owner's first requirement is that they do not drift.

## Decision

- **Block `evaluate`** (`BlockKind.Evaluate`, `src/effects/evaluate*.ts`; params `done`, `rework`, `human`, `wait?`,
  `plain?`, `reviewers`, `fallback`, `maxRounds` = 6, `author` = "Evaluator", wait limits). A task without a contract
  goes at once to `plain ?? done`: the old behavior, no thread, no comment, no data change.
- **A thread of its own.** Role `evaluator` (`gafferRole` metadata, preset name `evaluator`), candidates from
  `reviewers` (default: the AI review's strong pair), the builder's model skipped, the next one used when a provider
  is down, the thread ends as an error or it gives no verdict after one nudge. If none can run the task goes to
  `needs_human` with every reason; the pipeline never passes a task unchecked. For a git task it reads a detached
  copy of the repository (the AI review's directory, never the builder's checkout), for a task without git the
  plain working directory. The changed files come from the git port (`numstat` against the base), so it works on a
  remote machine. Its tokens count to the task budget; a turn that exhausts the budget is kept as a comment and not applied.
- **Tool `gaffer_verdict`** (`src/evaluator/`, registered by `src/server/evaluator.ts`, granted only to role
  `evaluator` by the plugin's one `agents.configure`). Input: criteria `{id, status, evidence}`, `verdict` done |
  continue | wait | owner, `next`, `waitUntil`, `waitFor`, `question`, `gate`, `drift`, `driftNote`. Only the thread the
  task waits on may answer (table `task_verdicts`, migration id 19: the thread, the round's context, the verdict).
  A report is refused, every problem listed, so the evaluator fixes it in the same thread: a criterion not judged;
  `passed`/`failed` without evidence; `done` while a non-owner criterion is not passed or an owner criterion failed,
  or with any drift; `continue` without a `next` that names the id of a criterion still to do; `wait` without a
  `waitUntil` that is an ISO time with a zone, in the future and at most 24 hours ahead, or without `waitFor`;
  `owner` without a question; drift without a note.
- **Statuses are written by the effect**, through `recordEvaluation` (ADR 0050). The tool only validates (a dry run of
  `applyEvaluation`) and stores the report; the effect records it, so a replay after a restart records it once.
- **Routes.** `done` goes to `done`, or to `human` when `gate` is true or an owner criterion is unconfirmed;
  `continue` to `rework` with the round counted; `wait` to `wait` (data `waitUntil`, `waitFor`; a flow without a `wait`
  stage sends it to a person, "wait is not supported by this flow"); `owner` to `needs_human` with the question.
- **Builder side.** `build` param `fresh: true` starts a new thread each round; its seed opens with the anchor
  (`anchorBlock`, built by code from the contract), then the round rules, then a "This round" section with the
  criteria still to do by id, the evaluator's `next`, and the order to read `PROGRESS.md` and `DECISIONS.md` first.
  The rules (`src/prompt/autonomy.ts`) keep the plan's wording of the narrow-round rule and the never-poll rule;
  `PROGRESS.md` has the sections Done, Evidence, Not done, Next, Waiting for, Needs owner and Ideas (not done), and
  a round line `Round N: working on c2, c5`. The builder never declares the task finished.
- **Drift and progress guard, in code (`src/evaluator/decide.ts`).**
  - Data `evalRound`, `evalNext`, `evalProgress`, `evalStalled`, `evalMajorDrift` (and `evalPivoted`, `evalCut`,
    `waitUntil`, `waitFor`) are reset when the task reaches done, returns to the backlog, or is restarted by a person
    (`claim`, `workdir`, `retry`, `rebuild`, request changes); a task that never ran the loop gets no data change.
  - Minor drift: `next` is prefixed by the code with "Revert these unrelated changes: <note>. Then: ...". Major drift:
    the round is not credited as progress and counts as one that moved nothing; the second major drift in a row goes
    to `needs_human` with the note and the criteria not passed. Any drift forbids `done`.
  - A round "moved nothing" when it passed no more criteria than the contract had before it and left the same
    criteria open. The first such round: the tool demands that `next` starts with "Different approach required: the
    previous approach did not move <id>. Try: ...". The second in a row: `needs_human` "stalled" with the last
    instructions. Progress resets the counters.
  - `maxRounds` used up (a `continue` in the last round): `needs_human` "rounds exhausted" listing the criteria not
    passed. Precedence: major twice, stalled, exhausted.
  - Round token slice: a third of the task's limit (`tokenLimit` or `tokenBudget`), else the project setting
    `roundTokenLimit` (default 3 000 000). A fresh round is a new thread, so the slice is that thread's total. At the
    idle event, or on the sweep for a thread still running, an over-slice round is marked (`evalCut`), the thread is
    stopped and the stage completed; the evaluator still judges it and is told. Only a stage whose build is `fresh`
    has a slice.
- **Flows** (new files, older untouched): `flows-proposed/ops.v4.flow.json` (working -> evaluating -> working |
  waiting | check | done | needs_human) and `claude-sol.v8.flow.json` (verifying -> ai_review -> evaluating -> building
  | waiting | approval -> review/pr | needs_human). `evaluating` and `waiting` carry `attention: false`: they are
  machine stages (ADR 0048). `waiting` has only the hand actions (`wakeNow`, `backlog`, `toHuman`, `cancel`); its
  waker is phase 4. In ops.v4 a task without a contract goes to `check` (`plain`), as in ops.v3.

## Alternatives

- Keep the verdict in memory of the plugin: lost on a restart in the middle of an evaluation. A row in the database survives it.
- Let the evaluator write statuses from the tool: it would put the only writer of statuses outside the code that
  `boundary.test.ts` watches, and a replay could not tell whether the report was applied.
- Demand a different approach only when the stall is already certain: then the forced round could never happen
  before the stop.
- Count a wait as a round: a task that waits several times would run out of rounds without failing once.

## Consequences

- A round costs a builder thread, a verify, an AI review and an evaluator thread; the limits (6 rounds, round slice,
  the task budget) are on by default in the new flows.
- Migration id 19 and `Store` gain `armVerdict`, `getVerdictData`, `saveVerdictBody`, `clearVerdict`; `PortStore`
  gains these and `saveContractData`. Merges with other branches that add a migration need a renumbering by order.
- The evaluator is trusted only as far as its evidence: the tool cannot check that the evidence is true. The prompt
  (`src/prompt/evaluator.ts`) keeps the plan's rules; weakening them is a change to this ADR.
- A project moved to the new flows opts in; pinned tasks and older versions behave as before.
