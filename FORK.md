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

## Сборка и перезагрузка

```sh
cd gaffer-stack/gaffer-bb
npx biome check . && npx --no-install tsc --noEmit && npx --no-install tsc --noEmit -p tsconfig.plugin.json
npx vitest run            # интеграционные тесты с Postgres/сокетами падают внутри песочницы агента — см. отчёт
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
