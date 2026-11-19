# ADR 0041: Import unfinished threads

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md). The analysis, apply and start flow is replaced by ADR 0063; the scan rules and settings stay.

## Context

Sessions pile up in bb: threads that stopped half way, with the remaining work only in their last output and
kanban note. The person wants one action that turns them into Gaffer tasks they can run, without spending
a strong model on threads that are plainly finished, and without anything starting on its own.

## Decision

Three stages, `src/import/` (pure logic and ports) with a bb adapter (`bb.ts`) and the server wiring
(`src/server/imports.ts`); RPCs `importScan`, `importAnalyze`, `importRun`, `importApply`, `importStart`
(`src/board/contract-import.ts`); the board button "Разобрать незавершённое" (`app/page/import-panel.tsx`).

- **A. Scan, no model** (`selectThreads`): root threads, not archived or deleted, visible, not spawned by
  Gaffer (`originPluginId gaffer-bb`: builders, reviewers, analysts), not attached to a Gaffer task, updated
  in the last N days (14). Running (`active`) roots are listed apart and never analysed. Each candidate
  carries its bb project, title, status, kanban column and note (kanban plugin `board_get`, read only) and
  the last 1500 characters of `threads.output`.
- **B. Triage on a cheap model**: one thread for all candidates; strict JSON (`id`, `незавершено`
  да|нет|неясно, `состояние`, `тип` код|операции|исследование, `проектная_подсказка`, `уверенность`), every
  id exactly once. An invalid answer stops the run: no stage C, no tasks.
- **C. Proposals on a strong model**: only `да`/`неясно`, with B's summary and a longer tail (6000 chars) and
  the Gaffer project list; strict JSON (`решение`, `проект`, `заголовок`, `описание`, `поток`).
- Models: settings `importCheapModels`, `importStrongModels` (`provider/model` per line, defaults
  haiku → terra → luna and opus → sol). Each list takes the first model whose provider is available, loads
  its models (no `modelLoadError`, e.g. `auth_required`) and offers it. Both are picked before anything
  starts; none available is an error and nothing runs. The UI shows the models used, how many were given
  to each stage, how many B dropped, and total tokens from `thread/tokenUsage/updated` when bb has them.
- Analysts run on this machine in an empty directory of the plugin's data (`import-analyst`), filed under
  the bb project of `importAnalystProject` (else the first linked, configured project). They need no repo.
- **Apply** creates the checked proposals through the board's `createTask` in the backlog, attaches the
  source thread as `imported` with live status idle (never `data.threadId`, never stopped while idle) and
  writes a context comment. A thread already attached is skipped. Nothing starts.
- **Start** is a separate button with a second-press confirm and a count ("запустится агентов: N"); it
  runs each task's own `start` like `bb gaffer-bb action <key> start` (at most 20).
- The run lives in plugin KV (`import:last`); a run interrupted by a reload reads as stale.

Operations without git: a block `workdir` makes `<worktreeRoot>/<key>` on the project's machine and marks
the task `noGit`; `build` then runs the agent there with plain rules (no branch, no commits). With it
`flows/ops.flow.json` is backlog → preparing (workdir) → working (build) → check (person) → done.

## Consequences

- An attached source thread leaves later scans (it is attached); detach it to see it again.
- Proposals name projects by prefix; the person picks or fixes the project per row before creating.
