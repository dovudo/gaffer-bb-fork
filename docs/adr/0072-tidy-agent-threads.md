# ADR 0072: Gaffer keeps bb's sidebar to the work in progress

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `fix/tidy`). Builds on ADR 0069 (the briefer archives its own
threads) and ADR 0061 (stage visits).

## Context

Every thread Gaffer starts was a visible bb thread and stayed one. On 2026-11-20 the owner had 347 visible threads:
99 "AI review …", 76 "Evaluate …", 92 builder threads ("TP-10 · title"), plus "Brief …" and "Plan … r1", grouped by
environment in the sidebar ("gaffer/tp-22"). The owner could not find their own threads. bb has hidden threads
(`visibility: "hidden"` on `threads.spawn`) and archive / unarchive. A hidden thread, archived or not, still opens
from its link (`/threads/<id>`, checked live), so the task panel's "Thread ↗" and thread list keep working.

## Decision

- **Setting.** Project setting `threads` (`settings set --threads tidy|keep`, the settings form): `tidy`, the
  default, does what follows; `keep` starts every thread visible and archives nothing, as before.
- **Hidden service threads.** The AI reviewer, the evaluator, the planner, the investigator, the briefer and the
  triage analyst start with `visibility: "hidden"` (`SpawnInput.hidden`, `serviceHidden`; the briefer and the
  analyst read the setting of the project they run under). The builder and the interviewer stay visible: the owner
  follows and talks to them. The briefer still archives its thread when the brief is done (ADR 0069).
- **Archive on close.** The projection pass tells `src/tidy/` each task, whether it is done or canceled and its
  builder thread. Once a task has been closed for 10 minutes (from its open stage visit, else from when the pass
  first saw it closed), the threads attached to it that Gaffer started are archived; a reference (`imported`) or an
  owner-attached (`attached`) thread is never touched. `task_threads.tidied_at` (migration id 30) records each one,
  so a thread is archived once, at most 20 per pass, and a failed archive is given up after 3 tries.
- **Backfill.** On engine start the same pass finds the tasks that are already done or canceled: their stage visit
  is old, so their threads are archived over the first passes, once.
- **Reopen.** A task that is open again (or open when the engine starts) gets its builder thread unarchived if
  Gaffer archived it; `tidied_at` is cleared so it is archived again when the task closes again.

## Consequences

- The sidebar holds the builders of open tasks and the owner's own threads. Service threads are reachable from the
  task panel only; bb's thread list shows them with `--include-hidden`.
- An archived builder thread takes no messages: a rework of a closed task that the reopen did not unarchive in time
  starts a new builder thread, as for any archived thread.
- Triage analyst threads are hidden but not archived: they belong to no task.
