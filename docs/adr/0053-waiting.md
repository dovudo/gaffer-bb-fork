# ADR 0053: The wait stage and its waker

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p4`, phase 4 of `docs/plans/autonomy-loop.md`)

## Context

The evaluator (ADR 0052) may say `wait`: a criterion can only be checked later ("the file must say `ok` three
minutes after it was made"). Phase 3 left the task in a stage `waiting` with `waitUntil` and `waitFor` in its data
and only a hand action (`wakeNow`) to get out. Nothing woke it by itself, so the loop stopped where it was meant
to carry on without a person.

## Decision

- **Block `wake`** (`BlockKind.Wake`, `src/effects/wake.ts`, param `stage`). It clears `waitUntil` and `waitFor`,
  tells the builder what to check (`evalNext` = "The wait is over: check <waitFor>, update PROGRESS.md.", the same
  text the wait stored), writes one comment and goes to the stage whose `build` is `fresh`: a NEW builder thread,
  the anchor block, then the usual path through verify, review and the evaluator. The waiting stage lists one
  action of this block (`wakeNow` in both proposed flows); the person's button and the waker call the same effect.
- **The waker** (`src/engine/wake*.ts`, run by the projection pass after the PR self-check, no bb schedules).
  It finds the tasks whose pinned stage has an action of block `wake` (by the spec, never by the stage's name,
  `wakeActionOf`), with no effect running and a `waitUntil` that has passed, and calls that action through the
  normal path (`callUnlocked` under the project's key). Under the key it reads the task again and only goes on
  when the stage, the counter and the passed time still hold: a newer verdict that replaced `waitUntil`, a person's
  cancel or backlog, or another pass that already woke it all end in nothing. After the wake the task is in
  another stage, so a second pass, or a restart, finds nothing to do: once, with no state kept outside the task.
  A `waitUntil` missing or unreadable counts as over, so a task is never left in the stage for ever.
- **Errors are counted as in the PR self-check**: a call that is refused for a reason other than "stale" or "not
  allowed in the stage", or that throws, adds one; a success clears the count; the fifth in a row (`MAX_WAKE_ERRORS`)
  parks the task in `needs_human` with "cannot wake the task: <reason>" (`parkUnchecked`), once. A failed try is
  repeated no sooner than 30 s later, because the passes run every second.
- **The clock** is `engine.wake.now` (the plugin gives `Date.now`; the simulations give the world's). The effects'
  clock for the limits is the optional `Ports.now`.
- **Limits of one wait** (`limitedWait`, `src/evaluator/wait.ts`, applied by the evaluate effect in a durable
  step, so a replay keeps the time): a `waitUntil` that is not in the future when it is recorded becomes now + 1
  minute (the tool refuses it, but time passes between its check and the record); one beyond the project's setting
  `maxWaitHours` (default 24, 1 to 24, project settings like `roundTokenLimit`) becomes now + `maxWaitHours`; each
  adds a comment. The tool still refuses more than 24 hours, so a longer event is reached by several waits.
- **At most 5 waits per task** (`MAX_WAITS`, data `waitCount`, +1 on each wait). Five are allowed, the evaluator's
  sixth `wait` goes to `needs_human` ("Waited 5 times already ..."). `waitCount` is reset with the rest of the
  loop's data (`resetEvaluation`: done, back to the backlog, a person's restart).
- **Not an attention stage**: `waiting` has `attention: false` (ADR 0048); no push, not under "Needs you".
- **Showing it**: board row and task detail carry `waiting: { until, waitFor, count } | null` (only in a stage
  with a wake action and with a `waitUntil`); the card says `Waiting until <time> · <waitFor>` (`waitingLine` in
  `src/ui/wait-text.ts`, the time in the reader's zone). The detail panel's own rendering belongs to the cycle view.

## Alternatives

- A bb schedule per wait: the plugin would depend on bb's scheduler surviving restarts; the engine's pass already
  runs once a second and the wait lives in the task's data.
- Waking by the stage's name: a renamed stage in a stored flow would never wake. The spec says what a stage is for.
- A separate `wake` effect beside `wakeNow`: two buttons that do the same thing.
- Counting a wait as a round: a task that waits several times would run out of rounds without failing once (ADR 0052).

## Consequences

- No migration. `Settings` gains `maxWaitHours` (CLI `--max-wait-hours`, the settings form); old rows read as 24.
- The proposed flows ops.v4 and claude-sol.v8 change in place (they are not applied anywhere yet): `wakeNow` is a
  `wake` block. A project on an older flow has no `wake` action and the waker never touches it.
- The wake is "at or after" the time: the passes run about once a second, so a wake is a second or two late.
