# REPORT-pui: cycle view of the evaluator loop

Branch `feat/pui`, worktree `gaffer-stack/wt/pui`. ADR 0054. No dependency added, nothing pushed, live plugin source,
live data, `bb gaffer-bb` write commands and `bb plugin build|reload|install` untouched. `app/board/card-body.tsx` and
`src/engine/*` untouched.

## Done

- **Detail payload**: `TaskDetail.cycle` (optional, nullable) with `round`, `maxRounds`, `progress {passed, total}`,
  `history`, `stalled`, `majorDrift` (counts, not booleans), `nextHint` (400 chars), `waiting` (added: the task is in
  the wait stage), `waitUntil`, `waitFor`, `stopReason`. Schema `src/board/schema-cycle.ts`, builder
  `src/board/cycle.ts` (`buildCycle` pure, `cycleOf` reads the contract), wired in `src/board/detail.ts`.
  Present only with an `evaluate` effect in the pinned spec + a contract + loop counters in the data; otherwise the key
  is absent. `maxRounds` comes from the evaluate effect params (`evaluateParams`; 6 if unreadable). A corrupt stored
  contract gives no cycle instead of breaking the panel.
- **Panel**: `Cycle` section (`app/detail/cycle/`: `index.tsx`, `bar.tsx`, `spark.tsx`), placed right after the
  needs-human banner / review buttons and above `Contract` (`app/detail/body/index.tsx`). "Round 2 of 6", a thin
  progressbar (role, aria-label, aria-valuetext) with "3 of 4 passed" beside it, a sparkline (svg with role img and
  label), Stalled / Drift badges in words, the hint under a collapsed "Evaluator asked for", the waiting line (local
  time and "in 3 h"), and for a stopped task a sentence plus what to do naming the stage's own actions.
- **List row**: chip `r2/6 · 3/4` (`app/list/cycle-chip.tsx`, used in `app/list/row.tsx`) from `BoardRow.cycle`, a
  brief `{round, maxRounds, passed, total}` built in `src/board/board-rows.ts`. Cards not touched.
- **Pure formatting**: `src/ui/cycle.ts` (round text, percent, chip, clip, badges, sparkline points, wait text) and
  `src/ui/cycle-stop.ts` (stop kind from the reason, sentence, advice from action names).
- Docs: `docs/adr/0054-cycle-view.md`, a section in `FORK.md`. `docs/adr/README.md` row not added (the table stops at
  0049 in this branch; adding one would conflict with the siblings' rows).

## Files

New: `src/board/schema-cycle.ts`, `src/board/cycle.ts`, `src/ui/cycle.ts`, `src/ui/cycle-stop.ts`,
`app/detail/cycle/{index,bar,spark}.tsx`, `app/list/cycle-chip.tsx`, four test files, ADR 0054.
Changed: `src/board/{detail,board-rows,schema-detail,schema-row,ui}.ts`, `src/ui/index.ts`,
`app/detail/body/index.tsx`, `app/list/row.tsx`, `FORK.md`.

## Tests

- 39 new tests: `src/board/cycle.test.ts` (12: no contract, flow without evaluate, never ran the loop, mid-loop,
  400-char cut, stalled and drift, waiting, stale wake time, stopped by the round limit, a stop the loop did not
  cause, params and fallback, round cap), `src/board/cycle-detail.test.ts` (5: detail and row through the handlers over
  a pinned `ops.v4`, schema round trip through JSON, absent key for old tasks and for a flow without evaluate, corrupt
  contract), `src/ui/cycle.test.ts` and `src/ui/cycle-stop.test.ts` (22).
- Checks: both `tsc` configs clean; `biome check --write .` then clean; `vitest run src test/sim --testTimeout=60000`:
  318 files, 2151 tests, all pass. (One earlier run had 3 timeouts at 30 s in `test/sim/prwatch.sim.test.ts` and one
  other file under load; the same files and the whole run passed on re-run. Not caused by this change.)
- Mutation check: 23 manual mutations of the formatting, builder and wiring; 22 killed, after adding two cases
  (percent rounding, round floor in the chip) to kill the two first survivors. The one survivor,
  dropping the cheap `hasEvaluation` pre-check in `cycleOf`, is equivalent in output (`buildCycle` checks it again);
  it only saves a contract read per row.

## Not verified

- **Nothing was rendered in a browser.** The components, Tailwind classes, the sparkline, the progressbar, the layout
  at narrow widths and the dark mode contrast are checked by types only. `test/integration` was not run.
- Component behavior (collapsed disclosure, aria) has no DOM test: the repo has no component test setup.
- `waitIn` uses `Date.now()` at render; it does not tick while the panel stays open.
- The stop sentence matches the reason texts of `src/evaluator/decide.ts` and `src/usage` by prefix; a new reason text
  shows no sentence until a pattern is added (ADR 0054).
- The wait stage waker (sibling) may clear or keep `waitUntil` after waking; the panel shows the wait only while the
  task is in the evaluate effect's `wait` stage, so either works.

## Merge conflicts to expect

- `docs/adr/README.md` (not touched here), `FORK.md` (section added before the feat/p2 section).
- `src/board/schema-row.ts` and `src/board/schema-detail.ts` (one field each), `src/board/board-rows.ts`,
  `src/board/detail.ts` (the `taskPinned` call is now computed once and reused for `effectError`),
  `src/board/ui.ts`, `src/ui/index.ts` (export lines), `app/detail/body/index.tsx`, `app/list/row.tsx`: small hunks;
  siblings adding fields or exports next to these lines will conflict textually.
