# ADR 0057: The owner's question queue

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p6`, phase 6 of `docs/plans/autonomy-loop.md`)

## Context

An agent question (`ask`, ADR 0045) parks the whole task in `needs_human`, and an evaluator verdict `owner`
(ADR 0052) stops it too. Most questions only block part of the work: a preference, a detail only the person knows.
Parking the task for them idles every criterion that does not depend on the answer, and one push per question
trains the person to ignore pushes.

## Decision

- **Table `owner_questions`** (migration id 21, appended last in `src/store/sql.ts`): `id` (integer, autoincrement),
  `task_id` (cascade), `question`, `blocking` (0/1), `answer` (null while open), `asked_at`, `answered_at`, `source`
  (`builder` | `evaluator`). Store functions in `src/store/owner-questions.ts`: add, get, list per task, answer once
  (`WHERE answer IS NULL`), close the task's open blocking questions, list every open question with its task's key.
  The store only keeps rows; the rules live in `src/owner-questions/`.
- **`ask <KEY> --question ... --non-blocking`** (`src/cli/ask.ts`): the same checks as `ask` (only the task's builder
  thread), then `recordBuilderQuestion`: the question goes into the table and an agent comment, no action runs and
  the task is not parked. The agent is told: "Recorded; keep working on everything that does not depend on the
  answer; the answer will arrive as a message or in your next round's start prompt". The same open question asked
  again returns the existing row; a task may have 10 open questions (`MAX_OPEN_PER_TASK`), the 11th is refused. Without
  the flag `ask` is unchanged and writes nothing to the table (changed by ADR 0068: it is recorded as blocking). The autonomy rules gain one bullet that names the flag.
- **Evaluator verdict `owner` gets `blocking: boolean`**, default `true` (an old report means what it did).
  `blocking: true` parks the task as before. `blocking: false` needs `next` that passes the rules of `continue`
  (names a criterion still to do, the different-approach rule for a round that moved nothing) and goes through
  the same `sendBack` (round counted, stall, drift and round limits apply), so the loop continues with the remaining
  criteria. Either way the effect records the question in a durable step (`evaluate: owner question`) and writes a line
  in the round's comment; an identical open question of the same kind is not recorded twice. The evaluator prompt gets
  one paragraph about `blocking` and, when there are questions, a list of them with the answers; a task with none
  has the prompt as before.
- **`done` is refused** in the `gaffer_verdict` tool (`src/evaluator/questions.ts`, called by `judge` with the task's
  questions) while (a) any blocking question is unanswered, or (b) an unanswered question names, by criterion id
  (`mentions`), a criterion that is not passed. Rule (b) matters only for owner-kind criteria, which may stay pending
  in a `done`. The message names the question and says what to do (report `owner` with `blocking: true`, or
  `continue`). Loose open questions do not hold a task back. The "contract ties the question to a criterion" is the
  id in the question's text, not a column: the table is the plan's.
- **Answers.** RPC `questionAnswer({id, answer})` and CLI `answer <KEY> --question-id N --text ...` call one function,
  `answerQuestion` (`src/owner-questions/answer.ts`). It stores the answer first (once) and a user comment
  `Re question #N (...): ...`, then delivers it in this order: (1) **the live thread**: the core task's thread, in a
  stage whose pinned spec says a builder works there (`rolesUnder(...).builder`, never a stage name) and alive in bb:
  `threads.send` with the question and the answer; a thread of an earlier round that idles while the evaluator works
  is not woken; (2) **resume**: for a blocking question, once no other blocking question of the task is open, through
  `checkedCall(engine, task, "answer")`, the path of the existing `answer` action (the answer comment is already the
  newest user comment, which that effect reads); (3) **the next round**: nothing more, the start prompt reads it.
  A delivery that fails (thread unreachable, no `answer` action in the stage, engine starting) never loses the
  answer: it is stored and the reply carries a note. A non-blocking question never resumes a parked task. The
  existing `answer` effect now also closes the task's open blocking questions with its text, so a task answered with
  the flow's own button is not stuck on a question nobody can answer any more. Agent threads of the task cannot answer
  (`owner_only`).
- **Next round's start prompt**: `Round` gets optional `answers`; `seedPrompt` adds `## Answers from the owner` after
  `## This round` only when there are answers. Without answers the prompt is byte for byte as before (tested). Every
  answered question of the task is listed (the latest ten, each cut), because a fresh round has no memory: the
  owner's answers are decisions and stay in the prompt, so no "delivered" flag is needed.
- **Digest** (`src/notify/questions.ts`, `createNotifier({ questions })`): the unanswered non-blocking questions of
  tasks the pass still sees and that are not done or canceled accumulate for the usual 60 s window, then go out as one
  message "N questions wait for you (KEY-1, KEY-2)" (a task is named once, singular for one, at most six keys), and
  the next digest goes no sooner than 6 hours after (`DIGEST_EVERY_MS`) while some stay open. The times live in the
  existing `gaffer_notify_meta` table (`questions_first_seen`, `questions_sent_at`, `questions_retry_at`), so a restart
  keeps them; a failed send is logged and retried after a window, not on every pass; notify `off` sends nothing. Blocking
  questions are left out: their task is parked in an attention stage, which the existing push announces.
- **UI.** Board rows carry `openQuestions` (additive, optional in the schema); a task in a closed stage shows 0.
  A blocking open question makes the row's `attention` true next to what the pin's roles say (`questionFields`),
  never by a stage name. `Filters.questions` and the chip "Questions: N" beside "Needs you" (`app/filter-bar/`,
  `src/ui/questions.ts`). The task panel gets `Questions` (`app/detail/questions/`): open questions oldest first with
  who asked, a "Blocks the task" tag, age, an answer box and Send; answered ones are folded. After Send the panel says
  where the answer went.

## Alternatives

- A `criterion` column for the tie to a criterion: the plan fixes the columns; the id in the text is enough for the
  one case that matters (an owner-kind criterion) and costs nothing to read.
- A `delivered` flag on answers: a fresh round has no memory, so listing every answer is both simpler and safer.
- Digest of blocking questions too: they would be announced twice (the stage's push and the digest).
- Steering any alive builder thread: a builder that finished its round idles until the next one; a message would
  start work while the evaluator checks.
- Recording the plain `ask` (parking) in the table as well: the plan says its behavior is unchanged.

## Consequences

- Migration id 21. `PortStore` gains `addOwnerQuestion`, `listOwnerQuestions`, `answerOpenBlocking`; `Store` the
  functions above. Merges with another branch that adds a migration need a renumbering by order.
- `Filters` gains a required field `questions`; code that builds a `Filters` literal must add it.
- A blocking question stays open when the person restarts the task by hand instead of answering; the evaluator is then
  told it cannot say `done` until the question is answered (in the panel). That is the plan's rule.
- The proposed flows need no change: `ask` and `answer` are already in claude-sol.v8 and ops.v4, and
  the flow's `answer` stage target is where a resumed task goes.
- The digest sends at most one message per 6 hours for non-blocking questions, however many arrive.
