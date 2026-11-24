# FORK.md — форк gaffer-bb

Локальный форк `offcall/gaffer-bb`. Нигде не опубликован; удалённых репозиториев нет.

- Базовый коммит: `599bbf2` = upstream `offcall/gaffer-bb@862e24002064a3d02fa2d7563ffb4487e2a2069d` (копия от 2026-10-29).
- Плагин установлен в bb прямо из этой папки, поэтому новый код подхватывается после сборки и перезагрузки.

## Отличия от upstream (по коммитам)

| Коммит | Что | Зачем |
|---|---|---|
| `7a4192b` | Дочерние процессы скриптов наследуют `ELECTRON_RUN_AS_NODE` (`src/script/launch.ts`) | Под bb desktop кастомный скрипт вообще не запускался, но шаг отчитывался как «passed». |
| `7e3eb80` | Только форматирование `src/script/launch.test.ts` | После `7a4192b` `biome check` был красным. |
| `c3b55cd` | Сервер: виртуальный трекер `all` («Все проекты»). `projects` отдаёт его первым; `board`/`layout`/`activity` с `trackerId: "all"` читают все проекты (`src/board/all-reads.ts`, `layout-merge.ts`, `activity.ts`); все остальные RPC с полем проекта (`create`, `config*`, все setup/settings) отказывают с `Gaffer: Выберите конкретный проект` (`real-project.ts`, `handlers.ts`). | Одна доска со всеми проектами. |
| `d4e0f1e` | Логика интерфейса в `src/ui`: проект по умолчанию (`projects.ts`, `route.ts`), цвета проектов (`project-color.ts`), фильтры по проектам и «требующим внимания» (`filters.ts`, `needs-you.ts`), полоса «Нужно вам», список кнопок с подтверждением (`confirm.ts`). В `projects` у реальных проектов появилось поле `configured`. | Чистые функции, покрытые vitest (тесты в репо лежат только в `src/`). |
| `8b5e1a7` | Интерфейс (`app/*`): метки и цветные края карточек, переключатели проектов, счётчик «Нужно вам: N», рамка «Нужно вам» вокруг колонок review/needs_human, пикер с префиксом и bb-проектом, новая форма «Новая задача», Setup/Settings отключены на «Все проекты», подтверждение вторым нажатием. | Рабочий пульт по всем проектам. |
| `3e7ad00` | Форма новой задачи открывается вправо от кнопки; цвет проекта в деталях задачи совпадает с цветом на доске. | Найдено при визуальной проверке. |
| (этот коммит) | ADR 0038, `FORK.md`, `RUN-REPORT-all-projects.md` | Учёт. |

Подробности решения — `docs/adr/0038-all-projects-tracker.md`.

### Вторая волна: сервер, встроенное ревью, разбор тредов (2026-11-09, `RUN-REPORT-remote-import.md`)

| Коммит | Что | Зачем |
|---|---|---|
| `3586950` | Postgres движка — в `<данные плагина>/postgres` вместо `$TMPDIR`; каталог без `PG_VERSION` откладывается в `*.broken-<ms>` | macOS вычищал файлы из `$TMPDIR`, движок не стартовал. |
| `9c26033`, `91ae81b` | Блок `aiReview` (ADR 0039): Sol-ревью в движке, diff через порт git, сбой ревью → `needs_human` | Ревью без скрипта в репозитории; непроверенное не проходит как проверенное. |
| `2665ffb` | Проект на другой машине (ADR 0040): `settings --machine`, `host.ts` (`bb.host`), удалённые git и скрипты, маршрутизация портов по задаче, `machine check`, машина в форме новой задачи | Проекты на сервере. |
| `1d6fa09` | Разбор незавершённых тредов (ADR 0041): сканирование, отбор дешёвой моделью, анализ сильной, создание в бэклоге, запуск по подтверждению; блок `workdir` и режим `build` без git | Задачи из накопившихся сессий; поток «операции без git». |

### Третья волна: находки аудита второй волны (2026-11-09)

| Что | Зачем | Где |
|---|---|---|
| Справочный (импортированный) тред не получает live-статус и не останавливается вместе с задачей (`REFERENCE_PRESET`) | Тред, который пользователь продолжил руками, считался рабочим; `stop`/`cancel`/`retry` задачи остановили бы его | `src/store/types.ts`, `src/lifecycle/index.ts`, `src/effects/stop-threads.ts` |
| `aiReviewRound` сбрасывается в `claim`, `retry`, `rework`, `rebuild` | Новый цикл начинал ревью со 2-го круга, и первый же отказ уходил человеку | `src/effects/{claim,retry,rework,rebuild}.ts` |
| Копия ревьюера `<worktree>.ai-review` убирается при stop/cancel (шаг `remove ai review copy` в `stopThen`) и при retry | Прерванное ревью оставляло каталог навсегда | `src/effects/retry-worktree.ts`, `src/effects/simple.ts` |
| `importAnalyze`: флаг `starting` до первого `await` и проверка `live` | Два одновременных вызова запускали два разбора | `src/import/service.ts` |

Записанные (characterization) тесты `src/blocks/kanban-*.test.ts` обновлены под намеренные изменения: поле `aiReviewRound: null` в данных и новый шаг в `stop`/`backlog`/`cancel`. При слиянии upstream их ожидания надо сверять заново.

Flow-файлы рядом: `gaffer-stack/flows/claude-sol.flow.json` (v3, встроенный `aiReview`), `claude-sol.v2.flow.json` (старый, со скриптом), `ops.flow.json`.

Новые места конфликтов с upstream: `src/blocks/block.ts` (маршрутизация `Ports.route`), `src/effects/build.ts` (режим `noGit`), `src/board/reads.ts` (`projects` асинхронный, поле `machine`), `src/server/index.ts`, `src/settings/schema.ts` (`machineId`), `package.json` (`bb.host`).

### Четвёртая волна: финал через pull request и автоодобрение (ветка `feat/pr`, ADR 0042)

| Что | Где |
|---|---|
| Настройки `delivery` (`merge`/`pr`), `remote`, `autoApprove` (`off`/`when-green`); `when-green` только при `delivery=pr`, иначе отказ при сохранении. Старые строки читаются как `merge`/`origin`/`off`, миграция не нужна | `src/settings/*`, `src/cli/settings-*.ts`, `src/ui/settings-*.ts`, `app/settings/field-list.ts` |
| Порт git получил `exec` (программа с аргументами, без shell) | `src/git/bind.ts`, `test/fakes/git.ts` |
| Блоки `openPr`, `checkPr`, `approvalGate`; `merge` с необязательным `pr` | `src/effects/{open-pr*,check-pr,approval-gate,merge}.ts`, `src/pr/*`, `src/blocks/*` |
| `aiReview` пишет `data.aiVerdict {sha, verdict}` для шлюза автоодобрения | `src/effects/ai-review.ts` |
| Интерфейс: `pr_open` в полосе «Нужно вам», чип и раздел PR, счётчик в сайдбаре | `src/ui/{needs-you,pr-text,icon-column}.ts`, `app/{board/card,detail/body/pr-section,shared/chips/pr-chip,sidebar-counter}.tsx`, `src/board/{pr,attention}.ts` |
| Предлагаемый flow v4 (применяет координатор: `bb gaffer-bb flow apply`) | `flows-proposed/claude-sol.v4.flow.json` |
| Симуляция | `test/sim/pr.sim.test.ts` (+ `vitest.config.ts` включает `test/sim/**`) |

Места конфликтов с другими ветками: `src/effects/ai-review.ts` (данные), `src/effects/merge.ts`, `src/effects/{params,types,index}.ts`, `src/blocks/{types,stage-keys,catalogue-git}.ts`, `src/settings/*`, `src/cli/settings-*.ts`, `src/ui/{needs-you,settings-*}.ts`, `src/board/{attention,schema-row,schema-detail}.ts`, `test/fakes/git.ts`, `test/fixtures/stage-keys.ts`, `vitest.config.ts`.
### Четвёртая волна: запасной ревьюер, модели по стадиям, токены и бюджет (ветка `feat/review`, `REPORT-review.md`)

| Что | Где | ADR |
|---|---|---|
| `aiReview`: список `reviewers` (codex, затем claude-code), первый доступный; пометка в комментарии; `fallback: false` отключает; модель сборщика пропускается | `src/effects/ai-review*.ts`, `params.ts` | 0043 |
| `preset` у `build` и `investigate`; несуществующий отклоняется в `applyChecks` | `src/effects/{params,target,spawn}.ts`, `src/versions/checks-preset.ts` | 0043 |
| Токены по тредам (`task_threads.tokens`, максимум из отчётов bb), сумма на карточке и в деталях | `src/usage/`, `src/store/threads.ts`, `src/board/token-fields.ts` | 0044 |
| `tokenBudget` проекта, остановка `overBudget`, «Продолжить с новым лимитом» (`continueBudget`) | `src/effects/budget.ts`, `src/lifecycle/budget.ts`, `src/engine/budget.ts`, `src/versions/budget.ts` | 0044 |

Симуляция: `test/sim/review.sim.test.ts` (в `vitest.config.ts` добавлен путь `test/sim`).
### Четвёртая волна: автономия агента и уведомления (ветка `feat/autonomy`, ADR 0045)

| Что | Где |
|---|---|
| Настройка проекта `autonomy` (`strict` по умолчанию, `off`); правила автономии в сид-промпте сборщика и в `bb.agents.configure` по метаданным треда (`role=builder`) | `src/settings/*`, `src/prompt/{autonomy,seed,steer}.ts`, `src/effects/{spawn,build}.ts`, `src/autonomy/configure.ts`, `src/server/autonomy.ts` |
| Канал эскалации: блоки `ask`/`answer`, команда `bb gaffer-bb ask`, ответ человека («Ответить и продолжить» = действие `answer` с текстом) | `src/effects/{ask,answer}.ts`, `src/cli/ask.ts`, `src/autonomy/ask.ts`, `src/engine/action-kind.ts` |
| Страховка от молчаливого вопроса: `interaction.pending` и редкий обход тредов сборщиков | `src/autonomy/{interaction,interaction-text,sweep}.ts`, `src/lifecycle/index.ts`, `src/server/events.ts` |
| Push-уведомления (настройка плагина `notify`), отметки в БД плагина, окно 60 с | `src/notify/*`, `src/server/{observer,index}.ts`, `src/engine/{projection,types,plugin}.ts` |

Нужны flow с действиями `ask` (в стадии сборки) и `answer` (в `needs_human`): предложенные файлы лежат в `flows-proposed/` (применяет координатор, `flow apply`). Без них `ask` отказывает причиной шлюза, страховка пишет предупреждение в лог. Симуляция: `test/sim/autonomy.sim.test.ts`. Отчёт: `REPORT-autonomy.md`.
### Ветка feat/planner: цель → план → подтверждение → запуск по зависимостям (ADR 0046, 0047)

| Что | Где |
|---|---|
| Цель = эпик с записью плана; блоки `plan`, `approvePlan`, `rewritePlan`; stage-ы `planning`, `plan_review`, `epic` | `src/plan/`, `src/effects/plan*.ts`, предлагаемый flow `flows-proposed/planner.flow.json` (применяет координатор: `bb gaffer-bb flow apply`) |
| Инструмент `gaffer_propose_plan` только для треда-планировщика (`agents.registerTool` + `agents.configure` по `pluginMetadata`) | `src/server/planner.ts`, `src/threads/*` (метаданные при spawn) |
| Настройки `plannerModels` (порядок моделей), `plannerMaxTasks` (15) | `src/plan/settings.ts` |
| Вход: кнопка «Новая цель», RPC `planCreate/planGet/planEdit/planRemove`, CLI `plan`, `plan-show` | `app/page/new-goal*.tsx`, `app/detail/plan/`, `src/board/plan-handlers.ts`, `src/cli/plan.ts` |
| Зависимости: таблица `task_edges`, `tasks.autostart`, `relate/unrelate`, `blockedBy`, отказ старта, автозапуск, отмена зависимости → `needs_human` | `src/store/edges.ts`, `src/deps/`, `src/engine/schedule.ts`, `src/board/relations.ts` |
| Новые миграции 12-15, внутренний эффект `block` | `src/store/sql-migrations-planner.ts`, `src/versions/*` |

Новые места конфликтов: `src/store/sql.ts` (миграции добавляются в конец), `src/versions/union.ts` и тесты (`block` в списке внутренних эффектов), `src/engine/call-snapshot.ts`, `src/engine/projection.ts`, `src/effects/ports.ts` (порт `plans`), `src/board/handlers.ts`, `src/board/contract.ts`, `src/server/index.ts`, `vitest.config.ts` (include симуляций).

### Четвёртая волна: интеграция четырёх веток (ветка `integrate`, слита в `main` 2026-11-09)

Ветки `feat/pr`, `feat/review`, `feat/autonomy`, `feat/planner` писались параллельно и слиты в этом порядке. Решения при слиянии:
- AI-ревью: тип ответа — от запасного ревьюера, sha — от PR (`aiVerdict` для автоодобрения), проверка бюджета до применения вердикта.
- Проекция движка: сначала автозапуск по зависимостям, затем наблюдатель уведомлений.
- Миграции: токены (12), планировщик (13–16). ADR разведены: 0042 PR, 0043 запасной ревьюер, 0044 токены и бюджет, 0045 автономия, 0046 цель → план, 0047 зависимости.
- Один `bbCatalog` (`src/threads/catalog.ts`); `needsYou` считает и `pr_open`, и `plan_review`; комментарий требуется для rework, answer и rewritePlan.
- **Один flow на всё:** `gaffer-stack/flows/claude-sol.flow.json` = v5 (PR, ask/answer, планирование). В предложенном flow планировщика эффект `plan` был переопределён, и кнопка бэклога «В очередь» запускала бы планировщика; в v5 планировщик называется `planGoal`, `plan` остался «В очередь». Старые версии: `claude-sol.v3.flow.json`, `ops.v1.flow.json`.

Найдено сквозной симуляцией (`test/sim/e2e.sim.test.ts`, 41 сценарий) и живым прогоном, исправлено:

| # | Что было | Исправление |
|---|---|---|
| D1 (P1) | При `delivery=pr` зависимая задача стартовала от устаревшего локального `main` и не видела код зависимости, влитой на remote | `claim` делает `git fetch <remote> <base>` и ветвится от `<remote>/<base>`; diff ревью и копия планировщика — от той же ссылки; гонка двух fetch за блокировку ссылки повторяется (`src/effects/base-ref.ts`) |
| D3 (P2) | Отмена цели не останавливала автозапуск её задач | Планировщик запусков снимает метку у задач отменённой цели (`src/engine/schedule.ts`) |
| D2 (P3) | idle, пришедший во время steer, терялся, задача висела в building | Обход сборщиков: тред в idle (и не ждущий ответа) на двух обходах подряд → тот же обработчик, что у события idle (`src/autonomy/sweep.ts`) |
| D4 (P3) | Поздний idle при превышении бюджета выдёргивал задачу с открытым PR в needs_human | Бюджет останавливает только в стадиях, где работает агент (разрешающий список, `src/lifecycle/budget.ts`) |
| D5 (P3) | `retry` после бюджетной остановки не забывал `budgetStage` | `claim`, `retry`, `rebuild` сбрасывают его |
| D6 (P3) | Отмена цели оставляла `<worktreeRoot>/<KEY>.plan` | `stopThen` убирает копию планировщика (`removePlannerCopy`) |
| Живой | Две регистрации `bb.agents.configure` (автономия и планировщик): bb отказывал в загрузке плагина | Одна конфигурация на плагин (`src/server/agent-config.ts`) + тест «ровно одна регистрация» |
| Живой | Шаг `tokens: <тред>` дважды в одном запуске `aiReview`: ядро отклоняло, задача висела в `ai_review` | Шаг бюджета `budget: tokens <тред>`; фейковое ядро симуляций теперь отклоняет повтор имени шага, как настоящее |

Проверено вживую на демо (GDM2): цель → план Opus (3 задачи с зависимостями) → «Утвердить и запустить» → каждая задача: сборка, проверки, Sol-ревью, одобрение → зависимые стартуют сами от свежего `main` → цель закрылась сама; push-отметки `sent`.
Не проверено вживую: PR на настоящем GitHub, запасной ревьюер при недоступном Codex, бюджет, вопрос агента (`ask`) — только симуляцией.
Известное старое: `tsc -p tsconfig.build.json` падает на `src/remote/contract.ts` (типы SDK и zod), сборку плагина не блокирует.

### Ветка fix/exits: выход из упавших стадий, видимая ошибка эффекта, строгие фейки (`REPORT-exits.md`)

| Что | Где |
|---|---|
| Страховка: задача, чей эффект упал исключением (`lastError`, стадия не `needs_human`, ничего не бежит, ошибка относится к этой стадии), парковится в `needs_human` через внутренний `block` с причиной «Эффект <имя> упал: <сообщение>»; один раз на ошибку, `lastError` остаётся | `src/engine/{failed,park-failed,projection}.ts` |
| Поле `effectError {effect, message}` в строке доски и в деталях (красная строка), «Нужно вам» и `attention.needsHuman` считают такую карточку | `src/board/{board-rows,detail,attention,schema-row,schema-detail}.ts`, `src/ui/{effect-error,needs-you}.ts`, `app/board/card-body.tsx`, `app/detail/body/status-sections.tsx` |
| Выходы из стадий с эффектом: предлагаемые flow `claude-sol.v6` (`gateRetry`, `mergeRetry`, `toHuman`, `aiRetry`/`toReview` как `stopThen`) и `ops.v2` (`toHuman`); применяет координатор | `flows-proposed/`, `src/cli/flow-proposed-exits.test.ts` |
| `budgetStage` и `effectError` снимаются, когда задача выходит из `needs_human` любым действием (`leaveMarks` в диспетчере) и когда `needsHuman()` паркует заново | `src/versions/{results,dispatch}.ts`, `src/effects/shared.ts` |
| `stopThen` в `needs_human` пишет причину «Передано человеку вручную» | `src/effects/simple.ts` |
| `fakeContext` строгий: повтор имени шага в одном запуске бросает, результат шага проходит через JSON; повторный запуск того же эффекта — `context.rerun()`. Фейковое ядро ведёт `enteredAt` и снимает `lastError` успехом того же эффекта | `test/fakes/{context,core,core-hooks}.ts` |
| Симуляция | `test/sim/exits.sim.test.ts` (мир `e2e-world.ts`: опции `flow`, `coreFails`, `throwIn`, `execThrows`, `passesOff`) |

Места конфликтов с другими ветками: `flows-proposed/` (новые файлы; `ops.v2` собран из `ops.flow.json`, ветка opsplan меняет тот же поток), `src/board/{attention,board-rows,detail,schema-row,schema-detail}.ts`, `src/effects/shared.ts`, `src/effects/simple.ts`, `src/engine/{projection,index}.ts`, `src/versions/{dispatch,results}.ts`, `src/flow/{types-data,index}.ts`, `test/fakes/{context,core,core-hooks,agent-ports}.ts`, `test/sim/{e2e-world,pr-session,review.sim.test}.ts`.
### Ветка fix/prwatch: влитый PR замечается движком сам (`REPORT-prwatch.md`)

| Что | Где |
|---|---|
| Самопроверка PR на проходе проекции: задачи в стадии с действием `checkPr` (по спеку, не по имени стадии) опрашиваются через порт git проекта не чаще `prPollSeconds`, не больше 5 за проход, самая давняя проверка первой; открытый PR ничего не пишет; merged/closed/пропавший — действие стадии через `callEffect` (ворота, пин, ограда счётчика) | `src/engine/pr-watch*.ts`, `src/engine/projection.ts` |
| Ошибки `gh`/сети считаются подряд, предупреждение в лог; `prPollMaxErrors` подряд — один раз `needs_human` «не удаётся проверить PR: …» (внутренний эффект `block`); успех обнуляет | `src/engine/pr-watch.ts`, `src/engine/pr-watch-block.ts` |
| Настройки плагина `prPollSeconds` (60; 0 — выкл.), `prPollMaxErrors` (5) | `src/pr/watch-settings.ts`, `src/server/index.ts`, `src/server/engine-host.ts` |
| Симуляция | `test/sim/prwatch.sim.test.ts` (+ опция `prWatch` и `world.watchGit` в `e2e-world.ts`, `failViews` в `pr-gh.ts`) |

Места конфликтов: `src/engine/projection.ts`, `src/engine/types.ts`, `src/engine/plugin.ts`, `src/engine/index.ts`, `src/server/index.ts`, `src/server/engine-host.ts`, `src/pr/index.ts`, `test/sim/e2e-world.ts`, `test/sim/pr-gh.ts`.
### Ветка fix/opsplan: роли стадий по закреплённому spec, изоляция планировщика (`REPORT-opsplan.md`)

| Что | Где |
|---|---|
| Роли стадий читаются из spec, к которому закреплена задача, а не из имён: «сборщик работает» = `onEnter` стадии это блок `build`; «ждёт человека» = необязательное поле стадии `attention` либо, если его нет, стадия `needs_human` или стадия с действием-блоком `approve`/`rework`/`answer`/`approvePlan`/`rewritePlan`/`checkPr`. Старые версии flow работают без правок | `src/spec/{schema,roles}.ts` |
| Один источник для страховки «молчаливого вопроса», обхода сборщиков, push-уведомлений, счётчика боковой панели и «Нужно вам» (`needsYou` берёт `row.attention`, его считает сервер) | `src/engine/{projection,types}.ts`, `src/server/observer.ts`, `src/autonomy/interaction.ts`, `src/notify/{stages,notifier,message,types}.ts`, `src/board/{attention,detail-stage,schema-stage,schema-activity}.ts`, `src/ui/needs-you.ts`, `app/sidebar-counter.tsx` |
| `attention` сервера считает `plan_review` (поле `planReview`) и любую другую стадию ожидания человека (ops `check`) в `review` | `src/board/attention.ts` |
| Предлагаемый flow ops v2: `attention: true` у `check` и `needs_human` (поведение то же) | `flows-proposed/ops.v2.flow.json` |
| Планировщик работает в изолированном клоне `<worktreeRoot>/<KEY>.plan` вместо detached worktree, делящего `.git`: полная копия без жёстких ссылок и alternates, без remote и без пути назад, хуки выключены, credential helper и ssh command обезврежены, проверка клона до старта; уборка удаляет только `.plan` прямо под корнем | `src/effects/{planner-clone,planner-dir,plan-steps,plan,retry-worktree}.ts` |
| `ask`: вопрос длиннее 2000 символов обрезается с пометкой (CLI и страховка), заголовок push не длиннее 120 символов вопроса | `src/autonomy/ask.ts`, `src/cli/ask.ts`, `src/notify/message.ts` |
| Симуляция | `test/sim/opsplan.sim.test.ts` (в `test/sim/e2e-world.ts` — опция `flow`) |

Места конфликтов: `src/notify/{stages,notifier}.ts`, `src/server/observer.ts`, `src/autonomy/{interaction,ask}.ts`, `src/effects/{plan-steps,retry-worktree}.ts`, `src/spec/{schema,index}.ts`, `src/engine/{projection,types}.ts`, `src/board/{attention,schema-stage,schema-activity,detail-stage}.ts`, `src/ui/needs-you.ts`, `test/fakes/git.ts`, `test/sim/e2e-world.ts`.

### Пятая волна: итог слияния исправлений аудита (ветки `fix/*` слиты в `main` 2026-11-09, ADR 0048)

Три ветки писались параллельно, слиты в порядке exits → prwatch → opsplan. Решения при слиянии:
- Проекция один раз читает список задач ядра (`cores`) и отдаёт его и парковке упавших эффектов (exits), и самопроверке PR (prwatch).
- `attentionOf` берёт роли из spec (opsplan) **и** считает непаркованные упавшие эффекты (exits); `needsYou` — серверная пометка `attention` или ошибка эффекта.
- `ops.v2` = выходы (exits) + пометки `attention` у `check` и `needs_human` (opsplan).
- Мир симуляций экспортирует `V6` и `OPS_V2`, принимает `flow`, `prWatch` и опции падений.
- ADR: ветки отказались занимать номера, решения собраны в ADR 0048.

Применённые flow: `gaffer-stack/flows/claude-sol.flow.json` = **v6** (старые: `claude-sol.v5.flow.json`, `.v3`, `.v2`), `ops.flow.json` = **ops.v2** (старые: `ops.v1.flow.json`, `ops.v1b.flow.json`).

Проверено после выкладки: 300 файлов, 1823 теста (с Postgres), `tsc` обоих конфигов и `biome` чистые. Вживую: задача потока `ops` дошла до `check`, по ней ушло уведомление (отметка `sent`), счётчик «ждёт человека» её учёл (раньше не мог).
Не проверено вживую: самопроверка влитого PR (нужен настоящий GitHub), парковка по исключению эффекта на настоящем ядре (симуляция на фейковом), красная строка ошибки в браузере, клон планировщика на удалённой машине.

### Ветка feat/p1: контракт задачи (ADR 0050, фаза 1 `docs/plans/autonomy-loop.md`, `REPORT-p1.md`)

Task contract: a structured, stored "what counts as done" (`src/contract/`, table `task_contracts`, migration id 18).
Goal, criteria (each with a way to check), gates, assumptions, out of scope, runbook. The owner edits it with RPC
`contractSave` or `bb gaffer-bb contract set <KEY> --file <json>` (`contract show <KEY> [--draft]` reads it); a
builder thread of the task is refused, and no input can carry `status` or `evidence`: only the evaluator code
(`recordEvaluation`, phase 3) sets them. The builder's seed prompt gets a `Definition of done` section built by
`anchorBlock` when the task has a contract; `approvePlan` turns each `acceptance` line into an `inspect` criterion.
The task detail has a read-only `Contract` section. A task without a contract behaves exactly as before.
### Branch feat/p0: project link and the machine guard (ADR 0049, `REPORT-p0.md`)

- `bb gaffer-bb project link --project <prefix> --bb-project <proj_id>` and the RPC `projectLink` re-point a project at another bb project (`src/project-link/`). Refused for a malformed id, an unreadable bb project, a project with a task at work, and while the engine starts for a project that has tasks. The same link twice is a no-op.
- A project with a machine whose linked bb project has no source there no longer reaches bb's HTTP 400: `claim`, `workdir`, `spawnAgent` and the planner park the task in `needs_human` with the reason and the `project link` command (`src/effects/link-guard.ts`; the optional port `Projects.sourceHosts`, wired from `bb.sdk.projects.get`).
- `settings set --machine` and `project link` warn about the same mismatch; the project settings screen shows the linked bb project and the machine read-only.
- Touches: `src/effects/{claim,workdir,spawn,plan,ports,projects}.ts`, `src/engine/{ports,types}.ts`, `src/server/{index,engine-host,source-path}.ts`, `src/board/{contract,handlers,types}.ts`, `src/cli/{projects,settings-set,types}.ts`, `src/setup/{handlers-settings,schemas-settings}.ts`, `src/lifecycle/{budget,index}.ts` (the running-stage list is exported), `app/settings/`. No migration.

### Ветка feat/p3: оценщик и цикл (ADR 0052, фаза 3 `docs/plans/autonomy-loop.md`, `REPORT-p3.md`)

Evaluator loop. Block `evaluate` (`src/effects/evaluate*.ts`): after the builder a thread on another model checks every
criterion of the task's contract on the real system and reports through the tool `gaffer_verdict` (`src/evaluator/`,
`src/server/evaluator.ts`; only the evaluator thread the task waits on may answer, table `task_verdicts`, migration id
19). Verdicts: `done` (all criteria passed; a gate or an unconfirmed owner criterion goes to a person), `continue` (a
new builder round: `build` with `fresh: true` starts a new thread seeded with the contract anchor, the evaluator's
`next` and the order to read `PROGRESS.md`/`DECISIONS.md`), `wait` (data `waitUntil`/`waitFor`, stage `waiting`; the
waker is phase 4), `owner` (a question for the person). A task without a contract goes straight to the block's `plain`
or `done` stage as before. Guard against drift in code: an immutable anchor in every round, narrow rounds (criteria by
id, the plan's wording of the rule), minor drift is reverted first, a second major drift in a row, two rounds that
moved nothing (after one forced "Different approach required") or `maxRounds` (6) end in `needs_human`; a round over
its token slice (a third of the budget, else the setting `roundTokenLimit`, 3 000 000) is stopped and still judged.
Flows to apply: `flows-proposed/ops.v4.flow.json`, `claude-sol.v8.flow.json`.

### Ветка feat/pui: вид цикла оценщика (ADR 0054, `REPORT-pui.md`)

The evaluator loop is now visible. `TaskDetail.cycle` (absent unless the pinned flow has an `evaluate` effect, the task
has a contract and loop counters in its data) carries the round, `maxRounds` (from the evaluate params of the pinned
spec), criteria passed, the history, stalled and drift counters, the evaluator's hint (400 characters), the wait and
the stop reason. The detail panel gets a `Cycle` section above `Contract` (`app/detail/cycle/`), the list row a chip
`r2/6 · 3/4` (`app/list/cycle-chip.tsx`, from `BoardRow.cycle`). Board cards are not touched. Formatting is in
`src/ui/cycle.ts` and `src/ui/cycle-stop.ts`, the builder in `src/board/cycle.ts`. No data or setting is added.

### Ветка feat/p4: ожидание и будильник (ADR 0053, фаза 4 `docs/plans/autonomy-loop.md`, `REPORT-p4.md`)

Wait stage with a waker. Block `wake` (`src/effects/wake.ts`): clears `waitUntil`/`waitFor`, tells the builder "The wait
is over: check <waitFor>, update PROGRESS.md." and goes to the build stage, a new thread. The engine's waker
(`src/engine/wake*.ts`, on the projection pass like the PR self-check, no bb schedules) wakes a task whose pinned
stage has an action of block `wake` (by spec, not by name) once its `waitUntil` has passed, through the normal call
under the project's key; it re-reads the task first, so a cancel, a backlog move or a newer verdict wins; five
failed wakes in a row park the task. Limits (`src/evaluator/wait.ts`): a past time becomes now + 1 minute, a time
beyond the new project setting `maxWaitHours` (default 24) is cut to it, both with a comment; at most 5 waits per
task (`waitCount`, the sixth goes to a person; reset on done and on back to the backlog). The card shows
`Waiting until <time> · <waitFor>` (row and detail carry `waiting`). Touches the flows `ops.v4`/`claude-sol.v8`
(`wakeNow` is a `wake` block), `src/settings/*`, `src/cli/settings-*.ts`, `src/ui/*settings*`, `app/settings/field-list.ts`.

### Ветка feat/p5: ворота вместо общей проверки (ADR 0056, фаза 5 `docs/plans/autonomy-loop.md`, `REPORT-p5.md`)

New project setting `humanCheck` (`always` default | `gated`; `settings set --human-check`, `settings show` row "Human
check", a select in the settings form with the helper text "gated: a person checks only when the evaluator found a gate;
always: every finished task waits for you"). Block `evaluate` gains `auto` (stage) and `autoComplete` (optional bool;
absent: the project's `humanCheck` is read when the task runs, so one flow serves both modes). A clean `done` goes to
`auto` when the task completes without a person and to `done` when a person checks first; a gate always goes to `human`.
A gate is: the verdict's `gate`, an unconfirmed `owner` criterion, anything the builder left under `Needs owner` in the
last round of PROGRESS.md (not "none"), or a contract with gates and no PROGRESS.md (`src/evaluator/gates.ts`). Every
completion without a person writes "Completed without a human check: all N criteria passed" (the notifier has no digest
hook; the `done` stage entry is already batched under notify=all). `approvalGate` gets `evaluated` (v8 sets it): its
auto-approve then also needs `data.judgedDone` = the evaluator's `done` for the very commit when the task has a contract.
Builder rule in `src/prompt/autonomy.ts`. Flows: `ops.v4` (`done: check`, `auto: done`) and `claude-sol.v8` (`auto: merging`,
gate `evaluated: true`). Touches `src/settings/*`, `src/cli/settings-*.ts`, `src/ui/*settings*`, `app/settings/*`,
`src/effects/evaluate*.ts`, `src/effects/approval-gate.ts`, `flows-proposed/*`. Conflicts to expect with phase 6: the same
settings files and `evaluate*.ts` (additive both sides).

### Ветка feat/p2: окно интервью для New task (ADR 0051, фаза 2 `docs/plans/autonomy-loop.md`, `REPORT-p2.md`)

`New task` opens one window over the whole work area (`app/intake/`) and replaces the old New task form and the
New goal button. The person describes the task; a strong model (setting `intakeModels`, first available wins) is
started in a thread outside any task, in a private read-only clone of the repository (`src/effects/planner-clone.ts`;
a project without a repository: its own working directory), on the project's machine. It asks one question at a
time through `gaffer_intake_ask` (the window draws the options as buttons above the answer box) and ends with
`gaffer_intake_propose`, a brief whose `contract` is the contract module's own draft schema. The brief becomes
editable on the right (60/40 columns, one column under 760 px); `Approve → backlog` creates the task with its
contract and starts nothing (`size: "goal"` goes through `planCreate` with the brief as goal and notes), `Ask more`
sends a comment back, `Discard` stops and deletes the thread and the clone. `Skip interview` creates a backlog task
with no contract (the old creation code). Table `intake_sessions` (migration id 19, `src/intake/`), RPCs
`intakeStart|State|Answer|Revise|Approve|Discard`, role `intake` in `agent-config.ts` (two tools and the skill
`gaffer-intake` instead of `gaffer-bb`), a sweep at plugin start. The interview thread's tools are refused for any
other thread, a session that is over, or one that waits for the person.

### Ветка feat/p7: запись «как проверить» для проекта (ADR 0055, фаза 7 `docs/plans/autonomy-loop.md`, `REPORT-p7.md`)

New project setting `runbook` (text up to 8000 characters, default none; `settings set --runbook|--runbook-file|
--clear-runbook`, `settings show`, the settings form's multi-line field). It goes into the interviewer's first
message, into the builder's seed (`## Project runbook`, builders of `build` only) and into the evaluator prompt as a
fallback when the contract has no runbook of its own. A project without a runbook gets byte-identical prompts.
`intakeApprove` takes `acceptRunbook: true` (the Brief card's checkbox "Add this to the project runbook", unchecked by
default) and then appends the brief's `contract.runbook` under `## Added by interview <KEY> <date>` when the project
runbook does not already contain it.

### Ветка feat/p6: очередь вопросов владельцу (ADR 0057, фаза 6 `docs/plans/autonomy-loop.md`, `REPORT-p6.md`)

Таблица `owner_questions` (миграция 21, последняя в `src/store/sql.ts`). `ask <KEY> --question ... --non-blocking`
записывает вопрос и не паркует задачу; без флага `ask` прежний. Вердикт оценщика `owner` получает `blocking`
(по умолчанию `true`): `false` кладёт вопрос в очередь и цикл идёт дальше по оставшимся критериям. `gaffer_verdict`
отказывает в `done`, пока есть неотвеченный блокирующий вопрос или вопрос, называющий по id непройденный критерий.
Ответ: RPC `questionAnswer`, CLI `answer <KEY> --question-id N --text ...`; уходит в живой тред сборщика (по ролям
стадии из закреплённого spec), для блокирующего вопроса припаркованной задачи возобновляет её действием `answer`, иначе
читается в стартовой подсказке следующего круга (раздел `Answers from the owner`, без ответов подсказка не меняется).
Неблокирующие вопросы уходят одной сводкой не чаще раза в 6 часов (`src/notify/questions.ts`). В панели задачи раздел
`Questions`, в полосе фильтров чип `Questions: N`; у строки доски `openQuestions`, блокирующий вопрос даёт `attention`.

## Сборка и перезагрузка

```sh
cd gaffer-stack/gaffer-bb
npx biome check . && npx --no-install tsc --noEmit && npx --no-install tsc --noEmit -p tsconfig.plugin.json
npx vitest run            # интеграционные тесты с Postgres/сокетами падают внутри песочницы агента — см. отчёт
                          # после упавшего прогона: ipcs -m -a, ipcrm -m только для NATTCH 0 с мёртвым CPID
bb plugin build .
bb plugin reload gaffer-bb
bb gaffer-bb status       # ждать "Engine ready" (10–60 с)
```

Быстрая проверка вживую:

```sh
echo '{"trackerId":"all"}' > $TMPDIR/a.json
bb plugin rpc call gaffer-bb board  --input-file $TMPDIR/a.json
bb plugin rpc call gaffer-bb layout --input-file $TMPDIR/a.json
bb plugin rpc call gaffer-bb projectSettings --input-file $TMPDIR/a.json   # должен отказать
```

## Как подтянуть новые изменения upstream

Upstream не добавлен как remote (публикации и сетевые операции в этой работе не делались). Порядок:

```sh
git remote add upstream https://github.com/offcall/gaffer-bb.git   # один раз
git fetch upstream
git switch -c sync-upstream
git rebase --onto upstream/main 599bbf2      # переносит коммиты форка поверх нового upstream
# либо: git merge upstream/main  (если история форка уже где-то используется)
npx biome check . && npx --no-install tsc --noEmit && npx vitest run
bb plugin build . && bb plugin reload gaffer-bb
```

Где ждать конфликтов: `src/board/handlers.ts` (обёртки `realProject`), `src/board/reads.ts` (`projects`), `src/ui/route.ts` (`pickTracker`), `src/ui/filters.ts`/`types.ts` (новые поля `Filters`), `app/board/index.tsx` (полоса «Нужно вам»), `app/page/new-task*.tsx`, `app/detail/faced-button/index.tsx` (подтверждение). Если upstream добавит новый RPC с полем `trackerId`/`tracker`/`projectId`, тест `src/board/all-tracker.test.ts` («knows every input schema that names a project») упадёт — тогда новый обработчик надо обернуть в `realProject`.

### Branch feat/pm: project management (ADR 0058, `REPORT-pm.md`)

- Health of every project with bb (`ok`, `bb_missing`, `no_source_on_machine`, `unknown`; 3 s, cached 60 s per bb project, only a 404 is "missing") on the `projects` RPC as `health`; archive (`projects.archived_at`, migration id 22), rename, delete (archived and empty only) and create from the CLI (`project archive|unarchive|rename|delete`, `project list [--all]`) and from the UI (RPCs `bbProjects`, `projectCreate`, `projectArchive`, `projectRename`, `projectDelete`; `projects` takes `includeArchived`). An archived project is hidden from the all board, activity, pickers and chips, refuses new work and starts no dependents.
- UI: the Projects panel (`app/projects/`), the "+N" project menu beyond six projects (`app/filter-bar/project-menu.tsx`), healthy-only pickers, the health badge and Relink on the settings screen. Pure logic in `src/ui/project-*.ts`. Colours follow the server's `colorIndex`.
- Touches: `src/store/{projects,projects-archive,schemas,sql,sql-migrations-projects,task-query}.ts`, `src/project-health/`, `src/project-manage/`, `src/project-link/{busy,index}.ts` (busyKeys exported), `src/board/{reads,handlers,contract,contract-projects,project-handlers,bb-projects,schema-row,inputs,types,ui,create,all-reads,activity}.ts`, `src/engine/{schedule,goal}.ts`, `src/intake/{service,deps}.ts`, `src/cli/{projects,project-*,parse,task-create,types}.ts`, `src/server/{index,bb-projects,project-health}.ts`, `src/ui/project-*.ts`, `app/{projects,filter-bar,intake,page,settings,shared/projects}`, `test/sim/{projects.sim.test,e2e-world}.ts`.
- Conflicts to expect: `src/store/sql.ts` and `src/store/flow-versions.test.ts` (the migration count), `src/board/{handlers,contract,reads,types}.ts`, `src/server/index.ts`, `src/ui/{projects,index}.ts` (`newTaskProject` moved to `project-pick.ts`), `app/filter-bar/index.tsx`, `app/page/{board-page,import-panel}.tsx`, `test/sim/e2e-world.ts`, `README.md`.

### Branch feat/pl: board lanes (ADR 0060, `REPORT-pl.md`)

- The board and the list group columns into at most eight lanes (Backlog, To start, Working, Waiting, Needs you, Goals, Done, Canceled) by a `role` the layout RPC now carries per column (`columnRoleOf`, `src/spec/column-roles.ts`; merged layout: attention if any flow says so). One English title per lane; a card shows its real stage as a chip in a multi-stage lane. Drops resolve to the lane's only accepting stage; Working takes none. The header counter is `needsYouCount`.
- Pure logic in `src/ui/lane-*.ts`, `lanes.ts`; view in `app/board/*`, `app/list/*`. Removed `needsYouLane`, `NEEDS_YOU_STAGES`, `app/board/needs-you-lane.tsx`.
- Conflicts to expect: `app/board/*`, `app/list/*`, `app/page/page-header.tsx`, `src/ui/{index,needs-you,layout-group}.ts`, `src/board/{layout,layout-merge,schema-layout,ui}.ts`, `test/fixtures/{layouts,kanban-frozen/columns}.ts`, `app/board/card.tsx` (a small stage chip; the queue line from the sibling branch is in `card-body.tsx`).
### Branch feat/pq: the queue of To start starts tasks (ADR 0059, `REPORT-pq.md`)

- A task in the flow's queue stage (read from the spec; `todo` in every current flow) is started by the engine on its projection pass when it has no open blockers, its project is configured, not archived and not `bb_missing`, and a WIP slot is free: project setting `maxRunning` (0 to 20, default 2, 0 = manual), plugin setting `maxRunningTotal` (default 4). Order: priority, then arrival, then number. Start stays the person's override and ignores the limit.
- A person's `stop` marks the task `held` (data flag): the queue leaves it until Start or another move. Three failed starts in a row comment and set `queueError`; the task stays in the queue.
- Board rows and the detail carry `queue {position, reason}`; the card has one muted line, the panel shows it next to the status chip. CLI `settings set --max-running`; the form has the field.
- Touches: `src/queue/` (new), `src/engine/{queue,queue-items,queue-stamp,queue-state,projection,plugin,types,index}.ts`, `src/effects/simple.ts`, `src/flow/types-data.ts`, `src/settings/{schema,defaults,flags}.ts`, `src/cli/settings-{options,input,rows}.ts`, `src/ui/{settings-form,settings-fields,types-setup,queue-text,index}.ts`, `src/board/{queue,queue-view,board-rows,detail,schema-row,schema-detail,types}.ts`, `src/server/{index,engine-host}.ts`, `app/board/card-body.tsx`, `app/detail/editors/index.tsx`, `app/settings/field-list.ts`, `test/sim/{queue.sim.test,queue-world,e2e-world}.ts`.
- Conflicts to expect: `src/board/{board-rows,detail,schema-row,types}.ts`, `src/server/index.ts` (the `health` constant moved up), `src/engine/{projection,types}.ts`, `src/effects/simple.ts`, `app/board/card-body.tsx`, `app/detail/editors/index.tsx`, `app/settings/field-list.ts`, `test/sim/e2e-world.ts` (the `health` block moved above `boot`), `docs/adr/README.md`, `FORK.md`.

### Branch feat/mt: flow metrics and the bottleneck hint (ADR 0061, `REPORT-mt.md`)

- The projection records when each task entered and left each stage in `stage_visits` (migration 23), with the board lane of the stage. RPC `flowStats` returns per lane the cards now, average and p85 time in the lane, visits, per-project numbers, throughput (done per day) and `bottleneck` (Needs you, To start by the WIP limit, Waiting or Working; null when nothing waits long).
- UI: a muted "avg" on each lane header (tooltip p85 and visits), a one-line bottleneck banner above the board and list (only when set), a "Flow, last 14 days" table on Activity. Code: `src/board/flow-{stats,reads,time}.ts`, `src/engine/visits.ts`, `src/store/stage-visits.ts`, `src/ui/flow-text.ts`, `app/flow/*`.
- Conflicts to expect: `src/engine/{projection,types,plugin,types-store}.ts`, `src/store/{sql,index}.ts`, `src/board/{contract,reads,input-types,ui}.ts`, `src/ui/{index,lane-table}.ts`, `app/board/{column,column-header}.tsx`, `app/list/section.tsx`, `app/activity/index.tsx`, `app/page/*`, `app/shared/{index,use-feeds}.ts`, `docs/adr/README.md`, `FORK.md`.
### Branch feat/mk: problem-solving methods (ADR 0062, `REPORT-mk.md`)

- Criterion `priority` (`must` default, `want`): done needs every must, wants are reported and never block or count for the stall rule. A stop (second stalled round, last round, second major drift) needs `analysis` (Kepner-Tregoe IS / IS NOT, cause, cheapest test) in `gaffer_verdict`; it goes to the stop comment and the reason. The forced different-approach `next` follows the TRIZ template (Contradiction, Ideal final result, Try). The interview adds a pre-mortem (`risks`) and an IDEF0 completeness check (Inputs, Controls, Outputs, Mechanisms) enforced by `gaffer_intake_propose`.
- Touches: `src/contract/{types,schema,priority,anchor,view,fixtures,from-plan,index}.ts`, `src/evaluator/{analysis,stop,schema,validate,decide,progress,tool,types,index}.ts`, `src/prompt/{triz,evaluator,round,index}.ts`, `src/effects/{evaluate,evaluate-run,evaluate-comment,investigate}.ts`, `src/board/cycle.ts`, `src/cli/contract.ts`, `src/intake/{icom,schema,types,validate,prompt,brief-text,fixtures,index}.ts`, `src/ui/{methods,intake,index}.ts`, `skills/gaffer-intake/SKILL.md`, `app/intake/{icom-summary,criteria-editor,brief-editor}.tsx`, `app/detail/contract/index.tsx`, `test/sim/{methods.sim.test,evaluate-world}.ts`.
- Conflicts to expect: `docs/adr/README.md`, `FORK.md`, `src/contract/*`, `src/evaluator/{validate,decide}.ts`, `src/effects/evaluate*.ts`, `src/prompt/{evaluator,round}.ts`, `src/intake/{validate,types,schema}.ts`, `app/intake/*`, `src/ui/index.ts`.

### Branch feat/ev: evaluation design thinking (ADR 0064, `REPORT-ev.md`)

- A ten-move checklist for anything that has to be evaluated (case matrix, hold-out, per-item scoring with a zero-tolerance dimension, judge for taste only, record once and replay offline, cost caps and isolation, authority, baseline before the fix, honest scope, earlier work) and a detector `involvesEvaluation` (English and Russian). The interview prompt and the planner prompt include them only for an evaluation request or goal; other prompts are unchanged.
- Interview: the skill has a section "Tasks that must be evaluated"; the interviewer proposes the moves as one bundled defaults question. Planner: an "Evaluation work" rule set (matrix and frozen hold-out, then baseline, then fixes, record and replay, final report, cost cap per task) and a soft "Consider:" hint on an accepted plan that has no hold-out, baseline or replay. Every planner is also told to look for earlier work first and say in the summary whether the plan continues or replaces it.
- Touches: `src/prompt/{eval-design,eval-detect,eval-moves,index}.ts`, `src/plan/{prompt,propose,eval-rules,eval-hint,accepted,index}.ts`, `src/intake/prompt.ts`, `src/server/planner.ts`, `skills/gaffer-intake/SKILL.md`, `test/sim/evaldesign.sim.test.ts`.
- Conflicts to expect: `docs/adr/README.md`, `FORK.md`, `src/plan/{prompt,propose}.ts`, `src/intake/prompt.ts`, `skills/gaffer-intake/SKILL.md`, `src/prompt/index.ts`.

### Branch feat/goalcard: a goal card lists its tasks (`REPORT-goalcard.md`)

- On the board, a goal's card shows a progress bar with "N of M done" and, under it, the goal's tasks grouped by the board's own lanes, most urgent first (Needs you, Working, Checking, PR / merge, Waiting, Planning, To start, Backlog). Empty lanes are left out; done and canceled tasks fold into one line each; a long To start or Backlog group shows three tasks and "N more". A row opens its task. A Needs-you task says how many open tasks of the goal it holds back ("holds 2") and sorts first; any other task says what it waits for ("waits TP-6 +3"). Taken from the Treelanes worktree card, which lists its threads inside the card.
- UI only: every field was already in the board rows (`epic`, `progress`, `blockedOn`, `stage`, `attention`). The tasks come from all rows, not the filtered ones. Task cards stay in their lanes.
- The "Epic N/M" chip on the goal's own board card is replaced by the progress line, which filters to the goal on click as the chip did. The chip stays on the goal's tasks, in the list and in the message card.
- Touches: `src/ui/{goal-tasks,goal-task-note,goal-fold,types-goal,index}.ts`, `app/board/{goal-rows.ts,goal-progress,goal-tasks,goal-group,goal-task-row,card,index}.tsx`, `app/page/main-content.tsx`.
- Conflicts to expect: `src/ui/index.ts`, `app/board/{card,index}.tsx`, `app/page/main-content.tsx`, `FORK.md`.

### Branch feat/tr: one-click triage (ADR 0063, `REPORT-tr.md`)

- "Triage unfinished" is one click: a confirmation shows what will run, then the run (scan, cheap triage, strong proposals, write) goes on in the background with a progress line in the header. Sources: bb root threads outside Gaffer and Gaffer tasks whose agent stopped (not Working, Waiting, Goal or closed, no live builder). Unchanged sources are skipped (`triage_marks`, migration id 26, with `proposals`). At most 15 proposals per run, Gaffer tasks first.
- A proposal (summary, plan, brief validated by the interview's `validateBrief`, retried once) is a card in Needs you whatever its stage. An outside thread gets a backlog task with the thread attached as a reference; a Gaffer task only gets the proposal. In the task panel: Accept and start (new task: contract and To start; existing task: criteria merged, restarted by rework, restart, retry, rebuild or start), Edit (the brief editor), Not needed. One digest push at the end of a run.
- Removed: RPCs `importScan|Analyze|Run|Apply|Start`, `src/import/{apply,service,prompts,schemas}.ts`, `src/ui/import.ts`, `app/page/import-panel.tsx`. Kept: the settings `importCheapModels`, `importStrongModels`, `importAnalystProject`.
- Touches: `src/triage/` (new), `src/import/{run,index,bb,import.test}.ts`, `src/store/{triage,sql-migrations-triage,sql,index,flow-versions.test}.ts`, `src/contract/{merge-proposed,index,boundary.test}.ts`, `src/board/{contract-triage,triage-handlers,triage-tasks,proposal,proposal-restart,proposal-rows,board-rows,schema-row,handlers,contract,types,index}.ts`, `src/server/{triage,index}.ts`, `src/ui/{triage,proposal,needs-you,lane-count,lanes,index}.ts`, `app/page/{triage-panel,use-triage,board-controls}.tsx`, `app/detail/{proposal,body}/`, `app/intake/brief-editor.tsx`, `app/projects/manager.tsx`, `app/board/card-body.tsx`, `test/sim/{triage.sim.test,triage-world,e2e-world}.ts`.
- Conflicts to expect: `src/store/{sql,index}.ts` and `src/store/flow-versions.test.ts` (the migration count, 27 here), `src/board/{handlers,contract,types,board-rows,schema-row,index}.ts`, `src/server/index.ts`, `src/ui/{index,lanes,needs-you,lane-count}.ts`, `app/page/board-controls.tsx`, `app/detail/body/index.tsx`, `app/intake/brief-editor.tsx`, `test/sim/e2e-world.ts`, `docs/adr/README.md`, `FORK.md`.

### Branch feat/hermes: Hermes review cards mirrored into Gaffer (ADR 0071)

- The triage button also runs the Hermes review (`bb hermes review-start --wait`, or the last review if it finished within the hour) and mirrors every card waiting for the owner or with Hermes at work into the project "Hermes" (`HRM`, made on first use, flow `flows-proposed/hermes.v1.flow.json`), one task per Hermes session, label `hermes`. The header line is Russian: «Ищу незаконченное: треды 12/30, Hermes — идёт…», then «Найдено: 3 в Gaffer, 4 в Hermes».
- Sync on the projection pass (`Engine.mirror`), `bb hermes review --json` read at most once a minute: Hermes is the truth (an answer in Telegram or in the Hermes plugin moves the task too). The task panel shows the Hermes card in place of the decision card: «Ответить» runs `review-send … --confirm`, "⋯" opens the session, re-checks, puts off for 12 h, or closes as not needed or done. Refusals of the Hermes CLI show on the card in plain Russian; a missing or old Hermes plugin skips the Hermes half in one line.
- Store: table `hermes_tasks`, migration id 27. The triage merge renumbered the triage tables to id 26.
- Touches: `src/hermes/` (new), `src/store/{hermes,sql-migrations-hermes,sql,index,flow-versions.test}.ts`, `src/engine/{types,plugin,projection,index}.ts`, `src/triage/{types,deps,run,service}.ts`, `src/board/{contract-hermes,hermes-handlers,contract,contract-triage,handlers,types}.ts`, `src/server/{hermes,index,engine-host,observer}.ts`, `src/ui/{hermes-card,hermes-mode,triage,triage-preview,index}.ts`, `app/detail/hermes/` (new), `app/detail/body/index.tsx`, `app/detail/banner/briefed-head.tsx` (optional title), `app/page/triage-panel.tsx`, `flows-proposed/hermes.v1.flow.json`, `test/fakes/hermes-cli.ts`, `test/fixtures/hermes/review.json`, `test/sim/{hermes-world,hermes.sim.test,triage-world}.ts`.
- Conflicts to expect: `src/store/{sql,index}.ts` and `src/store/flow-versions.test.ts` (the migration count, 28 here), `src/engine/types.ts`, `src/server/index.ts`, `src/board/{contract,handlers,types}.ts`, `src/ui/index.ts`, `docs/adr/README.md`, `FORK.md`, `README.md`.

### Branch feat/sync-linear: Sync boards, Linear issues in an Inbox (ADR 0073)

- Linear (read only) behind `LinearPort` in `src/sync/linear/`; key read at each call from `~/.config/gaffer-bb/sync.env` (`LINEAR_API_KEY=…`), never logged. Open issues assigned to the owner not yet in Gaffer (no row, no task naming the identifier) become suggestions in the «Входящие» section above the board and the list; «В бэклог» makes a backlog task `TRA-123: title` with label `linear` in the team's project (setting `syncLinearProjects`, default `TRA=TP`), «Не нужно» never offers it again; «Взять все начатые» and picked rows in bulk.
- Runs from «Найти незаконченное» (header «Linear: N ждут (M новых)»), «Синхронизировать», and a tick on the projection pass at most every 30 minutes (not awaited). Linked tasks show the Linear state on the card and the panel; an issue closed in Linear adds a note to a task still in backlog/todo, never moves it.
- Store: table `sync_items`, migration id 31.
- Touches: `src/sync/` (new), `src/store/{sync,sql-migrations-sync,sql,index,flow-versions.test}.ts` (migration count 32), `src/triage/{types,deps,run,service}.ts`, `src/board/{contract-sync,schema-sync,sync-handlers,sync-rows}.ts` (new), `src/board/{contract,contract-triage,handlers,types,ui,board-rows,detail,schema-row,schema-detail}.ts`, `src/server/{sync (new),index,triage}.ts`, `src/ui/{inbox,triage-linear}.ts` (new), `src/ui/{triage,triage-preview,index}.ts`, `app/inbox/` (new), `app/page/{main-content,triage-panel}.tsx`, `app/board/card.tsx`, `app/detail/body/index.tsx`, `test/fakes/{linear,sync-deps}.ts`, `test/fixtures/linear-open-issues.json`, `test/sim/{sync-world,sync.sim.test,triage-world}.ts`. Not touched: `src/ui/lane-table.ts`.

### Branch feat/goal-pr: a branch and a pull request per goal (ADR 0075)

- A goal gets its own branch at plan approval (`gaffer/<ticket>-<slug>`, else `gaffer/goal-<key>`) when its project has `goalDelivery: pr`; the owner can name one in any project (`goal-branch <goal> --branch <name>`, the goal's panel), e.g. adopt `claude/tra-641-mail-context`. Its tasks start from, rebase onto and merge into it locally (`taskSettings` gives them that base; the branch moves by a fenced `update-ref` when it is not checked out). The project's base is never changed by hand again.
- `goalDelivery: pr` (default `local`: nothing pushed): after each merge the projection pass pushes the goal's branch and keeps one draft PR into the base, body = goal + task checklist. Failures stay on the goal (note, «Повторить»). All tasks done → the goal sits in PR / merge with a decision card («Слить сейчас» with `prMergeMethod`, «Перевести в ready», «Открыть на GitHub», «Создать задачу-починку»). Merged on GitHub → the goal is done, local base fast-forwarded. Closed → Needs you.
- Store: tables `goal_branches`, `pr_statuses`, migration id 32.
- Touches: `src/goals/` (new), `src/pr/{status,checks-state,gh-status,gh-write}.ts` (new), `src/pr/{gh,types,index}.ts`, `src/store/{goal-branches,sql-migrations-goal-branches}.ts` (new), `src/store/{sql,index,flow-versions.test}.ts` (migration count 33), `src/settings/*`, `src/cli/{goal-branch (new),register,settings-*}.ts`, `src/effects/{settings,types,ports,noop-ports,claim-steps,goal-branch (new),merge-target (new),merge-prepare,merge-attempt,plan-approve,base-ref}.ts`, `src/git/{advance (new),bind,index}.ts`, `src/engine/{goal-watch,goal-finish,goal-publishes (new),schedule,projection,pr-watch,types-store,index}.ts`, `src/board/{goal-rows,goal-handlers,goal-act,goal-act-kind,contract-goal (new),board-rows,detail,schema-row,schema-detail,pr,contract,handlers,ui,changed-files,review,steps}.ts`, `src/ui/{goal-lane,goal-decision (new),lanes,pr-text,settings-*,types-setup,index}.ts`, `app/detail/goal/` (new), `app/detail/body/index.tsx`, `app/shared/chips/pr-chip.tsx`, `app/settings/field-list.ts`, `test/fakes/git.ts`, `test/sim/{pr-gh,goalpr-world,goalpr.sim.test}.ts`, `test/integration/{goal-branches,git}.integration.test.ts`.

### Branch feat/review-lane: the Review lane and the check before Review (ADR 0082, 0083, `REPORT-reviewlane.md`)

- Phase A: role and lane Review (`reviewActionsOf`, `src/spec/review-actions.ts`), row field `review` with the marks (`src/precheck/`, `src/board/review-row.ts`), header «Review: N», card marks, recommendation, «Принять» / «Вернуть» (`app/review/`).
- Phase B: the check before Review in `evaluate` (`src/precheck/gate.ts`, `src/effects/evaluate-precheck.ts`), `preCheck` in the task data, table `review_returns` (migration id 36), the card notice and `reviewReturnDismiss`, the quiet Review toast, the return toast, the push from the second return (`src/notify/returns.ts`), port `marksApply` (`src/engine/marks-apply.ts`).
- Phase C: the evaluator's optional `howToCheck`, `unchecked`, `risks` (`src/evaluator/review-packet.ts`, prompt rule, `checkSectionOf`), kept in `preCheck`; the grounded recommendation and «Проверить: N шагов» on the card; RPC `reviewDecision` (`src/board/review-decision*.ts`) and the panel section `app/detail/review-packet/`.
- Phase E (visual): one control box for every toolbar button and counter (`CONTROL_BOX`, `pillClass` in `app/shared/`), «⋯» on the toolbar as a default button, «Найти незаконченное» back on the toolbar, one wait figure per lane header (`laneFigure`) and a title that never wraps, no empty notices strip, the Inbox line aligned with the toolbar, «Принять все рекомендации» aligned with the cards. Screenshots (simulation): `thread-storage/thr_qn47vd4qvy/review-lane-shots/`.

### Branch feat/watchdog: a watchdog for running tasks that hang (ADR 0086, `REPORT-watchdog.md`)

- `src/watchdog/` (new): on the projection pass, through the plugin observer, at most every `stuckCheckMinutes` (default 60; first look one interval after start) it looks at tasks in a `runningStage`. No sign of life for `stuckAfterHours` (default 4; signs: the open stage visit, a counter move seen by the plugin, its own nudge, the builder thread's newest event) → one nudge per stage visit: a message to a silent builder, `lifecycle.failed` for a builder thread in error or gone, a comment for a hanging effect or an idle stage. Mark `data.stuckNudge = { visit, at }` (core `update`, the counter does not move). Still stuck after it → internal `block` with «Задача зависла: …», fenced on the counter; it replaces a running effect. Push only via the needs_human announce.
- Project setting `watchdog` (`on` default, `off`; CLI `--watchdog`, settings form). Plugin settings `stuckAfterHours`, `stuckCheckMinutes`.
- `Threads.lastEventAt` (bb: `threads.events.list` desc limit 1, `createdAt`).
- Touches: `src/watchdog/` (new), `src/settings/{watchdog-mode (new),schema,defaults,flags,index}.ts`, `src/cli/settings-{options,input,rows}.ts`, `src/ui/{settings-form,settings-fields,types-setup}.ts`, `app/settings/field-list.ts`, `src/flow/types-data.ts`, `src/threads/{types,bb,fake}.ts`, `src/effects/noop-ports.ts`, `src/server/{index,observer}.ts`, `test/sim/watchdog{-world,.sim.test}.ts`.

### Branch fix/outage: a dropped link does not stop a task (ADR 0087–0089)

- Fix 1 (ADR 0087): a step that loses the link to the project's machine (verify, claim, workdir) waits in its stage
  (`machineWait` in data); the engine runs the stage again once bb says the machine is connected, with a backoff, one
  comment opens the outage and one line closes it, no brief or push. After `machineWaitHours` (plugin setting,
  default 2) without the machine the task goes to Needs you once with a plain Russian reason. Older parks on a lost
  link are taken over and sent back by the new internal effect `machineResume`. Card line «ждёт сервер …, N мин».
- Touches: `src/effects/{machine-wait,machine-aware,verify,verify-lost,claim,workdir,ports,index}.ts`,
  `src/engine/{machine-check,machine-legacy,machine-park,machine-text,machine-wait,machine-watch,outage,self-healing,projection,plugin,ports,types,types-store,index}.ts`,
  `src/versions/{machine-resume,dispatch,union,shown,types}.ts`, `src/machines/` (new), `src/flow/{types-data,index}.ts`,
  `src/engine-health/parked.ts`, `src/board/{machine-line,board-rows,detail,schema-row,schema-detail}.ts`,
  `src/server/{index,engine-host}.ts`, `app/board/card-body.tsx`, `app/detail/editors/index.tsx`,
  `test/sim/{e2e-world,outage-link.sim.test}.ts`.
- Fix 2 (ADR 0088): checks and the install run one at a time per machine (`src/machine-lock/`, `src/effects/heavy.ts`);
  a waiting task's card says «ждёт очереди на проверку: идёт TP-33». The outage retry and the return of an older park
  wait for a free `maxRunning` slot of the project (`src/engine/slot.ts`).
- Touches: `src/machine-lock/` (new), `src/effects/{heavy (new),checks,verify-inspect,claim-steps,ports}.ts`,
  `src/engine/{slot (new),outage,machine-watch,ports,types}.ts`, `src/board/{machine-line,types}.ts`,
  `src/server/{index,engine-host}.ts`, `test/sim/{e2e-world,outage-lock.sim.test}.ts`.
- Fix 3 (ADR 0089): checks and the install run detached on the machine (`src/detached/`), keyed by task, step,
  command hash, stage visit and HEAD under the worktree's git dir; a dropped link, a wait for the machine or an
  engine restart reads the same run, a second copy never starts, stale runs start again, old HEADs are cleaned up.
  Plugin setting `detachedChecks` (default on).
- Touches: `src/detached/` (new), `src/effects/{heavy-run (new),checks,claim-steps,ports}.ts`,
  `src/engine/{ports,types}.ts`, `src/machines/settings.ts`, `src/server/{index,engine-host}.ts`,
  `test/sim/{e2e-world,outage-detached.sim.test}.ts`.

### Branch fix/accept-all: «Принять все рекомендации» without errors (ADR 0074, `REPORT-acceptall.md`)

- Cause of «Rpc input validation failed» (TPG-2): the built-in rework is marked by the layout as taking no text, so
  the briefer left its message empty and the card sent `requestChanges` with an empty comment, which the RPC schema
  refuses. Now `commentNeeded` (NeedsComment or built-in rework) decides: the briefer is told the rework takes text,
  and an empty message sends the option's «label: outcome» (card, panel and owner rules alike, `ownerSubmission`).
- Cause of «Откройте задачу…» (TPG-4/5/6): `detachedActions.investigate` refused by design. It now runs the
  investigate RPC (the task panel needs no input either) without opening the thread; «the investigation is
  starting» counts as started.
- The panel: compact rows, «Изменить ▾» in place, «Нужно посмотреть самому» at the bottom, «Принять N рекомендаций»,
  «Снять все / Отметить все», progress, summary, applied rows leave, «Повторить»; refusals in plain Russian.
- Touches: `app/attention/{accept-panel,accept-row,use-accept,load}.tsx|ts`, new `app/attention/{accept-head,
  accept-options,accept-result,bulk,bulk-run}`, `app/detail/detached-actions.ts`, `app/detail/banner/briefed-card.tsx`,
  `src/ui/{accept-all,accept-all-run,decision-owner,index}.ts`, new `src/ui/{accept-look,accept-refusal,
  accept-summary,comment-needed,accept-fixtures}.ts`, `src/briefer/facts.ts`, `tsconfig{,.plugin}.json` (the sim
  imports app code, so it builds under the plugin config), `test/sim/acceptall{.sim.test,-world,-detail}.ts`.

