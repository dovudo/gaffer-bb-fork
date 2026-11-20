# ADR 0079: A weekly look at the backlog for stale tasks

## Status

Proposed. Branch `feat/final`. Reuses the briefer's thread pattern ([0069](0069-owner-brief.md)), the Inbox of
[0073](0073-sync-boards-linear-inbox.md) and the digest of [0074](0074-owner-attention.md).

## Context

18-20 tasks sit in the backlog, some for three weeks. When the briefer looked at two parked tasks it found both
overtaken by work merged elsewhere. Nobody looks at the backlog, and the owner does not want tasks closed behind
their back.

## Decision

- **When.** Plugin setting `backlogReview`: `weekly` (default) or `off`. Weekly runs on the first engine pass 7
  days after the last start (or on the first pass ever); day and time are not configurable. «Проверить бэклог» in
  the Backlog header (list and board) starts one now, also when the setting is off; one review runs at a time. The
  last start is kept in the plugin's KV (`backlog-review-last`).
- **What is looked at.** Per project that is not archived and not the Hermes project: backlog tasks older than 7
  days, not kept by the owner in the last 30 days and not already waiting on the card; the oldest 30.
- **The agent.** One hidden thread per such project, the briefer's models and preset shape (role and preset
  `backlog-review`, the project's repository and machine, `auto` permissions, told to read only). It is told each
  task's key, title, first lines of its description, age, labels and linked Linear state, and hands over one
  report through `gaffer_backlog_review`, the only tool `configure` grants it: per task `verdict` (`keep` |
  `stale` | `duplicate` | `done-elsewhere` | `unclear`), `why` (≤160, the briefer's plain-language check), `evidence`
  (≤300, technical), `duplicateOf` (a key of the board) for a duplicate. Every task must get one verdict. A refused
  report is answered with its problems twice; the third refusal, 20 minutes without a report, or an idle thread
  after one nudge gives the review up. A finished thread is stopped and archived.
- **Data** (migration id 35). `backlog_reviews` (project, state, the task ids given, thread, model, times,
  refusals, error) and `backlog_flags` (one row per task not kept: verdict, why, evidence, duplicate, `open` |
  `closed` | `kept`, `kept_until`).
- **The card.** One card in «Входящие»: «Бэклог: N задач выглядят устаревшими», each open flag of a task still in
  the backlog with its why, the evidence folded, «Закрыть» and «Оставить», and «Закрыть все отмеченные» (with a
  confirmation). «Закрыть» runs the task's own cancel action and comments «Закрыта по проверке бэклога от <date>:
  <why>»; «Оставить» marks it kept for 30 days. Nothing is closed without the owner's click. A review that gave up
  shows a muted line with its project.
- **The digest** says «Бэклог: N задач выглядят устаревшими — во «Входящих»» when the period's review flagged
  tasks that still wait.

## Consequences

- The first pass after deploy starts a review of every project with old backlog tasks (one agent thread each).
- A task cancelled elsewhere or moved out of the backlog drops off the card; its flag stays in the table.
- A `keep` verdict holds nothing off: such a task is looked at again next week.
