# RUN-REPORT: удалённая машина, встроенное Sol-ревью, разбор незавершённых тредов

Дата: 2026-11-09. Репозиторий: `gaffer-stack/gaffer-bb` (локальный git, без пушей).

## Фаза 0. Неожиданная поломка: движок не стартовал

**Что нашёл.** `bb gaffer-bb status` → `Engine starting (failed: … initdb: directory ".../T/gaffer-bb-pg" exists but is not empty)`.
Postgres движка жил в `$TMPDIR/gaffer-bb-pg`. macOS чистит в `$TMPDIR` файлы, которых не касались несколько
дней: из каталога пропали `PG_VERSION`, конфиги, WAL и часть файлов таблиц (остались только каталоги и
135 файлов). Движок счёл каталог неинициализированным, а `initdb` отказался работать в непустом каталоге,
так что движок не поднимался совсем. Это не связано с моими изменениями (сбой был до первой сборки).

**Что сделал** (коммит `3586950`):
- Postgres теперь живёт рядом с базой плагина: `<каталог data.db>/postgres` = `~/.bb/plugins/gaffer-bb/postgres`.
- Здоровый старый каталог переносится один раз; каталог без `PG_VERSION`, но с файлами, переименовывается в
  `*.broken-<ms>` (ничего не удаляется), и движок инициализирует новый.
- Тесты `src/core/postgres.test.ts` (5 случаев).

**Последствие.** Состояние движка (core-задачи, DBOS) из старой базы не восстановимо. Задачи, комментарии,
треды, flow-версии и настройки лежат в SQLite плагина и целы. Связь задача→core-задача восстанавливается
сама (`ensureCoreTask` пересоздаёт core-задачу в стадии из SQLite при первом обращении). Данные core-задачи
(путь рабочей копии, ветка, тред сборщика, результат проверки) у задач, которые до сбоя были в работе, потеряны;
у задач GDM2 они пересоздаются при следующем запуске (claim переиспользует рабочую копию). Задачи `TPOPS` я не
трогал; их core-задачи пересоздадутся при первом действии над ними.
Сломанный каталог остался на месте (`$TMPDIR/gaffer-bb-pg`), его можно удалить вручную.

## Фаза 1. Встроенный шаг Sol-ревью

**Сделано** (коммиты `…` см. `git log`):
- Блок `aiReview` (`src/effects/ai-review.ts`, `ai-review-steps.ts`, `ai-review-wait.ts`; текстовая логика в
  `src/review/`). Diff читается только через порт git (`revParse`, `numstat`, `diffStat`), копия для ревьюера
  `<worktree>.ai-review` создаётся портом git (`addDetachedWorktree`). Ревьюер запускается через порт `Threads`
  на машине пресета проекта (после фазы 2 — на машине проекта), тред привязывается к задаче.
- Параметры блока (а не файл рядом со скриптом): `provider` (`codex`), `model` (`gpt-6.1-sol`), `reasoning`
  (`high`), `permission`, `maxRounds` (2), `waitSeconds`, `approvalGraceSeconds`, `skipDocsOnly`,
  `docsOnlyPatterns`, `onUnavailable` (`human` | `pass`, по умолчанию `human`), `author` (`Sol · AI review`).
- Порт из `review/ai-review.mjs`: промпт дословно, разбор `VERDICT:`/`SUMMARY:`, пропуск документации, счёт кругов,
  формат комментария `**AI review (gpt-6.1-sol), round N/M: passed|changes requested.**`. Тесты скрипта
  перенесены (`src/review/review.test.ts`, `src/effects/ai-review.test.ts`, 21 + 5 тестов).
- **Отличие от скрипта (решение):** если ревью не выполнено (нет настроек, не читается diff, не создаётся копия,
  ревьюер не стартовал, тред в ошибке/завис на подтверждении/не закончил за `waitSeconds`/удалён, пустой ответ,
  нет строки `VERDICT`), задача уходит в `needs_human` с причиной `AI-ревью не выполнено: …` и комментарием
  от имени ревьюера. Старое поведение («пропустить с комментарием») включается `onUnavailable: "pass"`.
  Исчерпание кругов тоже ведёт в `needs_human` (у скрипта — в ревью человеку с комментарием).
- Flow `gaffer-stack/flows/claude-sol.flow.json` теперь v3: `aiReview` — встроенный блок; в `needs_human`
  добавлены `aiRetry` («Повторить AI-ревью») и `toReview` («На ваше ревью без AI»). Прежний файл сохранён как
  `gaffer-stack/flows/claude-sol.v2.flow.json`.
- ADR `docs/adr/0039-built-in-ai-review.md`.

**Проверки:** `npx vitest run` → 237 файлов, 1264 теста, всё зелёное; `tsc --noEmit` (оба tsconfig) и
`biome check .` чистые; сегментов разделяемой памяти от тестов не осталось (`ipcs -m -a`: только чужой
`sphere-mig`, CPID 66789).

**Вживую (GDM2):**
- `flow validate` → `valid`; `flow apply --base 1` → версия 2, `flow migrate` → 5 задач на версии 2.
- GDM2-5 (существующая задача из бэклога, новая не создавалась) → `start`: claim → build → verify → `ai_review` →
  `review`. Комментарий `Sol · AI review`: «AI review (gpt-6.1-sol), round 1/2: passed. Summary: Adds square(n)…»;
  тред ревьюера `thr_hutvrkxjcy` («AI review GDM2-5 r1», пресет `ai-review`) привязан к задаче; копия
  `GDM2-5.ai-review` убрана.
- Искусственный отказ: тестовая копия flow с `model: "gpt-does-not-exist"` применена как версия 3, GDM2-5 →
  `rebuild` → … → `needs_human`, причина «AI-ревью не выполнено: the reviewer thread ended as error», комментарий
  «**AI-ревью не выполнено.** …». Не «passed».
- Откат: `flow rollback 2 --base 3 --mode migrate` → версия 4 (= v3); `aiRetry` → снова «passed», задача в `review`.
- approve/merge не нажимались.
