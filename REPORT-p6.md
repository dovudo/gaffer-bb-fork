# REPORT-p6: the owner's question queue (phase 6 of `docs/plans/autonomy-loop.md`)

Branch `feat/p6`, worktree `gaffer-stack/wt/p6`. ADR 0057. No dependency added, nothing pushed, no live data touched, no
`bb plugin build|reload|install`, `gaffer-stack/flows/*` and `flows-proposed/*` untouched. Phase 5 (sibling) not touched.

## What was done

1. **Table `owner_questions`** (`id, task_id, question, blocking, answer, asked_at, answered_at, source`), migration id 21,
   appended last in `src/store/sql.ts` (one statement: table and index). Store functions in `src/store/owner-questions.ts`.
2. **`ask <KEY> --question ... --non-blocking`**: records the question, writes an agent comment, parks nothing, replies with
   the plan's exact text. Without the flag unchanged (no row written). Same builder-thread checks; limit 10 open questions per
   task; the same open question twice is one row. The autonomy rules gained one bullet naming the flag.
3. **Evaluator verdict `owner` has `blocking`** (default `true`, so old reports behave as before). `false`: needs `next` that
   passes the `continue` rules, goes through the same `sendBack` (round counted, stall/drift/round limits apply), the question
   is recorded; `true`: stops as today and the question is recorded too. `gaffer_verdict` refuses `done` while a blocking
   question is unanswered or an unanswered question names (by id) a criterion that is not passed.
4. **Answers**: RPC `questionAnswer({id, answer})` (+ `questionList({key})`), CLI `answer <KEY> --question-id N --text ...`.
   One function `answerQuestion`: stored once + a user comment; then live builder thread, else (blocking, last one open)
   the flow's `answer` action through `checkedCall`, else the next round's start prompt (`## Answers from the owner`,
   only when there are answers, byte-identical otherwise). The existing `answer` effect also closes open blocking questions.
5. **Digest**: `createNotifier({ questions })`; one message "N questions wait for you (KEY-1, KEY-2)" after the 60 s window,
   re-sent no sooner than 6 h (`gaffer_notify_meta` rows), restart-safe, retry after a window on failure, off with notify off.
6. **UI**: `app/detail/questions/` (`Questions` section: asker, "Blocks the task" tag, age, answer box, Send, answered folded),
   chip `Questions: N` (`app/filter-bar/questions-count.tsx`) filtering to tasks with open questions, row field
   `openQuestions` (optional in the schema), blocking open question gives `attention` next to the pin's roles.

## Decisions (no questions asked)

1. **Tie of a question to a criterion** = the criterion id in the question text (`mentions`, as `next` is checked); no extra
   column, the table is the plan's. Matters only for owner-kind criteria (the only ones that may stay pending in a `done`).
2. **Answers in the next round**: every answered question of the task (latest ten, each cut), not only "new" ones: a fresh
   round has no memory and the answers are decisions; avoids a `delivered` column.
3. **Live thread** = the core task's thread, in a stage whose pinned spec has a `build` onEnter, alive in bb. A builder thread
   that idles while the evaluator works is not woken.
4. **Resume** only for a blocking question, when no other blocking question of the task is open; a refusal (stage without
   an `answer` action) leaves the answer stored with a note.
5. **Digest** counts non-blocking questions only (blocking ones park the task in an attention stage, already pushed), tasks the
   pass sees and not done/canceled. First pass after the window starts at the first pass that sees the questions.
6. **`attention`** gets `|| blocking open question` in `boardRows`; the sidebar counters (`attentionOf`) are unchanged.
7. A **blocking evaluator question** is recorded in the table as well as parking the task, so the panel can answer it.
8. Evaluator prompt: rule 4 left word for word (a test pins it); `blocking` is a separate paragraph.
9. `clipQuestion`/`MAX_QUESTION` moved to `src/autonomy/clip.ts` (re-exported) to avoid an import cycle effects -> autonomy -> engine.

## Files

New: `src/store/owner-questions.ts`, `sql-migrations-questions.ts`; `src/owner-questions/` (answer, record, digest, index);
`src/evaluator/questions.ts`; `src/notify/questions.ts`; `src/cli/answer.ts`; `src/autonomy/clip.ts`;
`src/board/contract-questions.ts`, `question-handlers.ts`, `question-counts.ts`; `src/ui/questions.ts`;
`app/detail/questions/index.tsx`, `app/filter-bar/questions-count.tsx`; `docs/adr/0057-owner-questions.md`; `FORK.md` section.
Changed (all additive): `src/store/{sql,index}.ts`, `src/effects/{ports,noop-ports,spawn,answer,evaluate,evaluate-comment}.ts`,
`src/evaluator/{schema,validate,tool,decide,index}.ts`, `src/prompt/{round,seed,steer,autonomy,evaluator,index}.ts`,
`src/cli/{ask,register}.ts`, `src/notify/{notifier,marks,message,index}.ts`, `src/server/index.ts`,
`src/board/{contract,handlers,schema-row,board-rows}.ts`, `src/ui/{types,filters,filter-rows,index}.ts`,
`app/page/{page-header,board-controls,types-header}`, `app/filter-bar/index.tsx`, `app/detail/body/index.tsx`.
`docs/adr/README.md` row not added (coordinator): `| [0057](0057-owner-questions.md) | The owner's question queue | Proposed |`.

## Tests

Checks before the commit: `tsc` (both configs) clean, `biome check .` clean, `vitest run src test/sim`: 336 files, 2339 tests,
all pass (baseline before the phase: 328 files, 2246 tests; +93 tests). `test/integration` not run (loaded machine, as told).

New test files: `src/store/owner-questions.test.ts` (store), `src/evaluator/questions.test.ts` (refusal rules, `blocking`,
decide, tool), `src/owner-questions/answer.test.ts` (routing: live, unreachable, dead thread, evaluator stage, parked
resume, several blocking, no answer action, next round prompt, refusals), `src/cli/ask-queue.test.ts` (ask both modes,
`answer`), `src/notify/questions.test.ts` (digest batching, 6 h spacing with a fake clock, restart, failure, off, done/gone
tasks), `src/prompt/answers.test.ts` (byte-identical without answers), `src/board/questions.test.ts` (rows, attention, RPC),
`src/ui/questions.test.ts` (filter, chip, list helpers), `test/sim/ownerq.sim.test.ts`. Updated: `src/store/flow-versions.test.ts`
(count 21 -> 22), `src/ui/filters.test.ts` (new `questions` field).

## Simulation table (`test/sim/ownerq.sim.test.ts`, no Postgres, model `evaluate-world.ts`)

| Scenario | Result |
|---|---|
| Non-blocking question while criteria continue | route `building` like a continue, round counted, row recorded, comment line, next round a fresh thread without an answer section |
| Same open question repeated by the evaluator | one row |
| Blocking question | `needs_human`, reason `Evaluator needs you: ...`, row blocking |
| `owner` without `blocking` | blocks (default) |
| `done` with a blocking question open | refused in the tool; evaluator then stops the task |
| `done` after the answer | accepted |
| `done` with a question about an unpassed owner criterion | refused; a loose open question does not hold it |
| Answer resumes a parked task | `answer` action runs, task in `building`, fresh round prompt has `Answers from the owner`, then `done` accepted |
| Answer through the flow's own button | closes the blocking question |
| Non-blocking answer, builder running | into the live thread |
| Digest | two questions of several rounds, one message after 60 s, none again in 6 h; blocking not announced twice; answered: silent |

## Mutation checks (21, all killed)

Each change was made alone and the listed tests failed; then reverted: answer written once (`AND answer IS NULL`); the
`--non-blocking` branch; `openQuestionProblems` in `done`; the criterion-id tie; owner non-blocking as continue; `blocking`
default; live-thread delivery; the builder-role check; resume through the `answer` action; wait for the last blocking
question; the answers section in the seed; answers into spawn; the `answer` effect closing blocking questions; the
evaluate effect recording the question; the 6 h spacing; the digest window; excluding blocking from the digest; blocking
-> attention; the Questions filter; agents cannot answer; closed tasks show no questions.

## Not verified

- **The UI was not rendered**: `app/detail/questions/index.tsx`, the chip and the header wiring type-check (`tsconfig.plugin.json`)
  and their logic helpers are tested, but nobody looked at them in a browser or at 390/1024/1440 px.
- No `test/integration` (Postgres) run; no live bb: `threads.send`, `checkedCall(answer)` and the real core are fakes here.
- No real model used `blocking` or `--non-blocking`; the prompts say how, nothing checks a model follows them.
- The digest was not sent through the real `push-notifications` plugin.
- Existing flows were not changed or applied; `ask`/`answer` are already in `claude-sol.v8` and `ops.v4`, a flow without an `answer`
  action keeps an answered blocking question stored with a note and does not resume.
- A task restarted by hand with a blocking question still open can never get `done` until it is answered in the panel
  (by plan, but untested in a live loop).

## Merge-conflict files

`src/store/sql.ts` (my migration is last; the sibling's too: renumber by order), `src/store/flow-versions.test.ts` (count),
`src/effects/ports.ts` and `noop-ports.ts` (PortStore picks), `src/effects/evaluate.ts` and `evaluate-comment.ts` (the sibling
edits `evaluate-route.ts`, close by), `src/evaluator/{schema,validate,decide,tool}.ts`, `src/prompt/evaluator.ts`,
`src/ui/{types,filters}.ts` (Filters gains a required field), `src/board/{contract,handlers,schema-row,board-rows}.ts`,
`app/page/*`, `app/filter-bar/index.tsx`, `FORK.md`.
