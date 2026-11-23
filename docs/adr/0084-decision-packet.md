# ADR 0084: The decision packet of a Review task

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/review-lane`, phase C). Builds on ADR 0082 (Review lane),
0083 (check before Review), 0052 (evaluator report), 0069 (owner brief).

## Context

A bare «принять / вернуть» leaves the owner to work out what was done and how to check it. The owner wants the card
and the panel to say concretely how to check the result by hand, and a recommendation grounded in what was
actually shown.

## Decision

- **Evaluator report.** Optional fields of a `done` (`src/evaluator/review-packet.ts`): `howToCheck` (2–6 steps
  `{step, expected}` in Russian, for a person who did not read the code: where to go, the test account or demo data
  when the contract, runbook or task names them, what to do, what to see; no file paths unless the step is a
  command), `unchecked` (what could not be checked on the real system) and `risks` (up to 3 files with why). The
  prompt asks for them on every report; the steps are built from the criteria, owner checks and inspections first,
  and from the task text's own «Проверка» section when it has one (`checkSectionOf`). An older report has none.
- **Kept with the check.** A passed check before Review (ADR 0083) stores what the report gave in `preCheck`;
  a return keeps nothing.
- **Grounded recommendation** (`src/ui/review-line.ts`): «принять» (or «принять с оговоркой: …») names what was
  shown, by the criterion's own check (`прогон команды: c1, c2`, `осмотр: c3`), and what was not checked on the real
  system (the report's `unchecked`; «evaluator не указал» without it). Without an evaluator it says the checks are
  green and the criteria are the owner's to look at.
- **Card.** «Проверить: N шагов, ~M мин» (two minutes a step) opens the task panel. Without `howToCheck` the steps
  are the criteria left to the owner: owner checks and musts not passed.
- **Panel** (RPC `reviewDecision`, null outside a Review stage): what was done (the builder's last message, 1–3
  lines, else the goal), the steps as a checklist, the marks on their commit, the criteria with status and one line
  of evidence, what the evaluator could not check, diff size and risky files (the report's, else the two largest
  changes, said as such), the recommendation, «Принять», «Вернуть с комментарием», «Открыть тред». It replaces the
  decision card and the stage's buttons for a Review task.

## Consequences

- The evaluator writes a little more on `done`; the fields are optional, so a report without them is accepted.
- The "replay, screenshot" evidence kinds the owner named are not told apart: the check's kind (command or
  inspection) is what the contract records. A verifier that records evidence of its own (phase D) can add them.
- Merge conflicts: `src/evaluator/schema.ts`, `src/prompt/{evaluator,index}.ts`, `src/effects/evaluate.ts`,
  `app/detail/body/index.tsx`.
