# ADR 0068: Options, a recommendation and context on owner questions

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/decision`). Extends ADR 0057 (owner question queue) for the
decision card of ADR 0067.

## Context

The owner wants recommendations: a question should come with what happened, 2-3 options with their consequences and
the option the agent would choose, so it can be answered with one click. Questions reach the owner three ways: the
builder's blocking `ask` (parks the task, written only into the core task's data), the builder's
`ask --non-blocking` (the queue) and the evaluator's `owner` verdict (the queue).

## Decision

- **CLI.** `bb gaffer-bb ask <KEY> --question ... [--context "<what happened>"] [--option "<label> :: <consequence>"]...
  [--recommend <n>] [--why "<reason>"]`. `--option` is a repeatable string option of the plugin SDK, split at the
  first `::`; none or 2-3 are allowed. `--recommend` is 1-based and needs options, `--why` needs `--recommend`.
  Limits: label 120, consequence 300, context 400, why 300 characters. A bad value fails with `invalid_value` before
  anything is written (`parseBrief`, `src/owner-questions/brief.ts`).
- **Storage.** Migration id 24 adds four nullable columns to `owner_questions`: `context`, `options` (JSON array of
  `{label, consequence}`), `recommended` (0-based), `why`. The store returns them as an optional `brief` on the row,
  absent when a question has neither options nor context; rows written before the migration and options that do
  not parse read as no brief; a recommendation outside the options is dropped. `questionView` gets the four fields as
  optional.
- **One source of truth.** The blocking `ask` now also records its question in the queue (`blocking: true`, source
  `builder`) after the task is parked, with its brief. The card therefore reads every question from the queue; an
  answer through the queue resumes the parked task through the existing `answer` path (ADR 0057), and the flow's own
  `answer` action still closes the open blocking questions. This changes ADR 0057's "plain ask writes nothing to the
  table".
- **Evaluator.** The `owner` verdict gains optional `context`, `options` (at most 3; 1 is refused), `recommended`
  (1-based, must name an option) and `why`; the effect stores them with the question. An older report has none.
- **Prompts.** The autonomy rules add one bullet: every question to the owner is written in Russian with context,
  2-3 options and a recommendation with a short why. The PROGRESS.md rule for `Needs owner` asks for a decision in
  the same shape (`- <вариант>: <что будет>`, `(рекомендую: <почему>)`), and the evaluator prompt asks it to pass
  those options on with an `owner` verdict. The escalation rules (blocker only, otherwise non-blocking) are unchanged.
- **Card.** Options of the question show as a radio list with the recommended one picked and marked "рекомендую";
  sending answers `Выбран вариант: <label>` plus the typed text, if any.

## Consequences

- A blocking builder question stays open when the person restarts the task by hand instead of answering, like an
  evaluator's blocking question (ADR 0057): the row keeps `attention` and the evaluator cannot say `done` until it is
  answered in the panel.
- Branches that add a migration need renumbering when merged (feat/tr adds one at the same position).
