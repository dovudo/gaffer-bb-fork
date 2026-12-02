# ADR 0071: Hermes review cards mirrored into Gaffer

## Status

Proposed. Branch `feat/hermes`. Extends [0063](0063-one-click-triage.md) (the triage button gets a Hermes half)
and reuses the decision card of [0069](0069-owner-brief.md).

## Context

The owner's unfinished work lives in two places: Gaffer tasks and the Hermes agent's sessions (Telegram, cron,
CLI). The Hermes plugin has an unfinished-work review («Незавершённое») with a card per session: goal, what is
done and left, a recommendation, decisions with options, a message for Hermes with `{{dN}}` placeholders, and
what became of that message. It now has CLI commands for other plugins (`bb hermes review --json`,
`review-start`, `review-send`, `review-close`, `review-recheck`; README "CLI for other plugins", schemaVersion 1).
The owner wants one Needs you column with one decision card for both, Hermes staying the owner of its tasks.

## Decision

- **Module `src/hermes/`.** The only way to Hermes is `bb hermes <args>` from the plugin server (port
  `HermesCli`, `realHermesCli` spawns `$BB_CLI` or `bb` with `BB_THREAD_ID`, `BB_PROJECT_ID`,
  `BB_ENVIRONMENT_ID` removed, so Hermes never reads the call as an agent thread's and its `allowAgentTasks` guard
  does not apply). `hermesClient` types each command and checks the JSON with zod at the boundary; a failure is
  `{kind, message}` in plain Russian: `missing` (no `bb hermes`, or no `bb`), `old` (the plugin prints its usage:
  no `review`), `refused` (Hermes' own stderr, already Russian, passed on), `timeout` (exit 2 of `--wait`),
  `broken` (another JSON shape). `bb hermes review` is read at most once a minute (`reviewReader`), whoever asks.
- **Project and flow.** Mirrored cards live in a project "Hermes" (prefix `HRM`), made on first use with
  `createProject`, its flow `flows-proposed/hermes.v1.flow.json` (the same spec as `HERMES_FLOW` in code, a test
  holds them equal) applied with `ApplyMode.Drain`. Stages: `backlog` (put off), `needs_human` (the owner's turn,
  attention), `hermes_working` (Hermes works: machine-like lane, no builder, no worktree, no checks),
  `checking` (Hermes replied without a question: the owner confirms, attention), `done`, `canceled` (not
  needed). `needs_human` and `canceled` are the core's ids instead of `needs_you` and `dismissed`: every flow
  must have `needs_human`, and only `canceled` lands in the Canceled lane. A project on the hermes flow needs no
  bb project: its health is `hermes` (a state added to ADR 0058's; not `bb_missing`), the Projects panel shows a muted «Hermes» badge and no
  Relink, and the new-task pickers list it disabled «(Hermes cards only)». Every stage lists a `goto` action to
  every other stage (`toLater`, `toOwner`, `toHermes`, `toCheck`, `toDone`, `toDismissed`); no git, verify, AI
  review or merge; columns are locked against drag and drop. `checking` sits under Needs you (the lanes have no
  person's Checking role).
- **Store.** Table `hermes_tasks` (migration id 27): `session_id` (key), `task_id` (unique, cascade), `item` (the
  card's JSON as last seen), `missing`, `acted_at`, `error`, `updated_at`. One task per Hermes session: a later
  review updates its card and title, never adds a second task.
- **Triage.** The triage run gets a `hermes` half, run beside the threads half (`TriageDeps.hermes`): the last
  review if it finished within the hour, a running one waited for, else `review-start --hours 48 --wait
  --timeout 540`, then read again every minute while it runs (at most 50 reads). Cards in the buckets
  `waiting_for_me` and `hermes_working` get or update their task (label `hermes`), and every mirrored task moves
  where its card is. Missing or old Hermes skips the half with one line; the threads half is unaffected, and
  Run is enabled with Hermes even without threads or models. The header line is Russian: «Ищу незаконченное:
  треды 12/30, Hermes — идёт…», then «Найдено: 3 в Gaffer, 4 в Hermes» or «… Hermes пропущен: <why>».
- **Sync.** `Engine.mirror` runs once per projection pass after the other watchers (failure reported, never
  stops the pass). Until a task is mirrored it reads nothing; then each fresh read of the review moves every
  mirrored task through its `goto` action, fenced on the counter seen (Hermes is the truth): `resolved` or
  closed → `done`, `dismissed` → `canceled`, snoozed → `backlog`, Hermes at work → `hermes_working`, replied →
  `checking`, none / asks / failed → `needs_human`. A card the review no longer lists is marked `missing`, not
  moved. A review read at or before the owner's last action from Gaffer (`acted_at`) is not applied to that task.
  Once the Hermes project exists (and is not archived) the sync reads even with no task mirrored, and a finished
  review newer than the last one mirrored (`hermes_mirror`, migration id 28, also set by the triage) gets a task
  for each card in `waiting_for_me` whose session has none, through the triage's own `mirrorItems`
  (`src/hermes/fresh.ts`); a session never gets a second task. A task closed in Gaffer (`done` or `canceled`)
  is not moved back while Hermes lists its card as open with the same follow-up (state, sent, finished) as the
  card Gaffer kept; a new follow-up reopens it (`src/hermes/hold.ts`).
- **Card.** RPC `hermesGet` returns the card with the task's stage; the task panel shows it in place of the
  decision card (and no stage buttons), built from the briefer's parts (`BriefedHead`, `BriefedOptions`,
  `BriefedFolds`): Цель ← goal, Сейчас ← first sentence of the recommendation + what is left (240 characters),
  the question and options ← the first decision (its `defaultIndex` recommended), the other decisions as compact
  pickers, «Сделать самому» ← userActions, «Что проверено» ← verified, details ← done and the session. The
  briefer never runs for a mirrored task. «Ответить» (`hermesAnswer`) sends `review-send <id> --choice dN=i …
  --confirm`, or `--text` for the own answer, an edited message (in "⋯") and any answer after Hermes replied;
  the task then waits in `hermes_working`. "⋯" (`hermesAct`): Открыть сессию Hermes (`bb hermes open <id>
  --profile <p>`), Перепроверить (`review-recheck`), Отложить на 12 ч (`review-close --snooze 12`), Не нужно
  (`--dismiss`), Сделано (`--done`); in `checking`, «Сделано» and «Ответить ещё». A refusal is stored on the
  card (`error`) and shown; the board is never broken by it. Done or not needed on a card Hermes no longer lists
  closes the task in Gaffer only, and says so.
- **Board line.** The board row of a mirrored task carries `hermes {line}`; in `needs_human` its card's "❓" line
  is that line instead of Gaffer's stop line: «Hermes спрашивает: <start of the reply>» when Hermes asked back,
  else the first decision's question, else the first sentence of the recommendation (`src/ui/hermes-line.ts`).
- **Only the card moves it.** A raw `goto` would not tell Hermes, and the next sync would undo it. The board row
  and the task detail of a mirrored task carry no stage actions (the detail says `hermes: true`); the card's "⋯"
  menu has no stop actions and no "Set status…", the panel's status picker and flow actions are empty, and a drag
  is refused by every lane with «Задачу ведёт Hermes: …» (`HERMES_MOVES`). The board RPCs `runAction`, `move` and
  `setStatus` refuse it with the same words. The CLI (`action`, `move`) keeps the flow's actions.

## Alternatives

- Hermes' plugin RPCs through `bb.sdk.plugins.callRpc`: the review's JSON view and the CLI's refusals exist only in
  the CLI layer; the owner asked for the CLI.
- Internal (non-spec) effects for the sync moves: needs changes to the version dispatch; `goto` actions are the
  flow's own and show as labels such as «Hermes ждёт вас» if anyone opens the stage's actions.
- A second briefer for Hermes cards: the review already has every field the card needs.
- Mirroring into the project each card is about (ExampleProject, outreach): mixes flows in one project; deferred.

## Consequences

- Two new migrations (ids 27 and 28, appended last); a branch that adds another must renumber.
- The plugin server must find `bb`: `$BB_CLI` or `bb` on its PATH (not verified on a live server yet).
- A changed `HERMES_FLOW` is not applied to an existing Hermes project (only a project without the hermes flow
  gets it).
