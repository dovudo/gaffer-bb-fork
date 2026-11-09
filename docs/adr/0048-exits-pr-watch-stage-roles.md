# ADR 0048: Exits from every working stage, the PR self-check, stage roles from the spec

## Status

Proposed. Fixes the findings of the audit of the fourth wave (`FORK.md`, "Пятая волна").

## Context

The audit found tasks that could stall silently (an effect threw, the stage had no action, the UI never read `lastError`), a merged pull request that nobody noticed, an `ops` flow without the safety net and the push, and a "read only" planner that was read only by its prompt.

## Decision

- **Every stage that starts an effect has a way out for a person**: `cancel` and a route to `needs_human` or `review` (flows `claude-sol.v6`, `ops.v2`; a test walks all stages with an `onEnter`).
- **A thrown effect is visible and parked.** The board row and the details carry `effectError {effect, message}`. The projection parks a task whose `lastError` is current (an error of the stage's own `onEnter`, or of an action run after the stage was entered, with nothing running) in `needs_human` through the internal `block` effect, once per error. The error counts as "needs you" until then.
- **Leaving `needs_human` forgets a budget stop** (`budgetStage`); a new start (`claim`, `retry`, `rebuild`) too.
- **The PR is watched by the engine** on the passes it already makes (no schedules): for a task whose pinned stage lists a `checkPr` action, at most once per `prPollSeconds` (60; 0 = off), at most 5 tasks per pass, oldest first. An open PR writes nothing. A merged or closed PR runs the stage's own action. Errors of `gh` or the network are counted per task and park it once after `prPollMaxErrors` (5) in a row.
- **Stage roles come from the task's pinned spec**, not from stage names (`src/spec/roles.ts`): the stage whose `onEnter` is `build` is where the builder works; a stage waits for a person when it is `needs_human` or lists an `approve`, `rework`, `answer`, `approvePlan`, `rewritePlan` or `checkPr` action, or carries `attention: true` (which overrides the inference). The safety net for a silent question, the notifications, `attentionOf`, the sidebar counter and `needsYou` read the roles from one place.
- **The planner works in an isolated clone**, not a worktree that shares `.git`: `git clone --no-checkout --no-hardlinks --template=`, no remote, hooks path emptied, credential helper and ssh command neutralised, checked out at the base commit; the thread sees only the clone. It is not a sandbox: bb has no read-only mode and no per-thread environment, so an agent that learns a URL by other means can still push. Removal is limited to `<worktreeRoot>/<name>.plan`, one level below the root.
- **Test fakes are not softer than the core**: `fakeContext` rejects a step name used twice in one run and passes results through JSON; a rerun is explicit (`context.rerun()`).

## Consequences

- After deploying, the first projection pass parks tasks that were already stuck with an error, and notifies.
- `KANBAN_SPEC` is unchanged (characterization tests rest on it); without a pinned flow `merging` has no buttons, the parking covers it.
- A merged PR on a project without `gh` on its machine is not noticed: after five failed checks the task goes to a person.
- Counters of failed checks live in memory: after a restart five more failures are needed.
