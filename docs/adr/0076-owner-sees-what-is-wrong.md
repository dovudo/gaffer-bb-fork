# ADR 0076: The owner sees what is wrong: a reviewer that is down, engine and link health, spend per goal

## Status

Proposed. Branch `feat/health`. Extends [0043](0043-fallback-reviewer-and-stage-presets.md) (the fallback reviewer), [0044](0044-token-accounting-and-budget.md) and
[0070](0070-raise-the-budget-and-continue.md) (the token budget), [0074](0074-owner-attention.md) (the digest).

## Context

In one week of the live board 35 of 49 AI reviews and 34 of 38 evaluations ran on the fallback reviewer, and 81
reviewer threads ended as errors: Codex on the project's machine was not logged in. Every review first started a
thread that failed, then Claude reviewed Claude's own work, and nobody was told. 26 of 60 stops were lost
connections (the bb server sleeps with the owner's laptop; the project machine drops its link 100-350 times an
hour), and the tasks just stopped moving without a word on the board. Task OC-7 spent 11.2M tokens against a budget of
8M and stopped without warning; the tasks of goal TP-1 spent 8-11M each, and no goal showed its total.

## Decision

### A reviewer that is down

- `src/reviewer-health/` keeps every reviewer (provider, model, machine) recorded as down in the plugin KV under
  `reviewers-down`: the first line of its last error, first and last time seen, how many times, where a probe can run
  (the bb project and the project's directory), and which pushes went out. No table: one small JSON value, and no
  migration to order against the parallel branches.
- The AI review and the evaluator (`src/effects/reviewer-gate.ts`, optional port `Ports.reviewers`) record a
  failure that is not about the task: the provider or model is not offered (the catalog check), the thread could not
  start, or the thread ended as an error (its first output line is the error). A reviewer that is the builder's own
  model is not a failure. A reviewer recorded down and last seen failing less than 30 minutes ago is not started: the
  next candidate reviews at once. After the hold the next review starts it again, as the probe; a reviewer that
  answers clears its record. Each of these is a durable step, so a replay neither counts twice nor decides otherwise.
  The skip reason says "provider not available", so when every candidate is down the stop stays the outage that
  Gaffer retries by itself.
- The board shows one plugin-level notice above the lanes (not a task) while a reviewer is down: what, where, since
  when, and one line of what to do («Войдите в Codex на сервере: codex login»), with «Проверить снова», which starts a
  short hidden thread with the reviewer's model (reply "OK"), then stops and archives it. Two or more down: the
  notice says the reviews wait and are retried.
- Two pushes through the notifier's `Send`, only while `notify` is not off: when a reviewer first goes down, and once
  more when it has been down for a day. Marked as sent before sending, so nothing repeats in between.
- A decision card of a task whose last review or evaluation ran on the fallback says so in its folded facts
  («Подробности» / «Технические детали»), never above the fold.

### Engine and link health

- `src/engine-health/` builds one view: the core's state with the attempt and the time of its next start (the core
  status now carries `retry: { attempt, at }`), and per project machine the tasks parked on a lost connection that
  Gaffer still retries by itself (outage reason that names a lost connection, retries of this plugin start not used
  up; since the first was seen), and the lost host calls of the last hour.
- Lost calls are counted where every host call passes: a wrapper around the host entry's client
  (`countedHostCall`) records a failure whose message is a lost connection (`connectionLost`, the pattern of
  `src/effects/verify-lost.ts`) per host id. In memory only, a rolling hour; a restart starts the count again.
- The board shows one line above the view while something is wrong, nothing when all is well: «Движок запускается
  (попытка 3, следующая в 19:24)», «Машина проекта build-server недоступна с 11:44 — 3 задачи ждут связи, Gaffer
  повторит сам», «Связь с build-server рвалась 14 раз за час» (from 5 an hour). A click opens the machines' projects,
  waiting tasks, lost calls and newest errors. It polls every 30 s, since a sleeping engine sends no events.
- `bb gaffer-bb status` prints the same lines as `Health`.

### Spend per goal and a warning before the limit

- A goal's card and panel show one line: the tokens of its tasks (the same per-thread totals as a task's Tokens
  section), the goal budget when there is one, and how many of its tasks used 80% of their own budget or more
  (`src/board/goal-spend.ts`, `app/board/goal-spend.tsx`, `app/detail/body/goal-spend-section.tsx`). «Сводка» lists
  the totals of the goals whose tasks changed or started a thread in the period.
- At 80% of its budget a task gets one system comment «Израсходовано 80% бюджета: 6.4M из 8M» (once per limit, after
  an agent turn, also while an effect runs) and its card's token chip turns amber. No stop, no push; the stop at 100%
  and «Поднять бюджет до N и продолжить» (ADR 0070) stay as they were.
- Project setting `goalTokenBudget` (default none; stored settings without it read as none, no migration). When the
  tasks of a goal used more, the projection pass asks the owner once per limit as a blocking owner question on the
  goal (source `gaffer`): «Цель израсходовала N из M токенов. Продолжать?» with «Поднять на 50% (до X) и
  продолжить» and «Остановить оставшиеся задачи». The goal shows in Needs you through its blocking question; the goal
  task itself stays in its stage, since moving an epic to needs_human would need actions its pinned flow lacks.
- While over, the goal's tasks that have not started do not start: the autostart of released tasks skips them (the
  mark stays) and the queue keeps them with the reason «цель израсходовала бюджет токенов». Running tasks finish.
- The goal's limit is derived, not stored: the setting, raised to half again above what was used or allowed by each
  answer that is not "stop"; the exact numbers ride in the question's context. "Stop" holds the unstarted tasks
  (`held`, autostart cleared) until a person presses Start.

## Consequences

- The strip reads the engine only through the outage state of this plugin start: after a restart a parked task
  counts from its last change until the projection has seen it.
- Any answer to the goal question other than one starting with «Остановить» counts as "raise and continue".
- The fallback is no longer silent and costs one failing thread per 30 minutes instead of one per review.
- A thread that ends as an error for a reason of its own (rare for a reviewer) also holds its reviewer for 30
  minutes; the fallback reviews meanwhile.
- The probe needs a review that failed in a known project; a reviewer only refused by the catalog is probed the
  same way, in the project of that review.
