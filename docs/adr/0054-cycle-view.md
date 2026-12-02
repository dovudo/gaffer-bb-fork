# ADR 0054: Cycle view

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/pui`, on top of ADR 0052)

## Context

The evaluator loop (ADR 0052) keeps its state in task data (`evalRound`, `evalProgress`, `evalStalled`,
`evalMajorDrift`, `evalNext`, `waitUntil`, `waitFor`), in the contract's criteria statuses and in the `needs_human`
reason. Nothing of this was visible in the task panel: a person saw the loop only through comments.

## Decision

- **Detail payload**: `TaskDetail.cycle` (optional, nullable; `src/board/schema-cycle.ts`) with `round`, `maxRounds`,
  `progress {passed, total}`, `history`, `stalled`, `majorDrift`, `nextHint`, `waiting`, `waitUntil`, `waitFor`,
  `stopReason`. Built by `buildCycle` (`src/board/cycle.ts`) from the task data, the pinned spec and the contract. It
  exists only when the pinned flow has an `evaluate` effect, the task has a contract, and its data has loop counters
  (`hasEvaluation`). Otherwise the key is absent and an old task renders exactly as before. A contract that cannot be
  read gives no cycle; the panel still opens.
- **`maxRounds`** is read from the evaluate effect's params in the pinned spec (`evaluateParams`, default 6 when the
  params cannot be read).
- **`round`** is the round in progress: the number of judged rounds plus one, never above `maxRounds`. While the task
  waits or is parked in `needs_human` it is the last judged round.
- **`waiting`** is true only while the task sits in the evaluate effect's `wait` stage, so a `waitUntil` left in the
  data after the waker moved the task is not shown. The evaluator's `next` is not shown while waiting (it is the
  waker's own text then).
- **`stopReason`** is the `needs_human` reason when it came from the evaluator or a limit (the text starts with
  "Evaluator" or "Token budget exceeded"); any other stop gives null. `nextHint` is cut to 400 characters.
- **List row**: `BoardRow.cycle` is a brief `{round, maxRounds, passed, total}`, shown as the chip `r2/6 · 3/4`
  (`app/list/cycle-chip.tsx`). The card (`app/board/card-body.tsx`) is not touched.
- **Panel**: a `Cycle` section above the Contract section (`app/detail/cycle/`): "Round 2 of 6", a thin progress bar
  with the numbers beside it, a sparkline of the history, words for stalled and drift, the hint under a collapsed
  "Evaluator asked for", the waiting line, and for a stopped task one plain sentence and what to do, naming the
  stage's own actions (`explainStop` style). Meaning is never in color alone; the bar and the chip carry labels.
- **Formatting is pure** (`src/ui/cycle.ts`, `src/ui/cycle-stop.ts`), unit tested; the components only draw.

## Alternatives

- Fetch the cycle with its own RPC like `contractGet`: the section would flicker in after the panel and the list row
  would need a second call. The data is already loaded for the detail.
- Put the full cycle in every board row: the hint and reason would be sent for every task on every refresh.

## Consequences

- The row costs one contract read per task that has loop counters; tasks without them do no read.
- The reason prefixes are matched in `src/ui/cycle-stop.ts`; a new stop reason in `src/evaluator/decide.ts` shows no
  cycle sentence until a pattern is added (the Needs-human banner still shows the raw reason).
- Not verified in a browser at the time of this decision.
