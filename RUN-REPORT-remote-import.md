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

## Фаза 2. Проект на выбранной машине (сервер)

**Сделано:**
- Настройка проекта `machineId` (id хоста bb; пусто = эта машина) рядом с существующей `repoPath`.
  CLI: `settings set --machine <id>` / `--clear-machine`, строка «Machine» в `settings show`, поле «Machine» в
  форме Settings. Миграции данных не требуется: настройки хранятся как переопределения поверх значений по
  умолчанию, старые записи читаются как «эта машина» (тест в `src/cli/settings.test.ts`).
- Серверная часть плагина `bb.host` (`host.ts`, контракт `src/remote/contract.ts`): `run` (node-скрипт, shell-команда
  или программа с аргументами без shell; cwd, env, таймаут, отмена через сигнал вызова; код, сигнал, флаг
  таймаута, хвосты stdout/stderr), `exists`, `ping`. Файлы не выдаются. Хост переиспользует тот же исполнитель,
  что и локальные custom-эффекты (`runWith`).
- `remoteExec` (порт git) и `remoteScripts` (порт скриптов, проверки и custom-эффекты) поверх контракта.
- Маршрутизация (`src/remote/route.ts`, `Ports.route`): `block()` строит эффект на каждый запуск с портами машины
  проекта задачи, поэтому claim/worktree, build, verify (install, проверки), aiReview (diff, копия ревьюера),
  merge, revert, retry, rebuild, investigate и custom работают на машине проекта без правки самих эффектов.
- Агент и ревьюер запускаются на машине проекта; пресет, привязанный к другой машине, отклоняется с подсказкой
  (то же для локального проекта и пресета с удалённой машиной) — рабочая копия и агент не могут разъехаться.
- Также по машине проекта: список изменённых файлов на доске (`gitFor`), тред-черновик flow в Setup.
- `bb gaffer-bb machine check --project P`: отвечает ли хостовая часть, видны ли репозиторий и корень рабочих копий.
- Форма новой задачи (и «Все проекты») показывает «Машина: локально / dov-server»; в списке проектов у
  удалённых проектов дописано имя машины. RPC `projects` отдаёт `machine: { id, name }`.
- ADR `docs/adr/0040-projects-on-another-machine.md`; `skills/gaffer-bb/SKILL.md` дополнен.

**Как ставится серверная часть.** `bb plugin build .` выпускает `dist/host.js`; при перезагрузке плагина bb сам
раздаёт артефакт подключённым демонам, воркер поднимается при первом вызове. На `dov-server` ничего вручную не
ставилось: `machine check` сразу ответил `Host entry answers, linux, node v22.23.1 (/home/dov/.hermes/node/bin/node)`.

**Проверки:** `npx vitest run` → 239 файлов, 1281 тест, зелёные (новые: `src/remote/remote.test.ts` — 13,
`src/remote/host-entry.test.ts` — 2 через `experimental_createHostEntryHarness`, тесты настроек/проектов);
`tsc` (оба конфига) и `biome check .` чистые; утечек сегментов памяти нет (кроме живого Postgres движка, CPID 47792).

**Вживую на `dov-server` (`host_trbpquuuwa`):**
- Создан только `/tmp/gaffer-remote-demo`: git-репозиторий по образцу `demo` (`package.json`, `src/math.js`,
  `test/math.test.js`, `README.md`, `.gitignore` с `.gaffer-worktrees/`), коммит `ad11e70`, внутри каталог
  `.gaffer-worktrees` для рабочих копий.
- bb-проект `proj_8qq8inq9q4` «Gaffer Remote Demo» (`bb project create --root /tmp/gaffer-remote-demo --machine host_trbpquuuwa`).
- Gaffer-проект `RMT`: `--machine host_trbpquuuwa --worktree-root /tmp/gaffer-remote-demo/.gaffer-worktrees
  --preset claude-builder --verify tests="npm test"`, flow `claude-sol` v3 (версия 1 проекта).
- Задача RMT-1 «Add a cube function» → `start` → `review` за ~1,5 минуты:
  - рабочая копия `/tmp/gaffer-remote-demo/.gaffer-worktrees/RMT-1` на ветке `gaffer/rmt-1` (на сервере, `git worktree list`);
  - сборщик `thr_x7rg4w3chs` (claude-code) в окружении `env_4y86qa4gge`, `hostId: host_trbpquuuwa`, коммит `7815933`;
  - проверки `npm test` прошли на сервере («checks passed»; локально этого пути нет);
  - Sol-ревью: тред `thr_ageqn3fwxd` (codex, gpt-6.1-sol) в `env_suzarchhkf`, `hostId: host_trbpquuuwa`, путь
    `…/RMT-1.ai-review`; вердикт «round 1/2: passed»; копия ревьюера после ревью удалена.
  - approve/merge не нажимались. Локально (`/Users/dov/gaffer-worktrees`) ничего не появилось.

**Что осталось локальным (по замыслу):** движок (Postgres, DBOS), SQLite-хранилище плагина, все вызовы bb SDK
(треды, проекты, хосты), чтение файлов spec для `flow validate/apply` (на машине вызывающего), CLI.
**Не проверено вживую:** merge/revert на сервере (approve нажимать нельзя), custom-эффект со скриптом на сервере,
обрыв связи с сервером посреди шага (покрыто тестами: «machine …: …» как неуспешная команда).

**Где что лежит:** на сервере `/tmp/gaffer-remote-demo` (репозиторий + `.gaffer-worktrees/RMT-1`, ветка
`gaffer/rmt-1`); bb-проект `proj_8qq8inq9q4`; Gaffer-проект `RMT` (задача RMT-1 в `review`). Удалить: `bb gaffer-bb`
задачу отменить, bb-проект удалить в bb, `rm -rf /tmp/gaffer-remote-demo` на сервере.

**Решения для человека:**
- Менять машину проекта только когда его задачи стоят: машина читается при каждом запуске эффекта.
- Корень рабочих копий по умолчанию (`$TMPDIR/gaffer-bb-worktrees`) на macOS чистится системой так же, как
  сломавшийся Postgres. У `TPOPS` стоит именно он (я не менял). Стоит задать постоянный путь.
