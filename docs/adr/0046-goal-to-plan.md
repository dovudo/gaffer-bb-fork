# ADR 0046: Goal to plan to confirmed tasks

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/planner`, see FORK.md)

## Context

A person wants to write the goal and the architecture, not the task list. Gaffer started from a ready task, so the
plan was made by hand. A strong model can draft the plan; a person must check it before anything is built, and the
tasks must run in dependency order (ADR 0043).

## Decision

A goal is an epic: a task with a plan record (`epic_plans`, JSON owned by `src/plan/`) whose children are the planned
tasks (`parentTaskId`). Everything runs through the flow spec, like the AI review (ADR 0039):

- **Stages and blocks** (proposal `flows-proposed/planner.flow.json`, three new blocks). `backlog` →
  `decompose` (goto) → `planning` (onEnter block `plan`) → `plan_review` (a person) → `approvePlan` /
  `approvePlanStart` (block `approvePlan`, `start` false/true) → `epic` → `epicDone` → `done`. `rewritePlan` (block
  `rewritePlan`) sends it back to `planning`; it is a "needs a change request" action, so the comment is required.
  `needs_human` gets `replan`. A project whose flow lacks these gets a clear refusal when a goal is created
  (`createGoal`, `src/engine/goal.ts`); nothing is created.
- **Entry.** Board button "Новая цель" (project required; a picker on "Все проекты", RPC `planCreate` refuses `all`)
  and `bb gaffer-bb plan --project P (--goal | --goal-file) [--notes | --notes-file]`; `plan-show <key>` prints the plan.
- **Planner.** The `plan` effect picks the first available model of the setting `plannerModels` (default
  `claude-code/claude-opus-5-5`, then `codex/gpt-6.1-sol`) with `pickModel` from the import (ADR 0041), spawns one
  thread on the project's machine and waits for it to go idle (the AI review's wait). None available: the goal parks in
  `needs_human` with the reason and no thread is started.
- **How the plan is handed over: a tool, not a file.** The SDK allows it: `bb.agents.registerTool` registers
  `gaffer_propose_plan`, `bb.agents.configure` lists it only for a thread whose seeded `pluginMetadata`
  (`threads.spawn({ pluginMetadata })`) says `gafferRole: "planner"`; every other thread gets no tool. Plugin metadata
  can be written by anyone, so the tool also checks the store: the thread must be the one the goal's record waits on
  and the goal must still be planning. The `plan.json` fallback is not built.
- **Validation** is strict and happens in the tool (`validatePlan`): zod shape (non-empty acceptance criteria, `flow` is
  `код` or `операции без git`), unique refs, dependencies only on existing refs, no self dependency, no cycle, at most
  `plannerMaxTasks` tasks (default 15). Every problem is listed in the tool's answer so the planner fixes it in the same
  thread; the last valid draft is kept. If the planner stops without a valid draft, the effect asks once more in the same
  thread; a second miss is `needs_human` with the reason ("one more request, then a person"). The draft is
  also checked again nowhere else: only the tool writes it.
- **Read only.** bb has no read-only permission mode (`accept-edits | auto | full`). The planner therefore works in its own
  detached checkout `<worktreeRoot>/<KEY>.plan` (an empty directory for a project without a repository), removed
  afterwards, and the prompt forbids writes. It can still run commands on that machine; this is a prompt-level limit.
- **Review.** `plan_review` is "Нужно вам" (`needsYou` knows the stage). The panel shows the summary and tasks indented by
  depth with dependencies and criteria; title and description are editable, a task can be removed. Removing a task that
  others depend on is refused by default and offered as "Убрать и переподключить": the dependents receive the removed
  task's own dependencies, nothing is lost silently. Edits only change the draft and only while it waits for review.
- **Approval** (`approvePlan` effect) is replay-safe: it locks the plan, creates each child through
  `createPlanChild` (one transaction links the plan item to its task, so a replay finds it), adds the edges, and with
  `start` marks the children `autostart`. Nothing is launched by the effect; the scheduler of ADR 0043 does it. A second
  click is refused by the stage, or preempts the same idempotent effect.
- **Rewrite** starts a new planner thread with the rejected plan and the comment (`Round N` section of the seed prompt).
- A goal never starts as a task (`launchRefusal`), and it closes by itself (`epicDone`) when all its non-canceled
  tasks are done.
- **Seed prompt** (`src/plan/prompt.ts`): vertical slices, each task verifiable, minimal dependencies, explicit
  acceptance criteria, no speculative tasks, one session per task, the goal's language.

## Consequences

- The tool and `configure` replace the default skill selection of the plugin: `configure` returns the `gaffer-bb` skill
  for ordinary threads to keep it. Whether the host treated "no configure" the same way is not verified live.
- Migrations 12-15 (ADR 0043 tables included) are appended; another branch appending migrations must be reordered by
  the coordinator.
- Plans live in SQLite, not in the core task data, so the plan survives a core database reset only as far as the store does.
- Crash between a step's work and its stored result can repeat the work. Children are idempotent; the planner spawn is
  not (the same limit as `build` and `aiReview`).
