# ADR 0087: A lost link waits for the machine

## Status

Proposed. Branch `fix/outage`.

## Context

When the project's machine (build-server) was overloaded, its link to the bb server dropped about ten times an hour.
Every drop during a check or a claim parked the task in `needs_human` ("verify did not run: … Host is not
connected", "claim failed: …"). The outage retry (`src/engine/outage.ts`) repeated it 2 minutes later, 3 times per
plugin start, and each park made a new owner brief and a push with the same recommendation. A parked task left its
`maxRunning` slot, so the queue started another one, and the retry brought the first back on top of it.

## Decision

- **The effect waits in its stage.** The `verify`, `claim` and `workdir` blocks no longer park a step whose whole
  failure is a lost host call (`linkLost`: `stepUnreachable` or `checkUnreachable`, the `machine <id>: <error>`
  text of `src/remote/client.ts`, timeouts of a host call included). They return `machineWait` in data and no
  `goto` (`waitForMachine`, `src/effects/machine-wait.ts`): the task stays in `verifying`/`claiming`, nothing is
  counted as an attempt, no comment is written. The wait is `{hostId, since, lastAt, tries, nextAt, why, visit,
  told}`; `since` is kept across the tries of one stage visit (`visit` = core `enteredAt`), a task moved out of the
  stage starts anew.
- **The engine resumes it.** The machine watcher (`src/engine/machine-watch.ts`, on the projection pass after the
  outage retry) takes each task with an active wait and no running effect:
  - it writes the one comment that opens the outage, once (`told` is written first, under the project's key);
  - while bb says the machine is disconnected it calls nothing (no host call, no effect);
  - when bb says connected (or cannot say) and `nextAt` has passed, it calls the internal `enter` effect, fenced on
    the counter with a request id, so the stage's effect runs again as a new launch with fresh durable steps;
  - backoff between tries of one outage: at once, then 1, 2, 4, 8, then every 15 minutes;
  - after the limit it parks the task in `needs_human` once, through the internal `block` effect (as `parkFailed`),
    with a plain Russian reason the outage retry does not read as an outage, and clears the wait. It gives up only
    when the machine is still away, or a try made after the limit lost the link again.
- **The run that gets through closes the outage** (`machineAware`, `src/effects/machine-aware.ts`): any outcome but
  another wait writes one durable line «сервер build-server вернулся через 23 мин, продолжаю» and clears the wait. A
  real test failure is an attempt as before.
- **Older parks** (`verify did not run: …`, `claim failed: …`, `workdir failed: …` with a lost host call) found in
  `needs_human` are taken over as a wait from their park time (the open stage visit), already told; the new internal
  effect `machineResume` sends them back to the stage whose `onEnter` runs that block. The outage retry leaves them
  and every task with a wait alone, and the projection keeps them quiet (no toast, push or brief) until given up.
- `enter` and `machineResume` are allowed in every stage (`unionStages`), like the other internal effects.
- **Machine status** from `bb.sdk.hosts.list()` (`status`, `name`), cached 10 s (`src/machines/`), wired as
  `Engine.machines` and `Ports.machines.name`. Absent: machines count as connected under their ids.
- **Setting** `machineWaitHours` (plugin setting, default 2, 0.25 to 48).
- **What the owner sees:** the card and the task panel show one line «ждёт сервер build-server, 12 мин»
  (`machineLine`), the health strip counts the task as parked on the link, the task stays in Working and keeps its
  `maxRunning` slot (its stage is still a running stage, ADR 0059).
- No migration: the wait lives in the core task's data.

## Alternatives

- Retrying a lost host call inside the remote exec: not every git step is safe to repeat (commit), and a long outage
  would hold an effect open for hours.
- Keeping the park in `needs_human` with more retries: the task leaves its slot and the owner still sees it.
- A comment per retry: what the owner complained about.

## Consequences

- A timed-out host call while bb says the machine is connected is retried with the same backoff and goes to a
  person only after the limit; before, it was parked at once with 3 retries.
- The wait is in data: a restart loses nothing, a second pass starts nothing twice (counter fence and request id).
- Build, merge, AI review, PR and custom effects still park on a lost link as before.
