# ADR 0078: Tasks of one goal that change the same files do not run side by side

## Status

Proposed. Branch `feat/final`. Extends [0046](0046-goal-to-plan.md) (the planner and its plan) and
[0059](0059-queue-and-wip-limit.md)/[0065](0065-released-dependents-join-the-queue.md) (the queue).

## Context

Two tasks of one goal (TP-6 and TP-10) ran in parallel, both changed `scripts/mail-driver-eval-runner.ts` and the
replay fixtures, and stopped on merge conflicts with each other five times in a week. Each conflict costs a
builder round, a full verify, an AI review and an evaluation. The planner keeps dependencies minimal on purpose and
had no way to know the two would collide.

## Decision

- **The plan names areas.** Each planned task has `touches`: 1-12 path prefixes or globs, or the string
  `"unknown"`. The plan tool requires it; a stored plan from before this ADR has none (read as unknown). The
  planner prompt tells it that two tasks whose areas overlap must not be parallel: it chains them (the later one
  depends on the earlier) and says so in the summary. The plan tool refuses a plan with two overlapping tasks that
  no dependency path connects, naming both. The plan view shows the areas as a muted line.
- **Overlap.** A plain path covers itself and what is under it (`src/a` covers `src/a/b.ts`, not `src/ab.ts`); a
  glob covers what starts with its literal part before the first wildcard; two globs overlap when one literal part
  starts the other. Conservative on purpose: a false hold costs a wait, a missed one costs a conflict round.
- **Data** (migration id 34). `task_files`: `task_id`, `touches` (JSON array, null = unknown), `changed` (JSON array
  of the files the task changed when it merged, null until then). Plan approval writes `touches`.
- **The guard.** When a task of a goal is about to start (from the queue, or released by its dependencies with the
  queue off), and another task of the same goal is started and not merged (its start accepted, a machine stage, or
  `review`/`merging`) with overlapping `touches`, it waits: the queue shows «ждёт TP-6: меняют одни и те же файлы»;
  within one queue pass only the first of two overlapping queued tasks starts. A task with unknown `touches` is not
  held. Parked tasks (`needs_human`) do not hold others.
- **Conflicts name the task.** After a local merge Gaffer records the files the task changed (`git diff --numstat`
  between the base before and after the fast-forward). A later merge conflict of a task of the same goal names the
  tasks whose recorded files are among the conflicting ones: `merge conflict in: a.ts (changed by TP-6 of the same
  goal)`; the conflict comment and the builder's resolve round carry the same line.

## Consequences

- Tasks added to a goal by hand have no `touches` and are never held; only the conflict naming helps them.
- Changes merged through a pull request (delivery `pr`) are not recorded, so their conflicts name no task.
- The guard reads the areas the planner guessed, not the real diff; a wrong guess either holds a task for nothing
  or misses a collision.
