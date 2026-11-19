# Briefer examples (ADR 0069)

What the briefer is given and what a good brief looks like for two live tasks, to judge the prompt. The facts were
read on 2026-11-19 with `bb gaffer-bb show`, `contract show` and `bb thread messages`; the briefs are written by hand.
Both live in `src/briefer/fixtures-tpops8.ts` and `src/briefer/fixtures-tp6.ts`, and `src/briefer/validate.test.ts`
checks that the validator accepts them. The `verified` lines are what a briefer would report **if** its read-only
checks showed that; nobody ran those checks for this file.

## TPOPS-8 — ops task in `check` with the builder's non-blocking question #6

Today's card asks: «Куда встраивать T5: в существующий TRA-413 mail_triage (decision rc_import -> расширить
bol/pod/revised RC) или делать отдельный routeClassifiedEmailInternal поверх классификатора T4? Оба пути дублируют
приём.» The validator refuses that text as an owner question (too long; `mail_triage`, `rc_import`,
`routeClassifiedEmailInternal`, `TRA-413`).

Expected card:

```
НУЖНО ВАШЕ РЕШЕНИЕ                                                    3 д
Цель: Научить приём почты разбирать письма о перевозках — подтверждения ставки,
      накладные, счета — и привязывать их к нужному грузу.
Сейчас: Задача ещё не сделана и по-прежнему нужна, но за это время в основной версии
      появился свой разбор почты, который уже принимает подтверждения ставки. Агент
      не знает, достраивать его или делать отдельный модуль.
Достраивать уже работающий разбор почты или делать отдельный модуль, как в плане?
 ◉ Достроить работающий разбор почты                           рекомендую
   Один путь приёма писем без дублей; агент меняет уже работающий приём ставок,
   его придётся перепроверить.
   Разбор почты уже работает и принимает ставки; второй путь приёма удвоит работу
   и даст расхождения.
 ○ Сделать отдельный модуль, как в плане
   Совпадает с исходным планом, но писем будут касаться два пути приёма; позже их
   придётся сводить, это лишняя работа.
 ○ Отложить задачу
   Агент останавливается, задача уходит в бэклог; вернётесь, когда решите, как
   устроен приём почты.
 ○ Свой ответ…
[Ответить]  [Позже]                                                     ⋯
▸ Что проверено   ▸ Технические детали
```

- Что проверено: «Только по отчёту агента: рабочая папка пустая и без истории изменений, проверить код на этой
  машине нельзя.»
- Технические детали: «Агент thr_2z7vx369qg, вопрос #6. В main (2026-11-13): routeClassifiedEmailInternal нет;
  email_intake_messages.classification — только rate_confirmation; классификатор T4 влит, но не подключён. TRA-413:
  convex/mailPipeline.ts, таблица mail_triage, для RC вызывает ingestEmailEnvelopeInternal + OCR,
  bol/pod/invoice/tender не маршрутизирует. Версионный pipeline revised RC и тест revisedRateConfirmationLifecycle уже
  в main. assigned_dispatcher_id сейчас — создатель подключения.»
- Option 1 runs `rework`; because question #6 is open, «Ответить» first answers #6 with the message, then starts the
  round with «Ответ на вопрос #6: …». The message (hidden under ⋯):
  «Ответ владельца на вопрос #6: встраивай T5 в существующий mail_triage из TRA-413 (convex/mailPipeline.ts).
  Расширь решение rc_import на revised RC, bol и pod; invoice, load_tender и other_freight направляй только в
  review-карточку. Отдельный routeClassifiedEmailInternal не делай. Классификатор T4 подключи внутри mail_triage.
  Выполни все критерии приёмки из описания (…). Слияние в main = выкладка в прод: не вливай без явного разрешения
  владельца. Доведи работу до конца без новых вопросов и коротко отчитайся.»
- Option 3 runs `backlog` and carries no message.

## TP-6 — parked in `needs_human`: the AI review could not run, retries used up

Stop of 2026-11-18 01:15: «AI review did not run: could not read the diff: git rev-parse HEAD: machine
host_trbpquuuwa: Timed out waiting for command result», after Gaffer retried it 3 of 3 times. Today's card asks
«Gaffer повторил сам 3 из 3 раз и больше не будет. Повторить сейчас?». The facts it misses: the last review that did
run (2026-11-17 22:29) asked for changes (the detector fires on ordinary freight mail), and the build round after it
lasted 15 seconds.

Expected card:

```
НУЖНО ВАШЕ РЕШЕНИЕ                                                    1 д
Цель: Письма водителей об аварии, усталости или опасности должны получать срочный
      ответ: остановиться, при угрозе жизни звонить 911, связаться с диспетчером.
Сейчас: Последнее состоявшееся ревью нашло, что распознавание опасности срабатывает и
      на обычные деловые письма. Агент после этого почти не работал, а следующие
      проверки не прошли из-за недоступной машины проекта.
Отправить агента исправлять ложные срабатывания?
 ◉ Отправить агенту замечания ревью                            рекомендую
   Агент исправляет ложные срабатывания, затем проверки и ревью идут заново; это ещё
   один круг работы.
   Ревью нашло настоящую ошибку, а исправления в ветке нет; повтор проверки ничего не
   изменит.
 ○ Повторить ревью сейчас
   Ревьюер посмотрит ту же версию; если исправлений нет, скорее всего снова попросит
   доработку.
 ○ Проверить самому, без ревью
   Задача ждёт вашей проверки; ложные срабатывания на обычных письмах останутся, если
   их не заметить.
 ○ Свой ответ…
[Ответить]                                                              ⋯
▸ Что проверено   ▸ Технические детали
```

- Что проверено: «Последний коммит ветки — до ревью с замечаниями; рабочая копия чистая; машина проекта сейчас
  отвечает.» (hypothetical, see above)
- Технические детали: the stop reason, «Автоповторы 3 из 3 исчерпаны», the review's findings by file and line
  (triage.ts:49, safety.ts:21/22/38), «После него сборка шла 15 секунд», «Критерии c1–c5 оценщик отметил выполненными
  в раунде 1». Правило на будущее: «Если ревью не состоялось из-за недоступной машины, а прошлое ревью просило правки —
  сначала отправлять правки агенту.»
- Option 1 runs `answer` with the full list of the review's findings as the message; options 2 and 3 run `aiRetry`
  and `toReview` without text. `needs_human` has no backlog action in this flow, so there is no [Позже].

## The prompt for TPOPS-8

Built by `buildBriefPrompt(TPOPS8_FACTS)`:

<details>
<summary>Full prompt</summary>

```text
You are Gaffer's briefer for task TPOPS-8. The task waits for its owner under "Needs you" (stage "Check", id check). The owner did not work on this task and does not remember it; what the working agent left is written from inside the work and is hard to follow. Read the facts, check the real state on this machine read-only, and hand over one short decision card through the tool gaffer_brief.
You are in /home/dov/gaffer-ops/tpops/TPOPS-8, the task's working directory.

How to work:
1. Read every fact below before you judge. The owner's answered questions are decisions: they win over the task text and over anything the agent asks again.
2. Check the real state yourself, read-only, before you believe any report: `git status`, `git log --oneline -15`, `git diff --stat <base>...HEAD`, `git branch --contains`, reading files, `gh pr view` when there is a PR, `bb gaffer-bb show <KEY>` for another task of this board, `bb thread messages <thread> --limit 20` for the worker's last turns. Do not trust a report on its word: the agent may have finished without saying so, or said so without finishing.
3. Change nothing. No edits, commits, checkouts, installs, test runs that write files, pushes, messages to the agent or to anyone, and no `bb gaffer-bb` command that changes a task. Only read.
4. Find why the task waits. The usual reasons and what to recommend:
   - The agent asks again about something the owner already answered: recommend confirming that answer; the message says it plainly and asks the agent to finish without further questions.
   - The work is done but not merged, or another task that is already merged covers it: recommend accepting the result or closing the task, and say in `verified` what you saw.
   - Checks fail for a reason that is not this task's (an outage, a host that was down, a flaky or known-broken test, a tool missing on the machine, another task's change): recommend running it again and say that the failure is not caused by this task.
   - The question is really technical and the agent can decide it itself: recommend the option that lets the agent decide, and say in `why` why the owner need not choose.
   - The task is already done elsewhere, overtaken by other work or no longer needed: set `stale` and recommend closing or re-planning it.
5. Call gaffer_brief once. It checks the brief at once; if it refuses, fix every listed problem and call it again (you have two fixes). Chat text is not read. After it is accepted, stop.

How to write the brief (a person who never saw this task reads it on a small card):
- Russian in every owner-facing field. The `message` of an option is for the agent; write it in the language of the task.
- goal: the task's goal in one plain sentence.
- now: what happened and why it waits, one or two sentences. The first sentence is what matters most.
- question: the one decision asked of the owner. A task that only needs acceptance asks exactly that: «Принять результат?».
- options: two or three. label: a short verb phrase («Встроить в текущий разбор почты»). outcome: what happens next if chosen, including its cost or risk. action: one action id of the stage below. message: what the agent gets with this choice, self-contained (it must make sense without this brief, and repeat the owner's earlier answers it relies on); required for an action that takes text, empty for one that takes none.
- recommended: the 0-based index of the option you recommend; why: the reason in one sentence.
- verified: what you checked yourself and what you saw; empty if nothing.
- details: the technical facts — file paths, identifiers, ticket numbers, commits, command output. Only here.
- stale and staleReason: true with a short reason when the task is done elsewhere, overtaken or not needed.
- rule (optional): a general rule Gaffer could apply next time instead of asking, e.g. «конфликт только в файлах заметок — разрешать самому».
- In goal, now, question, the labels, the outcomes, why and staleReason: no file paths, no code identifiers (camelCase, snake_case, dotted names, anything in backticks), no ticket ids of other trackers (like TRA-413), no commit hashes, no command flags, and no English jargon where a plain Russian word exists (слияние, ветка, проверка, черновик, задача). A task of this board may be named only with a few words about it right after the key: «TP-10 (разбор ошибок в письмах)». Say what a thing is for, not what it is called in the code.

# Facts

## Task TPOPS-8: Gmail T5: Маршрутизация и матчинг: категория → OCR → load (новый RC, revised RC, BOL/POD, invoice, tender)
Расширить `ingestEmailEnvelopeInternal`/новый `routeClassifiedEmailInternal`: `rate_confirmation` → если `load_refs`/`provider_thread_id` совпадают с существующим load этого тенанта — документ с `intake_context: "revised_rate_confirmation"` через существующий версионный pipeline, иначе — draft load как сейчас. `bol`/`pod` → документ, OCR, привязка через `maybeLinkSupportingDocumentLoad`; `invoice`/`load_tender`/`other_freight` → только review-карточка. Merge в main = prod deploy, только с явного разрешения владельца.

## Contract
The task has no contract: its description is the goal.

## Why it waits
The stage "Check" waits for a person to take the result or to say what to do next.
It has waited 3 d 14 h (since 2026-11-15T21:40:05.000Z).

## Actions of this stage (an option's `action` is one of these ids)
- accept (no text): Принять результат — задача закрывается как готовая
- rework (takes text): Доработать по моему тексту — агент получает ваш текст и начинает новый раунд работы
- stop (no text): Остановить — агент останавливается, задача ждёт в «К запуску», пока вы не нажмёте Start
- backlog (no text): В бэклог — агент останавливается, задача уходит в бэклог; ничего не запускается, вернётесь позже
- cancel (no text): Отменить задачу — задача отменяется, агент останавливается
An option whose action is answer or rework also answers the open question #6 with its message.

## The owner's answered questions (decisions: they win over the task text)
None.
## Open questions to the owner
- #6 (does not block) Куда встраивать T5: в существующий TRA-413 mail_triage (decision rc_import -> расширить bol/pod/revised RC) или делать отдельный routeClassifiedEmailInternal поверх классификатора T4? Оба пути дублируют приём.

## The newest comments on the task (oldest first)
### You · 2026-11-15T21:39:08.635Z
проверить актуальность этой задачи!
### thr_2z7vx369qg · 2026-11-15T21:39:59.266Z
Проверка актуальности (main на 2026-11-13): задача актуальна, не сделана, но описание частично устарело. routeClassifiedEmailInternal нет; classification в схеме всё ещё literal rate_confirmation; T4-классификатор смержен, но не подключён. Новое: TRA-413 mail_triage (convex/mailPipeline.ts) уже принимает Gmail и для RC вызывает ingestEmailEnvelopeInternal + OCR, а bol/pod/invoice не маршрутизирует — нужно решить, где живёт T5. Версионный pipeline revised RC и тест уже есть в main.
### thr_2z7vx369qg · 2026-11-15T21:40:00.207Z
Agent question #6 (does not block): Куда встраивать T5: в существующий TRA-413 mail_triage (decision rc_import -> расширить bol/pod/revised RC) или делать отдельный routeClassifiedEmailInternal поверх классификатора T4? Оба пути дублируют приём.

## The worker thread
Thread thr_2z7vx369qg; read more with `bb thread messages thr_2z7vx369qg --limit 20`.
Its last message:
Задача всё ещё актуальна: ничего из неё в `main` не сделано, но описание отчасти устарело. Я только проверил репозиторий через GitHub API и ничего не реализовывал. Появился второй путь маршрутизации: TRA-413, `convex/mailPipeline.ts` с таблицей `mail_triage`. Для RC он уже вызывает `ingestEmailEnvelopeInternal` и OCR. BOL, POD, invoice и tender он не маршрутизирует. Если владелец подтвердит точку встраивания, останется реализовать все критерии приёмки.
```

</details>
