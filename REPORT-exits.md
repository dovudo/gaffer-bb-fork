# REPORT-exits: у каждой стадии есть выход, ошибка эффекта видна человеку, фейки не мягче ядра

Ветка `fix/exits`. Ядро (`gaffer-stack/gaffer`) и `gaffer-stack/flows/*` не тронуты.

## Что сделано

**1a. Выходы (flow).** Предлагаемые файлы: `flows-proposed/claude-sol.v6.flow.json` и `flows-proposed/ops.v2.flow.json` (применяет координатор).
- `approval`: `gateRetry` (goto approval, «Повторить решение об одобрении»), `toReview`, `cancel`. `prRetry` сюда не добавлен намеренно: он перепрыгивает шлюз автоодобрения.
- `pr_opening`: `prRetry`, `toReview`, `cancel`. `merging`: `mergeRetry` (goto merging, «Слить заново»), `toReview`, `cancel`.
- `ai_review`: `aiRetry`, `toReview`, `stop`, `backlog`, `cancel`.
- `claiming`, `building`, `verifying`, `planning`: новое действие `toHuman` («Передать мне») + `cancel`; в ops `preparing`, `working`: `toHuman`.
- `aiRetry`, `toReview`, `toHuman` теперь блок `stopThen` (останавливает треды и убирает копию ревьюера): повтор из зависшего ревью не оставляет рабочий тред. В `needs_human` они работают так же.
- `stopThen` в `needs_human` пишет причину «Передано человеку вручную: агенты остановлены» (`src/effects/simple.ts`).
- Тест `src/cli/flow-proposed-exits.test.ts`: оба файла проходят `flow validate`; у каждой стадии с `onEnter` есть действие, ведущее в `canceled`, и действие, ведущее в `needs_human` или `review` (через `actionTarget`).

**1b. Видимая ошибка.** `effectError {effect, message}` в строке доски (`boardRow`) и в деталях; красная строка на карточке (`app/board/card-body.tsx`) и в деталях (`status-sections.tsx`), текст — `effectErrorLine` (`src/ui/effect-error.ts`). `needsYou(row)` считает карточку с `effectError` требующей человека; `attention.needsHuman` включает такие задачи. Откуда берётся: `shownFailure` (`src/engine/failed.ts`) — текущая ошибка (см. ниже) или, в `needs_human`, `data.effectError`, записанная при парковке.

**Что такое «текущая ошибка».** Ядро хранит `lastError` и не снимает его успехом другого эффекта, поэтому «lastError есть и стадия не needs_human» ложно срабатывало бы на старых ошибках (после «В ревью» задача снова парковалась бы). `currentFailure` требует: ничего не бежит; ошибка — эффекта `onEnter` этой стадии (успех стёр бы её) либо действия этой стадии, выполненного после входа (`counter > enteredAt (+1 при onEnter)`); имя `enter` читается как `onEnter` закреплённого flow.

**1c. Авто-страховка.** `parkFailed` (`src/engine/park-failed.ts`), вызывается в проекции раньше `followStage`/наблюдателя: под ключом проекта пишет `reason = «Эффект <имя> упал: <сообщение>»` и `effectError`, зовёт внутренний `block` с `expectedCounter` и `requestId park:<task>:<counter>`, пишет системный комментарий. После парковки стадия `needs_human`, `lastError` остаётся и повторно не парковывается; не принятый вызов откатывает запись. Уведомление уходит штатным наблюдателем (причина в заголовке).

**2. `budgetStage`.** Снимается: (а) в диспетчере (`leaveMarks`, `src/versions/results.ts`) любым результатом с `goto` не в `needs_human` — `toReview`, `aiRetry`, `prRetry`, `answer`, `adopt`, `markMerged`, `cancel` и т. д.; (б) в `needsHuman()` (`src/effects/shared.ts`) вместе с `effectError`. Бюджетный парк (`budgetStopResult`) и `budgetResume` не затронуты.

**3. Строгие фейки.** `test/fakes/context.ts`: повтор имени шага в одном запуске бросает `step name "…" used twice in one effect`; результат шага проходит через JSON; повторный запуск того же эффекта — `context.rerun()` (общее хранилище результатов, новый учёт имён). Заодно фейковое ядро (`core.ts`, `core-hooks.ts`) теперь ведёт `enteredAt` и снимает `lastError` успехом того же эффекта (ADR 0013), как настоящее. Убран мягкий `replayContext` из `test/fakes/agent-ports.ts` (заменён `fakeContext(...).rerun()`).

### Что выявило ужесточение
Повторов имён шагов в **коде эффектов** не найдено: 389 тестов на `fakeContext` и все симуляции (где ядро уже было строгим) проходят; статический обход всех `run.step(...)` (включая `say`, циклы `merge-*`, `ai-review-*`, `plan`) новых повторов не показал (единственный реальный, `tokens: <тред>` в `aiReview`, исправлен до этой ветки). Выявлены дефекты **тестов** (они «повторяли» эффект тем же контекстом, чего ядро не допускает):

| Тест | Что было |
|---|---|
| `src/effects/merge.test.ts` «merges once and notes once when replayed» | второй запуск тем же контекстом |
| `src/effects/open-pr.test.ts` «a replay reuses every finished step» | то же |
| `src/effects/settings.test.ts` «reads the store task id once per launch» | то же |
| `src/effects/verify.test.ts` «uses the project's checks…, and replays the snapshot» | второй запуск **молча** падал внутри `verify` (его `catch` парковал задачу), поэтому тест проходил, не проверяя реплей |
| `src/effects/agent.test.ts`, `src/effects/ai-review.test.ts` | собственный мягкий `replayContext` отдавал прошлый результат при повторе имени в одном запуске |
| `test/sim/pr-session.ts` (`replay`), `test/sim/review.sim.test.ts` (2 теста) | один контекст на два запуска |

Все исправлены переходом на `rerun()`; ни один тест не ослаблен.

## Тесты

Команды (все зелёные):
- `npx --no-install tsc --noEmit`, `npx --no-install tsc --noEmit -p tsconfig.plugin.json`, `npx --no-install biome check .`
- `vitest run src/effects src/blocks src/versions src/engine src/board src/ui src/spec src/flow src/notify src/cli src/lifecycle src/autonomy src/remote src/plan src/deps` — 206 файлов, 1215 тестов.
- `vitest run src/store src/settings src/server src/import src/usage src/threads src/git src/script src/setup src/prompt src/rpc src/review src/pr src/core src/index src/ui test/sim` — 92 файла, 609 тестов (все симуляции: e2e, pr, planner, autonomy, review, exits).
- `test/integration` не запускался (по правилам).

Новые тесты: `src/engine/failed.test.ts`, `src/engine/park-failed.test.ts`, `src/versions/results.test.ts`, `src/effects/hand-over.test.ts`, `src/effects/fake-context.test.ts`, `src/board/effect-error.test.ts`, `src/ui/effect-error.test.ts`, `src/cli/flow-proposed-exits.test.ts`, `test/sim/exits.sim.test.ts` (20 сценариев).

### Мутационные проверки (изменение убрано — тест красный — возвращено)
| Мутация | Результат |
|---|---|
| проекция не зовёт `parkFailed` | 8 из 20 сценариев сима красные |
| диспетчер без `leaveMarks` | 4 красных (бюджет) |
| `needsHuman()` не снимает метки | `hand-over.test.ts` красный |
| `currentFailure` без условия `counter > entered` | красные `failed.test.ts` и сим «approve упал → В ревью» (повторная парковка) |
| `currentFailure` без проверки «ничего не бежит» | 9 красных |
| `stopThen` без причины в `needs_human` | красный |
| `fakeContext` без проверки повтора / без JSON | красные `fake-context.test.ts` |
| `attentionOf` не считает упавшие | красный |
| `needsYou` не учитывает `effectError` | красный |
| `approval` без `cancel` в v6 | красный `flow-proposed-exits` |
| парковка не пишет `effectError` | красный сим |

## Симуляция (`test/sim/exits.sim.test.ts`, flow v6, мир `e2e-world.ts`)
Мир дополнен (поведение прежних сценариев не менялось): опции `flow`, `world.coreFails` (исключение эффекта записывается как `fail()` ядра: `lastError`, эффект снят), `world.throwIn` (исключения эффекту по запускам), `world.execThrows` (бросает git-команда), `world.passesOff` (проекция не идёт — состояние «ещё не припаркована»).

| Сценарий | Ожидание | Факт |
|---|---|---|
| исключение в `gate` (git rev-parse бросает) | `needs_human`, причина «Эффект gate упал: …», 1 комментарий, 1 уведомление с причиной, PR не открыт, строка и детали с `effectError`, `attention.needsHuman=1` | как ожидалось |
| повторные проходы проекции по той же ошибке | счётчик не растёт, 1 комментарий, 1 уведомление | как ожидалось |
| исключение в `openPr` → «Открыть PR заново» | `needs_human` → `pr_open`, `lastError` снят успехом, `effectError` снят при выходе | как ожидалось |
| `openPr` упал дважды подряд | два парка (по комментарию), на третьем проходе PR открыт, один `gh pr create` | как ожидалось |
| `openPr` упал, проекция не идёт | в `pr_opening` строка/детали с ошибкой, `attention` её считает, действия `prRetry, toReview, cancel`; `prRetry` открывает PR; после возврата проекции ничего не паркуется | как ожидалось |
| то же, выход «В ревью» | `review`, повторной парковки нет (старая ошибка не своей стадии), `approve` открывает PR | как ожидалось |
| то же, выход «Отменить» | `canceled` | как ожидалось |
| `merge` бросает при `delivery=merge` → «В ревью» → одобрить | `needs_human` «Эффект merge упал…», main не двигался, затем `done`, main = проверенный коммит | как ожидалось |
| `merge` бросает, проекция не идёт → `mergeRetry` | в `merging` видна ошибка, действия `mergeRetry, toReview, cancel`, слияние проходит, `lastError` снят | как ожидалось |
| `approve` бросает в `review` → «В ревью» | парк один раз; возврат в `review` не парковывается заново, повторное одобрение проходит | как ожидалось |
| `aiReview` бросает, проекция не идёт → `aiRetry` | ошибка видна в `ai_review`, действия `aiRetry, toReview, stop, backlog, cancel`; повтор проходит до `pr_open`, один рецензент | как ожидалось |
| `aiReview` бросает, проекция идёт | парк «Эффект aiReview упал: …», `aiRetry` из `needs_human` проходит | как ожидалось |
| `needs_human` со старым `lastError` | счётчик, комментарии, уведомления, причина не меняются после 3 проходов | как ожидалось |
| `building` со старой ошибкой чужого эффекта | не паркуется, `effectError` нет | как ожидалось |
| повтор эффекта, пока он ждёт запуска, а `lastError` ещё старый | проходы во время `gateRetry`/`gate`/`openPr` не паркуют | как ожидалось |
| `building` → «Передать мне» | `needs_human`, причина «Передано человеку вручную…», треды остановлены | как ожидалось |
| все стадии с `onEnter` в зарегистрированном flow | у каждой есть `cancel` | как ожидалось |
| бюджет: остановка в `ai_review` → `toReview` → `approve` → PR влит | `budgetStage` снят при `toReview`, в конце `stoppedByBudget=false`, `continueBudget` отказывает | как ожидалось |
| бюджет → `markMerged` | `done`, `stoppedByBudget=false` | как ожидалось |
| бюджет → `toReview` → `openPr` упал | `needs_human` без `budgetStage`, `continueBudget` отказывает | как ожидалось |

## Не проверено
- Живой прогон (сборка/перезагрузка плагина — у координатора). Интеграционные тесты с Postgres не запускались.
- Настоящее ядро: поведение `lastError`/`enteredAt`/`counter` прочитано в `gaffer/src` (`run/fail.ts`, `run/finish.ts`, `transitions/*`), но парковка проверена на фейковом ядре.
- Вид красной строки в браузере (компоненты `app/` без тестов; типы и сборка проходят).

## Решения для человека / замечания координатору
1. Применить `claude-sol.v6` и `ops.v2` (`bb gaffer-bb flow apply`); названия стадий не менялись. До применения страховка (1c) и видимость (1b) уже работают на v5: выходы появятся только с v6.
2. Встроенный `KANBAN_SPEC` (`merging: actions: []`) не менял: на нём держатся записанные характеризационные тесты и понятие `builtIn`. Задача на встроенном flow без закреплённой версии при падении `merge` будет припаркована страховкой, но кнопок в `merging` не получит.
3. `approval` без `prRetry` — решение (иначе обход автоодобрения); если нужен, добавить действие.
4. `aiRetry`/`toReview` теперь останавливают треды задачи (`stopThen`): в `needs_human` и `review` это безвредно, но отличается от прежнего `goto`.
5. После выкладки первый проход проекции припаркует и зависшие сейчас задачи с «текущей» ошибкой (например ревью в `ai_review` с повтором имени шага): им придёт уведомление.
6. ADR (0048+): страховка парковки по `lastError` и определение «текущей ошибки»; снятие `budgetStage`/`effectError` при выходе из `needs_human`; обязательность выхода у стадий с `onEnter`; строгость `fakeContext`.

## Места конфликтов при слиянии
- Flow-файлы: новые `flows-proposed/claude-sol.v6.flow.json`, `ops.v2.flow.json` (ветка opsplan меняет поток ops: действие `toHuman` и списки действий `preparing`/`working` надо свести вручную; v6 собран из v5 после ветки pr/autonomy/planner).
- `src/board/{attention,board-rows,detail,schema-row,schema-detail}.ts` (prwatch может трогать `pr`/`attention`).
- `src/effects/shared.ts`, `src/effects/simple.ts`, `src/engine/{projection,index}.ts`, `src/versions/{dispatch,results}.ts`, `src/flow/{types-data,index}.ts`, `src/ui/{needs-you,index}.ts`, `app/board/card-body.tsx`, `app/detail/body/status-sections.tsx`.
- Тестовая инфраструктура: `test/fakes/{context,core,core-hooks,agent-ports}.ts` (любой новый тест, повторяющий эффект тем же `fakeContext`, должен использовать `rerun()`), `test/sim/{e2e-world,pr-session,review.sim.test}.ts`, а также `src/effects/{merge,open-pr,settings,verify,agent,ai-review}.test.ts`.
