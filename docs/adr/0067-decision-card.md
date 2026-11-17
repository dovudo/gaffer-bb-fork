# ADR 0067: The decision card of a task under Needs you

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/decision`). Builds on ADR 0024 (actions), 0045 (ask), 0057
(owner questions), 0060 (lanes). Replaces the placement of the needs-human card of commit 93ce7fb.

## Context

A task in the Needs you lane showed five equal buttons, the long description, a separate Questions block, and the
agent's result as a clipped comment at the bottom of Activity. The owner could not tell what to answer, where the
question was, or what `Accept` would do (in ops `check` it closes the task as done although no code was written).
The owner approved a mockup on 2026-11-17: one question, in Russian, what happened in two lines, 2-3 options with their
consequences, the recommended one marked, one click or free text, the raw details folded but kept.

## Decision

- **A pure brief** (`src/ui/decision-*.ts`, `decisionBrief`) turns the task's facts (parked or not, the last stop
  reason, the stage's `LayoutAction`s, the open owner questions, the comments, the conflict flag) into
  `{kind, label, happened, question, options, recommendedId, freeText, answer, later, more, folded}`. It asks, in this
  order: an open blocking owner question; the stop of a parked task (through `needsYouAsk`, its kinds in Russian, the
  agent's own question kept as is); an open non-blocking question of a task in an attention stage; else
  "Принять результат?" with the stage's real actions.
- **Options are only actions the stage offers**, at most three; housekeeping actions (stop, backlog, cancel, ...)
  and the rest go under a folded "Ещё". Consequences come from a small table in `decision-words.ts`, the move target
  first (`goto done` = "задача закрывается как готовая"), then the effect's words, then a change request's, then the
  action's own label. An action that closes the task while an owner question is open says the question stays
  unanswered and takes a second press. Only the card is Russian; the rest of the interface is unchanged.
- **"Ответить и продолжить"** with an owner question calls `questionAnswer`; when the answer was only stored for the
  next round and the stage offers `rework`, the card then runs `rework` with `Ответ на вопрос #N: <text>`, so a new
  round starts. In a fresh-round flow the builder sees the answer twice (the change request and `Answers from the
  owner`); in a flow that steers the old thread only the change request carries it, so it is not left out. A parked
  task resumes through the existing `answer` path. "Решу позже" runs `backlog` when offered. Built-in actions
  (approve, rework, rebuild, ... under the kanban spec) go through their own RPCs, since `runAction` refuses them.
- **Placement.** The card is shown for every task in the Needs you lane (`laneOfStage`) and for a parked task while the
  layout loads; it replaces the stage's button row, the now-line, and the Human review buttons; the description starts
  folded; the Questions section leaves out only the question the card asks. An outage reads "Gaffer повторяет сам"; with the detail's `outageRetry`
  (passed to `needsYouAsk` as `autoRetry`) the question says "Gaffer повторит сам в 19:24, попытка 2 из 3" in local
  time, and once the retries are used up it asks the person to retry now.

- **The board card** in the Needs you lane shows one Russian line "❓ <short question>" instead of the stage chip
  ("Waiting for you: check"): the open owner question (blocking first, clipped to about 100 characters), else the
  short form of the parked stop's kind, else "Принять результат?" (`cardQuestion`, `src/ui/card-question.ts`). Board
  rows gain two optional fields for it: `ownerQuestion {text, blocking}` and `stopReason` (only while parked). Other
  lanes are unchanged.

## Consequences

- `app/detail/banner/needs-you-card.tsx` is no longer rendered; it is kept until the branch that owns
  `needs-you-ask.ts` is merged, then removed.
- The button row wraps, so a third button ("не спрашивай больше об этом") fits later.
