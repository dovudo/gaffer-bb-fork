# ADR 0086: A watchdog for running tasks that hang

## Status

Proposed. Branch `feat/watchdog`. Builds on the sweep and the ask channel ([0045](0045-agent-autonomy-and-attention.md)),
stage roles from the spec ([0048](0048-exits-pr-watch-stage-roles.md)), what counts as running ([0059](0059-queue-and-wip-limit.md))
and the stage visits ([0061](0061-flow-metrics.md)).

## Context

Tasks sometimes hang in a working stage: the builder thread stays `active` but writes nothing, the thread failed or was
deleted while its event was lost, an effect never ends, or a machine stage has nothing running at all. The sweep only
catches a builder waiting on an interaction, a round over its slice and an idle builder seen twice; `parkFailed` only an
effect that threw. Nobody notices the rest until the owner looks.

## Decision

- **Which tasks.** A task in a stage where `runningStage` holds under its pin (an effect of its own, or a stop-only
  stage; never a person's stage, a timed wait, backlog, the queue, done or canceled), with no question on its way, in a
  project whose setting `watchdog` is `on` (default; `settings set --watchdog off`, also in the settings form).
- **Stuck.** The last sign of life is older than the plugin setting `stuckAfterHours` (default 4). Signs: entering the
  stage (the open stage visit), the core counter moving while the plugin watched, the watchdog's own nudge in this visit,
  the builder thread's newest event (`threads.events.list`, newest first, limit 1: its `createdAt`). bb's thread
  `updatedAt` is not used: it moves on status and metadata changes only, not while a turn streams.
- **When.** On the projection pass, through the plugin's observer, at most every `stuckCheckMinutes` (default 60); the
  first look is one interval after the plugin starts.
- **One nudge per stage visit.**
  - A builder thread that is there but silent gets one message (English, like the builder prompts): "Gaffer: there has
    been no progress on this task for N h. Continue the work, or write here what is blocking you." It goes through
    `threads.send` (`steer-if-active`).
  - A builder thread in `error`, deleted or archived goes to the handler of bb's `thread.failed` event: the stage
    completes and the checks decide, as when the event arrives. A thread bb cannot read is never taken for gone.
  - A builder that waits on an interaction is left to the ask path (0045).
  - A running effect, or a stage with nothing running and no builder thread, gets only a comment: nothing is safe to
    send or repeat there.
  - The mark is `data.stuckNudge = { visit: <core enteredAt>, at }`, written after the nudge. The core's `update` changes
    data only (the counter does not move), so it fences no other call; a later visit has another `enteredAt`, so an old
    mark is ignored. A restart keeps the mark: no second nudge.
- **Park.** Stuck again (no sign of life for `stuckAfterHours` after the nudge): the internal `block` with a plain
  Russian reason «Задача зависла: … Посмотрите поток агента и решите: продолжить, перезапустить или отменить.», under the
  project key, fenced on the counter (`requestId watchdog:<task>:<counter>`); a refused call restores the old reason.
  `block` is allowed in every stage and the core's call replaces a running effect (it cancels the workflow the task
  stood on), so a hanging effect is stopped by the park.
- **Visibility.** A system comment on each nudge and park; the park reason on the card; the push only on the park,
  through the usual needs_human announce. No card line of its own yet.

## Alternatives

- A timer of its own: the projection pass already reads every task each few seconds; a second loop would duplicate it.
- A plugin table for the mark: not needed, since the core's `update` does not fence calls.
- Thread `updatedAt` or the token total as the sign of life: `updatedAt` does not move during a turn, and the tokens
  would need a remembered total and time per thread.

## Consequences

- A build that legitimately runs a silent command for more than 4 h gets one message; only another 4 h of silence after
  it parks the task.
- The moved-counter sign lives in memory: right after a restart a task whose counter moved recently inside the same
  visit may be nudged early (one message or comment, never a park).
- The decision card reads the park reason as a question, because the stage offers `answer`; answering sends the
  builder on with the owner's words.
