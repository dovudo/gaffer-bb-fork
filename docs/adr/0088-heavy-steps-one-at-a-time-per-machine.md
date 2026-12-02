# ADR 0088: Heavy steps run one at a time per machine

## Status

Proposed. Branch `fix/outage`.

## Context

Three verify runs (tsc and vitest with three workers each) ran on build-server at once although the project's
`maxRunning` was 2: the outage retry and the owner's «Run the checks again» do not go through the queue, and a task
parked in `needs_human` leaves its slot, so the queue starts another one before the retry brings the first back.
The load made the machine drop its link more often.

## Decision

- **A lock per machine** (`src/machine-lock/`, in memory, first come first served). The verify checks (each
  `verify <name>` step) and the claim's install step take it inside their durable step's work (`heavy`,
  `src/effects/heavy.ts`), so a replayed step that already ran takes nothing. Key: the project's `machineId`, or
  `local`. A second task waits in its stage with its effect running; an abort (stop, cancel, a newer call) takes it
  out of the line.
- **Everything that runs a check goes through it**: the stage's own run, the machine watcher's re-run (ADR 0087),
  the outage retry, and the owner's «Run the checks again», which stays the owner's override of `maxRunning`
  (ADR 0059) but waits for the machine like any other run.
- **What the owner sees**: the waiting task's card and panel say «ждёт очереди на проверку: идёт TP-33» (or «ждёт
  очереди на машине: идёт установка TP-33»), from `BoardPorts.locks` (`machineLine`, the same field as ADR 0087).
- **A retry counts against `maxRunning`**: the outage retry (`watchOutages`) and the machine watcher's return of an
  older park from `needs_human` (ADR 0087) only run while the project has a free slot (`slotFree`,
  `src/engine/slot.ts`: running stages of the project read fresh, the queue's starts of this pass included). A
  retry that waits is not counted as one of the three. A wait for the machine in its stage keeps its slot.
- The engine's other effects (build, AI review, custom scripts) do not take the lock.

## Alternatives

- The core's effect `limit`/`group` (a DBOS queue per effect group): one limit across all projects and machines, and
  no way to show who waits for whom.
- Counting a parked task as running: the owner's stops would hold slots.

## Consequences

- A restart forgets the line; the replayed effects take the lock again in any order. The detached runner (ADR 0089)
  refuses to start a second live check on the machine, which covers that window.
- A slow check holds the other projects' checks on the same machine; the check timeout (15 minutes) bounds it.
- `maxRunning` 0 (a manual queue) or an engine without the queue puts no limit on the retries, as before.
