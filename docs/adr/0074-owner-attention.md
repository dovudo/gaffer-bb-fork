# ADR 0074: The owner's answer is the bottleneck: a push that asks, accept all, a daily digest, reminders

## Status

Proposed. Branch `feat/attention`. Extends [0045](0045-agent-autonomy-and-attention.md) (push notifications),
[0069](0069-owner-brief.md) (the brief) and [0071](0071-hermes-in-gaffer.md) (Hermes cards). The panel of
«Принять все рекомендации» (ticks, «Изменить ▾», «Нужно посмотреть самому») is superseded by
[0091](0091-accept-all-asks-once-and-guards.md); the push, the digest and the reminders stand.

## Context

In one week of the live board, 60 stops waited for the owner, a card waited about 10 hours on average, and the owner
acted 23 times. The owner works mostly away from the board (phone), finds the task panel heavy, and likes the brief:
one question, 2-3 options, one recommended. The push said only "<KEY> is waiting for you: needs a decision".

## Decision

- **The push asks.** Title "<KEY>: <question>", body "Рекомендую: <recommended option>. <first sentence of now>",
  cut to bb's 80/180 characters. The question comes from `ownerAsk` (`src/board/owner-ask.ts`): the ready brief of
  this stop (`task_briefs.counter` equals the core counter of the stop), else a Hermes card's line and the default
  of its first decision, else the stop's own wording as the board card shows it (`cardQuestion`: the open owner
  question, the short form of the stop reason, the triage proposal). The notifier holds a batch while the brief of
  one of its stops is still queued or written (or not queued yet), each stop at most `BRIEF_WAIT_MS` (6 min, the
  briefer's timeout is 5); then it sends with what it has. Several stops of one window are one message, one line
  each ("KEY: question → option"). Stage labels without a brief are Russian.
- **No link.** `notifications.send` takes `title`, `body` and `threadId` only (`additionalProperties: false`); a click
  opens bb or a thread, never a plugin page or URL. The board does read `task/<KEY>` from its sub-path, but a push
  cannot carry it, so the body no longer spends characters on the path text.
- **Long waits.** Setting `remindAfterHours` (default 12, 0 off). A task announced and still in the same stage entry
  after that long is recalled in one message "Ждут вас больше 12 ч: KEY, KEY" with a line per task, at most once a
  day per task (`gaffer_notify_marks.reminded_at`, added to the plugin's own table, so a restart does not repeat it).
- **«Принять все рекомендации».** A button in the Needs you section (list) and lane (board) once two waiting tasks
  have a ready brief or a parked Hermes card. The panel reads each card fresh and lists one compact row per task:
  the key and the question on one line, the picked option as a chip with what it leads to under it, «Изменить ▾»
  opening the other options in place. A row is ticked unless the owner should look himself (`lookOf`): the option
  asks first on the card (`stageOptions` / `actionNeedsConfirm`: merges, closes, throws work away, «проверьте сами»),
  the token budget stopped the task, or it is a goal (`gateOf`). An option only the task panel runs (a built-in
  action off `RUNS_DETACHED`, or one the stage no longer has) is never sent: its row says «Откройте задачу» with a
  link and cannot be ticked. Those rows sit under «Нужно посмотреть самому» with the reason. «Принять N
  рекомендаций» runs the ticked rows one after another through the card's own path (`decisionOf`,
  `ownerSubmission`, `submitDecision`; `pickAnswer` for Hermes), with the task actions built from the panel's
  helpers for a task the panel does not show (`detachedActions`; Investigate runs its RPC without opening the
  thread). An action that needs text never goes without it (`commentNeeded`: a NeedsComment spec action or the
  built-in rework, whose RPC refuses an empty change request): an empty brief message sends «label: outcome».
  While it runs the head says «Применяю K из N…»; an applied row leaves the list, the run ends with «Применено A,
  не удалось F, пропущено S», and a refused row stays unticked with its refusal in plain Russian (`acceptRefusal`)
  and «Повторить». A refusal never stops the rows after it.
- **«Сводка».** Module `src/digest/`: read-only queries over `stage_visits` (tasks that entered done; open visits in
  Needs you; open visits in planning, working, checking or PR older than 6 h count as stuck), system comments
  ("retried it by itself", "sent the agent to resolve it by itself"), ready briefs, and `task_threads.tokens` per
  project. The period starts at the later of the last daily push and the owner's last look (closing the panel), each
  kept in plugin KV (`digest:sent`, `digest:seen`) with the token totals then, so tokens are the growth since; with
  neither, the last day and the threads started in it. A toolbar button opens it; RPCs `digestGet`, `digestSeen`.
- **Daily push.** Setting `digestTime` ("HH:MM", server local time, default "09:00", `off`). The projection pass
  looks at it every 30 s; once today's time has passed and no push went out since, it sends the digest in a few lines
  unless nothing happened and nothing waits, then records the moment. The first pass ever only records it. A failed
  push is tried again after 5 min. `notify=off` silences the digest and the reminders too.

## Consequences

- A push about a stop arrives one minute after it, or up to six when the brief is slow; a Hermes card's at once.
- "Failed" in the digest is what parks in Needs you (it is listed there) plus what is stuck; there is no separate
  failure count.
- Token counts between marks are exact only when bb reported the threads' totals; a thread that never reported adds 0.
- The panel answers with the card as it was read when it opened; a task that changed since refuses on its row.
