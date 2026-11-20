# ADR 0069: A separate briefer writes the decision card for the owner

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/briefer`). Builds on ADR 0067 (decision card), 0068 (options
on owner questions), 0066 and the outage retries (`selfHealing`), 0052 (the evaluator's tool and refusals).

## Context

The decision card's text comes from the working agent itself: its `ask` question, the stop reason, the evaluator's
note. It is written from inside the work. Live TPOPS-8 asked "Куда встраивать T5: в существующий TRA-413 mail_triage
(decision rc_import → …) или делать отдельный routeClassifiedEmailInternal …?"; the owner, who did not work on the
task, could not tell what was asked, what the goal was or what each answer led to. Older questions have no options,
engine stops read as a template, and the goal is not shown. The owner's Hermes plugin solves the same problem well
with a separate reader (`lib/review.ts`): a clean context, read-only checks of the real state, a strict report with
owner-facing fields apart from the message for the agent, options with a default, the usual stall reasons, and a
refused report sent back to be fixed.

## Decision

- **Trigger.** The projection pass tells the briefer (`src/briefer/`, driven from `pluginObserver`) every task
  with its core counter, whether its stage calls for a person (`StageRoles.attention`, the Needs you lane), whether
  Gaffer heals the stop by itself (`selfHealing`: outage retries left, a conflict being resolved) and whether an
  effect runs. A settled attention stop that is not self-healing and has no brief at that counter gets one: a
  queued row. One brief per stop (task + counter); "Разобрать заново" (RPC `briefAgain`) queues it again and stops
  a briefer still writing it. A queued brief the stop no longer wants is given up. A new counter is not always a
  new stop: `flow migrate` re-pins a task that did not move and bumps its counter. The pass also tells the briefer
  the stage and the stop reason (core data `reason`); with the task's open owner question ids they make the
  stop's key, stored with the brief (`task_briefs.stop`, migration id 29). A ready brief whose key is the same
  under a new counter is carried over to it (`carryBrief`), not written again; a different stage, reason or set of
  open questions is a new stop and gets a new brief. A row older than migration 29 has no key and is written again
  once.
- **Runs.** At most 2 briefers run at a time; each has 5 minutes. A thread that goes idle without a brief is
  nudged once, then given up; an error, a deleted thread, a missing machine, an unlinked project or a timeout give
  the brief up too. A failed brief leaves today's card as it is, with a line that says why (`BriefView.error`, the
  stored error) and «Разобрать заново»; today's card offers «Разобрать заново» whenever no brief is being written.
- **Done threads leave the sidebar.** Once a brief is ready or given up, its thread is archived in bb (a given-up
  one stopped first), as is the briefer of an earlier stop or of "Разобрать заново"; a failed archive is tried again
  twice, 10 s apart. Without it every stop left a "Brief OC-7" thread under the owner's bb projects.
- **A card with a triage proposal** gets no brief: the proposal is its decision (ADR 0063). Its question line on
  the board and in the list names the proposal ("Взять в работу? <summary>").
- **The briefer** is a bb thread with role `briefer`, model `claude-code/claude-sonnet-5-5` with
  `claude-code/claude-opus-5-5` as the fallback (the first one bb's catalog offers, a failed start tries the next),
  reasoning `medium`, on the project's machine, in the task's working directory (else the project's repository
  path, else the linked bb project's source path: a goal in plan review has no worktree). It is told to read only; bb has no read-only permission mode, so this is the prompt's rule, as in Hermes.
  It is not attached to the task: an attached live thread would take the owner's comments (`steerAgent`) and
  count against the task's budget.
- **Input** (`gatherBrief`, from the panel's own detail): title, description, contract (goal, criteria with status
  and evidence), the stop reason, the stage and its actions with the card's Russian words (`decision-words.ts`)
  and whether each takes text, the newest 12 comments (trimmed), the owner's answered and open questions with their
  options, how long it has waited (the open stage visit), the worker thread id and its last message.
- **Output.** The tool `gaffer_brief` (granted only to the briefer by `configure`) takes `goal` ≤160, `now` ≤240,
  `question` ≤140, 2-3 `options` {`label` ≤60, `outcome` ≤140, `action` (an action id of the stage), `message`
  (required for an action that takes text, empty otherwise)}, `recommended` (0-based), `why` ≤160, `verified`
  ≤300, `details` ≤1200, `stale` + `staleReason` ≤160 (then the recommended option closes or re-plans), and an
  optional `rule` ≤200. Owner-facing fields are Russian; `goal`, `now`, `question`, labels, outcomes, `why` and
  `staleReason` hold no paths, file names, identifiers, backticks, outside ticket ids, commit hashes, command flags
  or dev jargon (Latin or russified), and a key of the same board only with a few words about it
  (`src/briefer/plain*.ts`). Every problem is listed at once; two refusals are answered, the third gives up.
- **Storage.** Migration id 25 adds `task_briefs`, one row per task (the last stop): counter, state
  (queued, running, ready, failed), thread, model, the tool's context, refusals, the brief JSON, the rule, the
  error, since when the task waits. The board mark includes it, so open panels reload when a brief lands.
- **Shown.** The task detail gets `brief` (state, since, the brief) only for the current counter; the board row
  gets `briefQuestion`, which the Needs you card's "❓" line prefers. The decision card with a ready brief shows,
  and nothing else above the fold: the header and the wait, «Цель», «Сейчас», a muted «Похоже, задача устарела:
  …» line when stale, the question, the options with their outcomes (the recommended one picked, marked and with its
  `why` muted), «Свой ответ…» when today's card takes text, [Ответить] [Позже] and "⋯" (show or edit the message
  to the agent, «Разобрать заново», every action of the stage), then folded «Что проверено» and «Технические
  детали» (with the rule). Ответить runs the option's action with its message; with an open owner question and an
  action that answers it (`answer`, or the `rework` today's card runs after an answer) the message is the question's
  answer, as today. While a brief is made, today's card shows «Готовлю разбор…».

## Consequences

- Every settled stop under Needs you costs one short Sonnet thread; on the first start of the plugin every task
  already waiting gets one, two at a time.
- The rule is stored but nothing applies it yet.
- The briefer's tokens are not counted against the task's budget.
- Branches that add a migration need renumbering when merged (`feat/tr` also wants the next id).
