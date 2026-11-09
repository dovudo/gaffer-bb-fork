# REPORT review: запасной ревьюер, модели по стадиям, токены и бюджет

Ветка `feat/review`, коммит `feat(review): fallback reviewer, ...`. ADR 0043 и 0044 (Proposed), `FORK.md` (четвёртая волна), `README.md` (настройка `tokenBudget`).

## Что сделано

1. **Запасной ревьюер** (`src/effects/ai-review-reviewers.ts`, `ai-review-run.ts`, `params.ts`). Параметр `reviewers` (по умолчанию `codex/gpt-6.1-sol`, затем `claude-code/claude-opus-5-5`); старые `provider`/`model` задают основного; `fallback: false` оставляет только первого. Ревьюер пропускается, если: совпал с моделью сборщика (пресет треда сборки), провайдер выключен или модели нет в каталоге (`pickModel` из `src/import/models.ts`), тред не запустился (нет хоста, авторизация), тред закончился `error`/`gone`. Тред, который работал, но не ответил (таймаут, ожидание одобрения), не заменяется. Запасной всегда в новом треде без контекста сборщика. Комментарий: «Ревью выполнил запасной ревьюер <model>: основной недоступен — <причины>». Все недоступны или запасной отключён: `needs_human` (как раньше; при единственном кандидате тексты причин прежние).
2. **Модели по стадиям.** `preset` у `build` и `investigate` (`target.ts`, `spawn.ts`); без него пресет проекта. Несуществующий пресет отклоняется в `applyChecks` (`flow validate`, apply, preview) строкой `effects.<имя>.params.preset: preset "x" not found ...`.
3. **Учёт токенов.** `Threads.tokens(threadId)` читает `thread/tokenUsage/updated` (`total.totalTokens`, как в `src/import`). `task_threads.tokens` (миграция 12) хранит последний накопленный итог треда и обновляется только вверх. Считаются треды сборщика, ревьюера, investigate; справочные (`REFERENCE_PRESET`) нет. Читается после хода: событие idle/failed (`lifecycle/budget.ts`), ревью сразу после ожидания, `build`, если агент уже закончил. Карточка: `boardRow.tokens` и `tokenLimit` (`12.3k / 250k`), детали: `task.tokenUsage` (по тредам) и раздел «Tokens» в панели.
4. **Бюджет.** Настройка `tokenBudget` (CLI `--token-budget`/`--clear-token-budget`, форма настроек). Превышение (строго больше) после хода: внутренний эффект `overBudget` (на каждой стадии, как `displace`) останавливает треды задачи, пишет комментарий и переводит в `needs_human` с причиной «Превышен бюджет токенов: X из Y» и запоминает стадию (`data.budgetStage`). RPC `continueBudget {key, limit}`: лимит должен быть целым и больше израсходованного; пишет `data.tokenLimit` и вызывает внутренний `budgetResume` (возврат на прежнюю стадию, её `onEnter` запускается снова). Один раз на превышение: вызов только когда нет бегущего эффекта и задача не у человека.

## Отступления от задания (решения)

- **Идемпотентность «по треду и ходу»**: события не несут id хода, но bb присылает накопленный итог треда, поэтому ключ = тред, значение = максимум. Повтор, replay, запоздавший меньший итог ничего не меняют.
- **`preset` только у `build` и `investigate`.** `rework`, `rebuild`, `retry`, `workdir` агентов не запускают (идут в стадию сборки), параметр у них был бы пустым. Поэтому «ops build» = `build` с `noGit`.
- Проверка «ревьюер не модель сборщика» применяется ко всем кандидатам, включая основного (раньше не проверялась). Если сборщика определить нельзя, проверка пропускается.
- Остановка во время ревью: вердикт ревьюера сохраняется комментарием («not applied»), после «Продолжить» ревью идёт заново тем же кругом.
- Агент в середине хода не прерывается: остановка после хода, пересёкшего лимит.

## Файлы
Новые: `src/effects/{ai-review-reviewers,ai-review-run,budget}.ts`, `src/usage/index.ts`, `src/lifecycle/budget.ts`, `src/engine/budget.ts`, `src/versions/{budget,checks-preset}.ts`, `src/store/sql-migrations-usage.ts`, `src/threads/{catalog,tokens}.ts`, `src/board/{budget-actions,token-fields}.ts`, `src/ui/tokens.ts`, `app/detail/body/tokens-section.tsx`, `test/sim/*`, ADR 0043/0044.
Изменённые (где есть риск конфликтов при слиянии): `src/effects/{params,ai-review,ai-review-steps,build,investigate,spawn,target,ports,noop-ports,types,index}.ts`, `src/threads/{types,bb,fake}.ts` (в `Threads` два новых метода: `catalog`, `tokens`; любой другой фейк `Threads` в других ветках надо дополнить), `src/store/{sql,schemas,threads}.ts` (**миграция 12 в `migrations`, id = индекс: порядок при слиянии с ветками, добавляющими миграции**; `TaskThread` получил поле `tokens`, фикстуры на `toEqual` затронуты), `src/settings/{schema,defaults,flags}.ts`, `src/cli/settings-*.ts`, `src/ui/{settings-fields,settings-form,types-setup,index}.ts`, `app/settings/field-list.ts`, `src/versions/{types,union,dispatch,shown,index}.ts` (`InternalEffect`: два новых имени, тесты со списками внутренних эффектов), `src/engine/{index,apply-checks,types-store}.ts`, `src/lifecycle/{index,types}.ts` (`finish`: вызов `afterAgentTurn` до `submitOnIdle`; `autonomy` может трогать то же место), `src/server/events.ts`, `src/board/{contract,handlers,inputs,input-types,schema-row,schema-detail,board-rows,detail}.ts`, `src/flow/types-data.ts` (`tokenLimit`, `budgetStage`), `src/import/{bb,models}.ts` (каталог и чтение токенов вынесены в `src/threads`), `vitest.config.ts` (добавлен `test/sim/**/*.sim.test.ts`; у всех веток строка одинаковая), `app/board/card-body.tsx`, `app/detail/{body,task-actions}/*`, `FORK.md`, `README.md`, `docs/adr/README.md`.

## Тесты
- `npx --no-install vitest run src --exclude 'src/core/**' --exclude 'src/server/**'`: 211 файлов, 1195 тестов, зелёные (включая `test/sim`: `npx --no-install vitest run test/sim`, 25 тестов).
- `tsc --noEmit`, `tsc --noEmit -p tsconfig.plugin.json`, `biome check .`: чисто. `src/core`, `src/server` и `test/integration` (Postgres) не запускались, по правилам.
- Новые модульные: `src/usage/usage.test.ts`, `src/ui/tokens.test.ts`, `src/versions/checks-preset.test.ts`, дополнения в `store/threads`, `cli/settings`, `ui/setup`, `effects/ai-review`.

## Симуляция `test/sim/review.sim.test.ts` (реальный store, fake-core, зарегистрированные эффекты, fake-треды bb)

| Сценарий | Ожидалось | Фактически |
|---|---|---|
| Codex доступен | ревью Codex, без пометки | совпало |
| Codex нет в каталоге, PASS | Claude, новый тред, комментарий о подмене с причиной | совпало |
| Codex нет в каталоге, FAIL | goto `building`, круг 1, пометка | совпало |
| Codex упал при запуске (auth) | Claude, причина в комментарии | совпало |
| Тред Codex закончился error | тред остановлен, Claude | совпало |
| Оба недоступны | `needs_human`, обе причины, 1 тред (сборщик) | совпало |
| Запасной отключён | `needs_human`, причина основного | совпало |
| Запасной = модель сборщика | пропущен с пометкой, `needs_human` | совпало |
| Replay ревью | второй ревьюер не запускается, комментарий один | совпало |
| `preset` на build / на investigate | спавн с пресетом стадии | совпало |
| Без `preset` | пресет проекта | совпало |
| Неизвестный preset в flow | отклонён в `applyChecks` | совпало |
| Токены по раундам сборки и ревью | сумма по тредам (900 + 300), итог заменяет, не складывается | совпало |
| Повтор / replay / запоздавший меньший итог | без изменений | совпало |
| Справочный тред | не считается, бюджет не срабатывает | совпало |
| Replay эффекта ревью | токены ревьюера записаны один раз | совпало |
| Бюджет превышен посреди сборки | `overBudget`, `needs_human`, причина «1200 из 1000», стадия `building`, соседний живой тред остановлен, `built` не вызван | совпало |
| Второе событие остановленного треда | ничего (счётчик ядра и комментарии те же) | совпало |
| «Продолжить» с лимитом не выше расхода | отказ | совпало |
| «Продолжить» с 5000 | возврат в `building`, `tokenLimit` 5000, билд подруливает тред; затем `built` | совпало |
| Второе «Продолжить» | отказ (не остановлена бюджетом) | совпало |
| Бюджет не задан | ничего не происходит | совпало |
| Idle при работающем эффекте | не срабатывает, токены записаны | совпало |
| Агент закончил до события idle | проверяет сам `build` | совпало |
| Ревьюер исчерпал бюджет | вердикт комментарием, `needs_human`, стадия `ai_review` | совпало |

## Мутационные проверки (временно ломал код, смотрел падение теста, возвращал)
максимум токенов заменён перезаписью (3 теста падают); отключён запасной (8); игнорируется preset стадии (3); бюджет не срабатывает (4); справочные треды считаются (1, юнит); лимит не проверяется (1); пропуск модели сборщика убран (1); проверка preset в flow убрана (1); проверка бюджета в `build` убрана (1); в ревью убрана (1); срабатывание без проверки эффекта/стадии (2). **Выжил один мутант**: убрать `return` после `afterAgentTurn` в `lifecycle/index.ts`. Он эквивалентен: `submitOnIdle` и так выходит, раз `overBudget` уже занял эффект. Оставлено как страховка.

## Не проверено
- Живые bb и Postgres: `Threads.tokens`/`catalog` реализованы по SDK (`threads.events.list`, `providers.list/models`) и тем же кодом, что у импорта, но на живом bb не запускались. Реальные id провайдера `claude-code` и модели `claude-opus-5-5` в каталоге bb не проверены (читающие команды живого плагина не запускал).
- Интерфейс (`app/*`): типы и сборка проходят, в браузере не смотрел (карточка с токенами, раздел «Tokens», поле «Token budget», кнопка «Continue with new limit»).
- Поведение при смене flow-версии (миграция) для задачи в `needs_human` с `budgetStage`: стадия, которой нет в новой версии, оставляет задачу в `needs_human` с причиной.

## Решения для человека
- Нужен ли предупреждающий порог (например 80%) до остановки.
- Запасной по умолчанию `claude-opus-5-5` с `reasoning: high`: не слишком ли дорого для запасного (можно задать `reviewers` с `reasoning`).
- Стоит ли учитывать токены в `needs_human`-режиме investigate (сейчас учитываются, остановку не вызывают: задача уже у человека).
- Предлагаемых flow-файлов нет: `claude-sol.flow.json` работает как есть (по умолчанию появляется запасной ревьюер); `preset` на стадиях и список `reviewers` добавляются в flow по желанию.
