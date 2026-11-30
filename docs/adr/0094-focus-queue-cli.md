# ADR 0094: The Focus queue as a CLI contract, assembled once for the page and the server

## Status

Proposed. Builds on the Focus view of [ADR 0093](0093-focus-view.md); reuses «Принять все рекомендации» of
[0074](0074-owner-attention.md) and [0091](0091-accept-all-asks-once-and-guards.md), the Hermes card of
[0071](0071-hermes-in-gaffer.md) and the Review lane of [0082](0082-review-lane.md).

## Context

The owner walks what waits for him in Focus. A voice assistant (another plugin) must walk the same queue by voice,
so the plugin server has to list what Focus shows and run what its buttons run. The card was assembled in the page
from several RPCs (`load-card`, `ask-of`, `use-card-run`, `loadAccept`, `decisionOf`); a second copy on the server
would drift. On the live screen «Ждут меня» said 17 while Focus showed 7, and a mirrored Hermes card (HRM-11) showed
no option: it was read as a stop brief, and the board gives such a task no stage actions.

## Decision

- **One assembly in `src/ui`** (browser-safe), over two small ports: `FocusReads` (task, questions, Review packet,
  Hermes card) and `FocusWrites` (stage action, question answer, Hermes answer and act, comment, proposal start).
  `loadCardModel`, `askOf`/`askSourceOf`, `cardFacts`, `runChoice`, `runInstruct`, `answerBrief`, `answerHermes`
  and `focusQueue` are shared. The page binds the ports to RPC (`focusReads`, `focusWrites` over
  `detachedActions`/`stageEffect`); the server binds them to the board's own handlers (`src/server/focus-source.ts`),
  each input parsed by the RPC contract first, built-in actions by their own handler as `stageEffect` does.
- **Ask order**: a Review task's two answers, then a **mirrored Hermes card** (Hermes' decision, else its proposed
  message, else the owner's reply; then «Перепроверить», «Отложить на 12 ч», «Не нужно», «Сделано», the panel's own
  "⋯"), then a recommending brief row, then the decision card's brief.
- **CLI** (`src/focus` over a `FocusSource`; commands in `src/cli`):
  - `queue [--project P] [--json]`: `{ items: [{ id, key, title, project, section, waitingSince, waited, goal, done,
    now, question, why, recommended, choices: [{ n, label, outcome, confirm, open, text }] }], counts: { decide,
    start } }`. Decide items first (Focus order), then start items. `id` is the key plus a digest of the section, the
    question and the choices. Each task's section and ask use its own project's shown layout. A put-off start
    question is put off in a browser only: `queue` lists it.
  - `decide <KEY> <n> [--text] [--confirm] [--id]` runs choice `n` through `runChoice` (a start question through
    `proposalAccept`). **Guards in the server**, nothing runs when refused, exit non-zero with a code: `--id` that no
    longer matches (`ask_changed`), a task that does not wait (`not_waiting`), an unknown choice, `open` (only the
    task panel runs it), `text` without `--text`, `--text` on a choice that takes none, `confirm` without `--confirm`
    (the refusal repeats the outcome), and any agent thread of the task (`owner_only`, as `answer`).
  - `steer <KEY> --text`: `runInstruct` for a waiting task, else a comment to its live agent («Поправить курс»).
- A Review task's «Принять» whose stage action merges or closes the task (`harmOfAction`: approve, accept, …) is a
  `confirm` choice: a second press on the card, `--confirm` for `decide`, as ADR 0093 promised for merges.
- **Order**: Focus start questions are longest-waiting first, priority only between equal waits; the board's Needs
  you lane is longest-waiting first (no record after, then oldest created).
- **«Ждут меня»** counts `focusQueue` (decide + start not put off), the number Focus shows.
- Focus strings are Russian: the card head names the kind of decision (`FOCUS_TAG`), not the flow's stage title;
  a stop without a recorded reason says «Причина остановки не записана.».

## Consequences

- The JSON of `queue` and the codes of `decide`/`steer` are a public contract; a change needs a new ADR.
- The voice client never needs the page: it reads `queue`, reads out `question`, `choices` and `outcome`, asks
  the owner again before passing `--confirm`, and should always pass `--id`: without it a repeated `decide` runs
  choice `n` of whatever the task asks by then.
- `queue` reads each task with its own project's layout, the page on «Все проекты» with the merged one; they differ
  only where two flows give one stage id different lanes.
- The CLI's writes are said to be by the owner, like the page's.
- A Hermes card in Focus no longer falls back to the stop brief; its «Дать указание» goes to Hermes, not a comment.
