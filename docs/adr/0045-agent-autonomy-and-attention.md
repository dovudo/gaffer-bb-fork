# ADR 0045: Agent autonomy, the ask channel and push notifications

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md)

## Context

A person wants to write a goal, confirm the key points and leave. Today any question of a builder agent hangs in its thread until the person opens the board, and nothing tells them a task now needs them.

## Decision

**Rules for builder threads.** Project setting `autonomy`: `strict` (default; stored rows without it read as strict) or `off` (as before). Threads Gaffer starts to build a task (`build` block: build, rework, rebuild, a no-git `workdir` flow) get, when the project is `strict`: (a) an `Autonomy` section in the seed prompt, (b) plugin metadata `{ role: "builder", autonomy: "strict", taskKey }` set at `threads.spawn`, which `bb.agents.configure` (`src/server/autonomy.ts`, `src/autonomy/configure.ts`) turns into the same rules as thread instructions. The rules: ask no questions, decide reasonably inside the task, record each non-trivial decision in `DECISIONS.md` of the working directory (what, options, choice, why), escalate only blockers (missing access or secrets; irreversible actions outside the working copy; contradictory requirements) with `bb gaffer-bb ask`. Metadata, not a lookup of the thread, because bb resolves instructions at `thread.start`, before the thread is attached to the task. Reference (imported) threads, the AI reviewer and investigators never get the metadata. The metadata is data any client can write, so `configure` accepts only the exact role, the value `strict` and a task key of the form `ABC-12`. The rules are in both places because instructions apply only when a provider session is constructed; the seed covers every provider and reconstruction.

**The ask channel.** Two blocks, `ask` and `answer` (`src/effects/ask.ts`, `answer.ts`), used by a flow as ordinary spec effects. `bb gaffer-bb ask <KEY> --question "…"` (`src/cli/ask.ts`) works only from the task's builder thread: the invoking thread must be attached to the task, not a reference thread, and be the core task's `threadId`. Through `checkedCall` (`src/autonomy/ask.ts`), after the gate and under the project key, it stores the question in `data.question`, writes the comment `Вопрос агента: …` (kind agent) and submits the flow's `ask` action; the effect moves the task to `needs_human` with the question as `reason` and clears `data.question`. A refusal clears the question again; a second question while one is queued is refused. The builder stops by itself (the command says so); the idle thread completes nothing outside `building`. A person's `answer` action (label "Ответить и продолжить", `needsComment` like `rework`: the board's Flow actions and `bb gaffer-bb action <KEY> answer --comment …` ask for the text) writes the reply as a user comment, sets `reason` to `answer to your question: …` and returns the task to `building`, where `build` steers the same live thread (`steerText` words it as an answer); a new thread starts only when the old one is dead, with the answer in "Previous attempt". A repeated click is refused by the gate (`answer is not allowed in building`) before its comment is written.

**Safety net.** `interaction.pending` (and a sweep: the first pass after an engine start and every 20th, asking `threads.interactions.list`) for the builder thread of a task in `building` calls the same `ask` action with the reason `Агент ждёт ответа в треде: <text>`. Text comes from `user_question` prompts, an approval's reason or command, or a plugin interaction's title. Nothing is answered for the person. Reference, reviewer and investigator threads, other stages and `autonomy: off` are left alone.

**Push notifications.** `src/notify/`. The projection pass reports each task to an `Observer` (`Engine.observer`, built in `src/server/observer.ts`) and the end of the pass. The notifier keeps one mark per task in the plugin database (`gaffer_notify_marks`, created with `IF NOT EXISTS` in `src/notify/marks.ts`, not in the shared migration list, to leave `sql.ts` to the other branches): the stage last seen and whether that entry was announced. A new entry into a stage of `NOTIFY_STAGES` (`src/notify/stages.ts`: review, needs_human, `pr_open`, `plan_review`; `done` under `all`; one row per stage, nothing else to change) becomes a pending mark. After a 60 s window from the oldest pending mark, the pending marks whose task is still in that stage go out as one message: "<KEY> ждёт вас: <reason for needs_human, else the stage label>" with the task title and `/plugins/gaffer-bb/task/<KEY>` in the body, or one summary for several. Marks survive a restart, so there is one notification per entry; the first pass ever only records where tasks stand. Delivery is `bb.sdk.plugins.callRpc({ pluginId: "push-notifications", method: "notifications.send" })` with a 15 s timeout; an empty `channels` counts as a failure. A failed send is logged, retried after another window up to three times, then dropped; it never reaches the task (the observer's errors are caught by the projection pass). Plugin setting `notify`: `attention` (default) | `all` | `off`, defined together with the import settings in one `bb.settings.define`.

- A stop Gaffer heals by itself is not announced: no toast, chime or push while it does. That is an outage with retries left (the engine repeats the stopped step) or a merge conflict the builder is still sent to resolve (ADR 0066), decided by `selfHealing` in `src/engine/self-healing.ts`. When Gaffer gives up, the stop is announced like any other; a stop kept quiet in `needs_human` is announced on the pass it stops being self-healing.

## Alternatives

- `contributeInstructions` keyed by thread id: runs before the thread is attached, so it cannot tell a builder from a helper.
- Hard-coding `ask`/`answer` in `KANBAN_SPEC` with a board button: touches the frozen kanban, the button gates and the app; the spec-action path (ADR 0024/0025) already gives a text form and a CLI. The cost: a flow must list the two actions (`flows-proposed/`), otherwise `ask` is refused with the gate's reason and the builder falls back to its notes in comments.
- Sending immediately and batching later ones: three tasks in a minute would give two messages.
- A notification mark in the shared migrations: conflicts with every other branch that adds a table.

## Consequences

- A notification arrives up to a minute after the task enters the stage; for a stop Gaffer heals by itself, only after it gives up.
- The push API cannot open a plugin page; the board link is text in the body. `threadId` is not passed (an unknown thread fails the call).
- `DECISIONS.md` lands in the task's branch when the agent commits it.
- Answering in the thread itself while a pending interaction waits leaves the task in `needs_human`; "Ответить и продолжить" or `retry` moves it on.
- `autonomy: off` also switches off the safety net, as "as before".
- The settings form of the board does not show `autonomy`; `settings set --autonomy` does.
