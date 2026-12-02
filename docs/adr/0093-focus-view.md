# ADR 0093: The Focus view

## Status

Proposed. Adds a view to the switch of [ADR 0090](0090-calm-one-row-toolbar.md); reuses the decision card of
[0069](0069-owner-brief.md), «Принять все рекомендации» of [0074](0074-owner-attention.md), the Review lane of
[0082](0082-review-lane.md) and the decision packet of [0084](0084-decision-packet.md).

## Context

With 13 tasks in Needs you the owner could not tell what was going on and closed tasks blindly by the agent's
recommendation. Nine of the thirteen were triage proposals asking «Взять в работу?», mixed with true blockers. He
wants one calm monitor: only what needs him, with a recommendation, and from one block what the task is for, what
was done, what happens now, and a way to correct an agent going the wrong way.

## Decision

- **A fourth view, Focus**, first in `VIEW_ORDER`, key `f`, a target icon. A route without a view (the page opened
  bare, or a bare `task/<KEY>` link) goes to Focus while anything waits for the owner, else to Board
  (`defaultView`, `useDefaultView`), once the rows are read; a routed view is never changed. The last picked view is
  no longer remembered for a bare route. Focus shows every task of the project (or all projects) shown; the
  toolbar's filters do not narrow it.
- **Sections** (`focusSectionOf`, `focusGroups`, pure in `src/ui`):
  - «Нужно моё решение»: Needs you tasks that are not start questions (a stop, a failed effect, a Hermes card),
    Review lane tasks, and tasks with an open owner question. Oldest wait first, then priority. A queue on the left
    (key, title, project, wait, a kind tag) and the selected task as one decision card on the right.
  - «Что начинать»: tasks with a pending triage proposal (the proposal is the kind, ADR 0063, not the text). Oldest
    wait first, priority only between equal waits ([ADR 0094](0094-focus-queue-cli.md)). A ticked list with the proposal's first sentence; «Начать выбранные» runs `proposalAccept`
    one after another (`applyInOrder`); «Отложить» keeps the proposal ids in this browser, so they leave Focus until
    the proposal is decided or replaced (the board still shows them under Needs you). Folded state is kept.
  - «Идёт сейчас»: tasks in Planning, Working or Checking, longest first: stage, the task's newest activity line,
    time in the stage, tokens; «Поправить курс» sends a comment, which the `comment` RPC hands to the live agent
    thread; «Открыть тред».
  - Nothing in the first two: «Ничего не ждёт тебя» with a link to Board.
- **The decision card**, top to bottom: the goal (the brief's, else the task text's first sentence), project, the
  kind of decision (in Russian), wait; «Что сделано» (`doneFacts`, at most five: the packet's lines or the agent's
  newest result, what the briefer checked, checks, criteria, the newest commits, the PR); «Что сейчас / почему остановилась» (`nowOf`: the brief's
  `now`, else the failed step, the Review state or the card's own lines); the question with every option, what it
  leads to and the recommended one marked; «Принять рекомендацию», the options, «Дать указание», «Открыть тред»,
  «Открыть задачу». No model is asked for any of it.
- **Paths reused** (`askOf`, `useCardRun`, shared with the server since [ADR 0094](0094-focus-queue-cli.md)): a
  Review task answers through its stage's accept and send-back; a mirrored Hermes card through its Hermes card; a
  task with a ready brief through the answer of «Принять все рекомендации»;
  any other through the decision card's `submission` and `submitDecision` over `detachedActions`. An option that
  merges or throws work away keeps its second press; one only the task panel runs opens the panel. «Дать указание»
  sends a Review task back with the words, answers through the card's answer box when it has one, else comments.
  After a write that went through the next task is selected.
- **Keys**: j/k (↑/↓ on a queue row) move through the queue, Enter moves the focus to the card's actions; the
  selection keys of the list and board, which are not mounted on Focus.

## Consequences

- The owner's default page changes: a bare open lands on Focus when something waits.
- A put-off start question is put off in one browser only; «Ждут меня» counts what this browser's Focus shows
  ([ADR 0094](0094-focus-queue-cli.md)).
- Focus reads the activity feed (as the Activity view does) and, per selected or running task, its detail.
- Not shown, because Gaffer does not keep it: a step-by-step log of what a running agent is doing beyond the feed's
  newest line, and evidence links for commits (commits are lines of text).
