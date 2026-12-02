# Gaffer reference

[Back to Gaffer](../README.md)

## Develop

Need Node 22.12+.

The Gaffer core is a sibling checkout (`../gaffer`, `"gaffer": "file:../gaffer"`) and must be built first:

```sh
npm --prefix ../gaffer ci
npm --prefix ../gaffer run build
```

Then:

```sh
npm ci
npm run check
```

| Script | What it does |
| --- | --- |
| `npm run check` | biome, type check, `npm run build` ([ADR 0036](adr/0036-build-in-check.md)), unit + integration tests, plugin build. Run before every commit. |
| `npm test` | Unit + integration tests only. |
| `npm run build` | Compile `src/` to `dist/`, except the plugin-checked paths (`src/rpc`, `src/server` and the board entry files), which `build:plugin` bundles. |
| `npm run build:plugin` | Build the bb plugin bundles (`bb plugin build .`). |
| `npm run coverage` | Test coverage into `coverage/tests`. |

## CLI

`bb gaffer-bb` works the board from a terminal or an agent thread. Tasks are addressed by key (`ABC-12`) or id; `--project` takes a project prefix or id. Every command accepts `--json`; a failure prints `{"ok":false,"error":{"code","message","hint"}}`.

| Command | What it does |
| --- | --- |
| `status` | Engine state and task counts per stage. |
| `project create\|list\|show` | Projects (`--name`, `--prefix`, `--bb-project`); `list --all` includes archived ones and shows health and open tasks. |
| `project archive\|unarchive\|rename\|delete <prefix>` | Hide a project (refused while a task is at work, `--force` overrides), restore it, rename it (`--name`), or delete an archived project that has no tasks ([ADR 0058](adr/0058-project-management.md)). |
| `create --title …` | New task in the backlog (`--project`, `--description[-file]`, `--priority`, `--label`, `--parent`, `--preset` for the task's own model, ADR 0092). |
| `list` | Tasks, filtered by `--project`, `--stage`, `--search`, `--limit`. |
| `show <key>` | Task with engine state, allowed actions, threads and comments. |
| `update <key>` | `--title`, `--description[-file]`, `--priority`, `--add-label`, `--remove-label`. |
| `comment <key> --body\|--body-file` | Comment; kind `agent` from a thread, `user` otherwise (`action --comment` is always `user`). `--notify` sends it to the task's newest live agent thread; with none, it is only recorded. |
| `ask <key> --question "…"` | For a builder agent, from its own thread: records the question, moves the task to `needs_human` and waits; the answer arrives in the thread ([ADR 0045](adr/0045-agent-autonomy-and-attention.md)). Refused for any other thread or task, and when the task's flow lacks the `ask` action. |
| `queue [--project] [--json]` | What waits for you, as Focus shows it: decisions first, then start questions, each with the card's goal, facts, question and numbered choices; the JSON is the contract for voice and automation clients ([ADR 0094](adr/0094-focus-queue-cli.md)). |
| `decide <key> <n> [--text] [--confirm] [--id]` | Run choice `n` of what a task asks you, by the Focus card's own path. Refused, with nothing run: a choice that cannot be taken back without `--confirm` (the refusal says what it would do), one only the task panel runs, one that goes with an instruction without `--text`, a task that no longer waits, an `--id` from `queue` that no longer matches, and any agent thread of the task. |
| `steer <key> --text "…"` | «Дать указание»: a waiting task gets the words as its Focus card sends them (a Review task goes back with them, a Hermes card gets your reply, an open question is answered), any other task as a comment to its live agent. Refused from the task's agent threads. |
| `action <key> <effect> [--comment]` | Run any action the task's stage lists, custom ones included. A change request (a `rework` block) needs `--comment`, stored as a user comment; any other action takes none. A refusal exits 1 with its reason. |
| `move <key> <stage>` | Move to any stage of the task's flow through the move rules (see [Board](#board)). |
| `goal-branch <goal> [--branch <name>]` | Show the branch a goal's tasks start from and merge into, or adopt one (an existing branch, also one only the remote has, or a new name made from the base by the next task) ([ADR 0075](adr/0075-a-pull-request-per-goal.md)). |
| `preset create\|list\|show\|update\|delete` | How agent threads are started. |
| `settings show\|set` | Per-project pipeline settings; see [Settings](#settings). |
| `flow show\|history\|validate\|apply\|migrate\|rollback` | The project's flow versions; see [Flow versions](#flow-versions). |
| `attach\|detach <key>`, `threads <key>` | Link bb threads to a task (`--thread`, default: the invoking thread). |

File options are read on the invoking thread's machine. The agent skill is in [skills/gaffer-bb](../skills/gaffer-bb/SKILL.md).

## Pipeline

This section describes the built-in kanban flow the plugin started from. The autonomy loop (interview, contract, evaluator, waiting, gates) is described in [How it works](#how-it-works) and lives in the flows `flows-proposed/claude-sol.v8.flow.json` and `flows-proposed/ops.v4.flow.json`.


A task moves through stages. Entry effects run on their own; a person calls the others (`bb gaffer-bb action <key> <effect>` or the board).

```text
backlog --plan--> todo --start--> claiming --> building --> verifying --> review --approve--> merging --> done
   |______start______^                                                      |                              |
                                                                            +--rework--> building          +--revert--> todo
stop (working stages) -> todo     backlog -> backlog     cancel -> canceled     failures -> needs_human
```

| Stage | What happens |
| --- | --- |
| `backlog`, `todo` | Waiting. `plan` moves a task to `todo`; `start` begins work from either. |
| `claiming` | Claim: branch and worktree in the task's repo. |
| `building` | A bb agent thread (started from a preset) builds the task and commits. |
| `verifying` | Gaffer runs the project's checks on the commits. |
| `review` | A person reads the diff and verify results, then `approve`, `rework` (back to the agent with notes) or `rebuild`. |
| `merging` | Gaffer merges the branch into the project's base branch (setting `base`, default `main`). |
| `done` | Merged. `revert` undoes the merge; `reopen` starts again. |
| `needs_human` | An effect failed or could not decide. `retry`, `rebuild`, `adopt`, `markMerged`, `investigate` or `cancel`. |
| `canceled` | Stopped. `reopen` brings it back. |

Each effect is a parameterised building block (`goto`, `claim`, `verify`, `merge`, …, and `custom`, a project script or shell command; see [Custom effects](#custom-effects)) composed into this flow as data ([ADR 0014](adr/0014-effect-building-blocks.md)). The whole board is the built-in flow spec `KANBAN_SPEC` in `src/spec` ([ADR 0015](adr/0015-flow-spec.md)): stages, effects with their labels and tones, and columns, validated with readable errors. A column may set `drag` (`free`, `stop`: only by stopping the work, `locked`) and `drop` (a person may drop a card there); a missing field takes the `KANBAN_SPEC` column of the same stage, else `free` and no drop. `KANBAN_SPEC` sets `stop` on claiming, building, verifying and review, `locked` on merging, and `drop` on backlog, todo and canceled.

Decisions: [ADR 0007](adr/0007-stages-and-effects.md) (stages and effects), [0008](adr/0008-git-pipeline.md) (git), [0009](adr/0009-agent-threads.md) (agent threads), [0015](adr/0015-flow-spec.md) (flow spec), [0016](adr/0016-flow-versions-and-task-pins.md)-[0021](adr/0021-applying-a-flow-version.md) (flow versions), [0022](adr/0022-board-layout-from-the-active-spec.md)-[0025](adr/0025-checked-spec-action-calls.md) (the board from the spec), [0026](adr/0026-setup-view-and-setup-rpcs.md)-[0029](adr/0029-expected-latest-guard-on-flow-apply.md) (setup and settings views), [0030](adr/0030-flow-cli-commands.md)-[0032](adr/0032-flow-rollback-as-new-version.md) (flow CLI), [0033](adr/0033-custom-effects-as-code.md)-[0035](adr/0035-custom-step-resume.md) (custom effects), [0037](adr/0037-cli-operates-custom-flows.md) (CLI on custom flows).

## Flow versions

A project's flow is a list of immutable versions in the plugin database, numbered 1, 2, … per project; the latest is active, and a project without versions runs the built-in `KANBAN_SPEC` ([ADR 0016](adr/0016-flow-versions-and-task-pins.md)). A task is pinned to the version that was active when it was created, and runs that version's effects until it ends or is migrated.

`bb gaffer-bb flow …` reads and changes a project's versions ([ADR 0030](adr/0030-flow-cli-commands.md)); the agent skill describes the steps:

| Command | What it does |
| --- | --- |
| `flow show` | The active spec on stdout and `ABC runs version N` (or `the built-in kanban`) on stderr; `--json` gives `{project, version, spec}`. |
| `flow history` | VERSION (`builtin` first, then the per-project numbers), CREATED, TASKS (all tasks pinned to the version, done and canceled included) and STATE (`active`, `invalid: <reason>`). |
| `flow validate <file>` | Runs apply's checks on a spec file and prints `valid` and the warnings; stores nothing. |
| `flow apply <file> --base <N\|builtin> [--mode drain\|migrate]` | Stores the file as the next version. `--base` is the `version` of the same `flow show --json` response the spec came from; when another version was stored since, it is refused (`refused`). `drain` (default) keeps existing tasks on their version. |
| `flow migrate` | Moves every task to the latest version, as `migrateFlow` does ([ADR 0031](adr/0031-flow-migrate-command.md)). |
| `flow rollback <N\|builtin> --base <N\|builtin> [--mode]` | Stores an earlier version's spec again as the next version; `--base` is the active VERSION from `flow history`. Rolling back to the active spec stores nothing ([ADR 0032](adr/0032-flow-rollback-as-new-version.md)). |

A refusal prints one `path: message` line per issue, and its hint repeats the command's `--project`. The same is available through RPC (`bb plugin rpc call gaffer-bb <method> --input-file input.json`):

| Method | Input | What it does |
| --- | --- | --- |
| `flowVersions` | `projectId` | Each version with its stored spec and, when it cannot be read, its `issue`; each task's key and pin (`flowVersionId`, `null` for built-in). |
| `applyFlow` | `projectId`, `spec`, `mode` (`drain` or `migrate`) | Checks, stores and registers a new version, then migrates in `migrate` mode. |
| `migrateFlow` | `projectId` | Finishes pending migrations, then moves every task it can to the latest version. |

Results name tasks by key and versions by their per-project number. While the engine starts, each answers `{ ok: false, issues: ["Gaffer engine is starting"] }`.

The Setup view applies through `setupApply`, a `drain`-only wrapper that also sends the version its preview was made against; the engine refuses it inside the project's lock when another version was stored since ([ADR 0029](adr/0029-expected-latest-guard-on-flow-apply.md)). `applyFlow` is unchanged.

How registration works ([ADR 0017](adr/0017-dynamic-registration-by-pinned-version.md)):

- The core keeps one flow, `board`, for the whole process. It is registered as the union of `KANBAN_SPEC` and every readable stored version: stages in first-appearance order, each stage's actions without duplicates plus the internal `displace` and `repin`. A stage keeps its `onEnter` when every spec that has the stage agrees (all without one agree too); otherwise it becomes the internal `enter`, which runs the pinned spec's `onEnter` of that stage, or nothing.
- Each registered effect runs the effect of the same name of the version pinned in the task's snapshot (`data.flowVersionId`, written when the core task is made). Each version's effects are built once per registration. A pinned version without that effect parks the task in `needs_human` with `effect <name> is not in flow version <n>`. A version that cannot be read is left out of the union with a warning; its tasks are refused with `flow version <n> of project <id> is invalid: <issue>`. `limit`, `group` and `retries` come from the first spec that sets them.
- A new version refreshes the registered flow in place and never removes a stage or effect. The newest plugin load's ports build it, also when an older load's engine applies.
- A person's call goes through a gate, in order: a pending migration of the task is finished first (else `waits for a flow migration; run migrateFlow`); the name must be registered and not internal (`not allowed here`); the pin must be readable; a given counter must match (`rejected (stale)`); the pinned stage must list the action (`not allowed in <stage>`). The call is always fenced on the counter the gate checked ([ADR 0018](adr/0018-fenced-effect-calls.md)), and calls of one project run one at a time; `applyFlow` takes a process-wide registry key before the project key ([ADR 0019](adr/0019-keyed-in-process-serializer.md)).
- Engine state lists the pinned stage's actions in spec order with their spec labels and tones, spec-only ones included, and `show` prints their names (from the task's pin while the engine has no stage); a running `enter` shows as the pinned `onEnter`, `displace` and `repin` show as none; `lastError` keeps the raw name.
- An idle build thread submits the action of its stage that is a goto to the build's finished stage (`built` for `KANBAN_SPEC`, [ADR 0020](adr/0020-build-completion-from-the-pinned-spec.md)).
- Board moves follow each task's pin (see [Board](#board)). Create-in-todo and deletion still follow the built-in stages:
  - A task created in todo whose own version has no todo stays in backlog with a comment saying why.
  - Deletion is refused, even with force, while the engine or the task's core task is missing in a project with versions; for an unreadable pin; in a stage outside the built-in ones; for a pinned task outside the working stages with a running effect or a live thread; and where the pinned stage's `onEnter` or `cancel` differs from the built-in. Cancel such a task first.

### Applying a version

`applyFlow` refuses, before storing anything: the internal names `enter`, `displace` and `repin`; changed `limit`, `group` or `retries` of a registered name; a new effect with any of them; an `onEnter` that would become `enter` where another version's `onEnter` of that stage has them; no `backlog`; no `needs_human`; an `onEnter` on `needs_human`; a build block as an action; a build `onEnter` without a goto to its finished stage. Stage ids outside the built-in stages are returned as warnings ([ADR 0021](adr/0021-applying-a-flow-version.md)).

- `drain` stores and registers only: tasks in flight keep their version and finish under it, new tasks get the new one, and the result's task lists are empty.
- `migrate` goes through the project's tasks one at a time, in this order: a task with a pending migration or an unreadable or malformed pin is `unfinished` and left alone; a closed task (core stage `done` or `canceled`) keeps its pin; a task already at the target keeps it (its store copy is re-synced, and if it sits idle in a stage the target lacks it is displaced again); a task with a running effect or a live thread is `draining`; an idle task in a stage the target keeps is `migrated` with `repin`; an idle task in a stage the target removes is `displaced` to `needs_human` with `stage <stage> was removed in flow version <n>`. No stage is entered again, so no claim or build reruns.
- Each move is durable: an intent row is written, the core task's pin is changed, then `repin` or `displace` is called with the intent's counter and the request id `migrate:<taskId>:<target>:<counter>`, then the store copy is written and the intent deleted. Which of the two is called is decided from the core task at call time.
- The intent's counter decides what a leftover intent means: if the counter has not moved, the move is resumed; if it has and the pin is the target's, the move landed and only the bookkeeping is finished; if it has and the pin is the old one, the intent is dropped and the task drains. The request id only guards a repeated submit. A pending intent is never overwritten by a later apply.
- Leftover intents are finished when the plugin builds its engine (RPC answers `starting` until then), before any call of that task, and by `migrateFlow` and `applyFlow` in `migrate` mode. This runs inside the key the caller already holds. A task whose intent cannot be finished refuses calls until `migrateFlow` succeeds.
- The gate reads the task after finishing its intent, so a call checks the moved task. A counter taken before a migration is stale afterwards. Draining and unfinished tasks need `migrateFlow` (or `bb gaffer-bb flow migrate`) once they settle.

## Custom effects

A `custom` effect runs a project script or a shell command in a child process, never inside the plugin ([ADR 0033](adr/0033-custom-effects-as-code.md), [0034](adr/0034-script-runner-in-a-child-process.md)). A person adds it to a flow spec like any block, as a stage's `onEnter` or as a board action:

```json
"lint": {
  "block": "custom",
  "params": { "script": "lint", "timeoutSeconds": 600, "pass": "review", "fail": "needs_human" },
  "label": "Run lint"
}
```

| Param | Meaning |
| --- | --- |
| `script` | Runs `<root>/.gaffer/effects/<script>.mjs` with the plugin's own node. A lowercase name of letters, digits and dashes. |
| `command` | Runs `bash -c <command>`. Not blank; no control characters other than tab and newline, no line or paragraph separators, no invisible format characters (bidi, zero-width). |
| `timeoutSeconds` | 1 to 3600, default 600. |
| `pass` | The stage on exit 0. |
| `fail` | The stage on a non-zero exit, a kill by signal or an unknown exit. Unset: `needs_human`. |

Set exactly one of `script` and `command`. Validation does not check that the script file exists.

- **Where.** `<root>` is the task's claimed `repoPath`, else the linked bb project's source path, else the `repoPath` setting. The script file is read from the root checkout, not the worktree, so a change on the task's branch does not change which script runs. This is not a guarantee: with no sandbox, anything running as the plugin user (including an agent) can still write the root checkout. The cwd is the task's worktree when it has one, else the root.
- **Env.** `PATH`, `HOME`, `LANG`, `TMPDIR` from the plugin, plus `GAFFER_TASK_ID`, `GAFFER_TASK_KEY`, `GAFFER_PROJECT`, `GAFFER_REPO_PATH` (the root), `GAFFER_WORKTREE` (empty without one), `GAFFER_STEP_KEY`, `GAFFER_STEP_ID` and `GAFFER_TIMEOUT_SECONDS`. The allowlist keeps the env clean; it is not a security boundary.
- **Limits.** No stdin. On a timeout or a cancel the whole process group gets SIGKILL with no grace period. Each stream keeps its last 8 KiB; carriage returns become newlines and other control characters are removed. A background process that keeps the pipes open makes the run read as a timeout.
- **Outcomes.** Exit 0 goes to `pass` and clears the task's reason, with the note `Gaffer: custom <x> passed`. A non-zero exit (`exit <code>`), a signal (`killed by <signal>`) or an unknown exit goes to `fail` with the reason `custom <x> failed: …` and the last 500 characters of stderr (else stdout); build reads that reason as steer text. Without `fail` it goes to `needs_human` with that reason. A timeout, a missing script or working directory, a start failure, a repository-lookup error or unconfigured settings always go to `needs_human` (`custom <x> failed: …`). `<x>` is `script <name>` or `command <first 12 hex of its sha256>`.
- **No retries.** The core never retries a custom step, and nothing counts attempts: a `fail` route that leads back into the same custom stage loops. Let `fail` lead to a person or to work a person reviews.
- **At least once.** Steps are `settings`, `custom cwd`, `custom: <x>`, `note: <body>` ([ADR 0035](adr/0035-custom-step-resume.md)). If the plugin process dies while the script runs, the script runs again under the same `GAFFER_STEP_KEY` when the core resumes, and the old one keeps running as an orphan with no timeout. A plugin reload or service stop kills the running script's process group, and the core runs it again under the same key. Make scripts safe to repeat: exit 0 at once when `<dir>/gaffer-$GAFFER_STEP_ID.done` exists and write it after success, where `<dir>` is `os.tmpdir()` or the output of `git rev-parse --git-dir` in the cwd. Any lock must handle a stale holder and a concurrent orphan.
- **Triggers.** A stage's `onEnter`, a board action, or `bb gaffer-bb action` ([ADR 0037](adr/0037-cli-operates-custom-flows.md)).

### Trust

A custom effect runs as the plugin's OS user with no sandbox, with network and filesystem access.

- Anyone who can write the root checkout can change a script; the next run uses it, committed or not.
- Anything a script or command loads from the task's worktree (package scripts, configs, tools) runs unreviewed, as with verify and install.
- Anyone who can apply a flow version (`flow apply`, `flow rollback`, the setup or board RPC through the remote UI, an applied draft) can add a `command` and run any command as the plugin user.
- Output is published: both 8 KiB tails are stored as the step result, and the excerpt goes into the task comment and reason, the board, history, ledger feedback and the build agent's steer text. Scripts must not print secrets.
- Review before running: read the spec file you pass to `flow validate` and `flow apply`, or the setup preview's `custom effect <name> runs …` line, and read the script in the repository. `flow show` only confirms what is active after an apply.
- The setup draft prompt never offers `custom`; a hand-edited draft can still contain one, and the preview line shows it.

## Board

The board renders the project's active spec: its latest version, or `KANBAN_SPEC` without one ([ADR 0022](adr/0022-board-layout-from-the-active-spec.md)). The kanban template renders exactly as before.

| Method | Input | What it does |
| --- | --- | --- |
| `layout` | `trackerId` | The active spec's columns (`stage`, `title`, `icon`, `drag`, `drop`) in board order, and as `fallback` the `KANBAN_SPEC` columns it lacks. An unreadable latest version answers `Gaffer: <reason>`. |
| `runAction` | `key`, `version`, `effect`, `comment?` | Runs a spec-only action of the task's pinned stage ([ADR 0025](adr/0025-checked-spec-action-calls.md)). A built-in action is refused (use the buttons or moves); a `rework` block needs `comment`, written as your change request; any other action takes none. Writes `<label> by You`. |
| `retry` | `key`, `version` | The Retry button's call; Retry and Cancel no longer go through `move`. |

- A new flow version moves the board's change mark, so the board and its layout refresh at once.
- A task whose stage the active spec has no column for (an older pin) gets an appended column: the `KANBAN_SPEC` one, else its stage id, free and not a drop target. After a failed layout fetch nothing can be dragged until a fetch succeeds.
- Rows and details carry the task's raw `stage`, its pinned stage's `actions` (with `builtIn`, `needsComment`, `relabeled`, `retoned` and the `target` stage of a spec-only goto, stopThen or notify), `hiddenEffects` and, on rows, `missingStages` (the kanban stages the pin lacks); a detail also its column's `stageTitle`, `stageIcon` and `stageDrag` ([ADR 0024](adr/0024-spec-actions-on-the-board.md)).
- A hard-coded button (Approve, Request changes, Retry, Release, a stop choice, …) shows only when every effect it runs is the built-in one in the pinned stage; it takes a changed label or tone of its effect. A stage `KANBAN_SPEC` lacks shows none of them: its actions are under Flow actions in the detail. A direct call to a hard-coded RPC, a stop choice included, is refused with `<label> is a flow action here; use Flow actions` or `<label> is not allowed in <stage>` when its control or stop choice is hidden; Release is refused where the pin drops `stop` ([ADR 0024](adr/0024-spec-actions-on-the-board.md)).
- A move picks its effect from the pin ([ADR 0023](adr/0023-moves-from-the-pinned-spec.md)): an unknown target is refused; between kanban stages, today's move effect when the pinned stage lists it unchanged; else the first spec-only action of the stage whose block (goto, stopThen or notify) targets the stage; a listed but changed kanban effect answers `is not a board move in flow version <n>; use the task's actions`; anything else `is not allowed`, naming the stage's actions. A card may be dropped on a `drop` column between kanban stages that its pin has, when the kanban move between them is unchanged, or on the target of one of its actions.
- The CLI `move` takes any stage the task's pin defines and follows the same rules; the CLI `action` runs any action the pinned stage lists through the same checked call as `runAction`, built-in ones included, with `--comment` for a change request ([ADR 0037](adr/0037-cli-operates-custom-flows.md)). A name neither built in nor defined by the task's stored pin fails with `invalid_value`, its hint listing both. `list --stage` still takes only built-in stages, and `list` prints a task in a custom stage with the last built-in stage it was in; `show` prints its stage.

## Setup

A project with no flow version and no tasks opens on the Setup view ([ADR 0026](adr/0026-setup-view-and-setup-rpcs.md)); a project with tasks but no version runs the built-in kanban and opens on the board. Setup under the header's `⋯` and the Settings gear open either view at any time.

- Skip for now and Close return to the board; the choice lasts for this project until the page reloads.
- Opening Setup or Settings closes the task panel. A full-size panel hides the board only on the board itself.
- The view switch, filters and New task are hidden on Setup and Settings. View keys still change the board view underneath, which shows after Skip or Close.
- The view refreshes on every board change.
- Use kanban previews the built-in template. Describe your flow starts an agent thread that drafts a spec from your description ([ADR 0027](adr/0027-flow-drafts-from-an-agent-thread.md)); it needs configured settings with a preset and a project linked to a bb project. The agent runs in the linked project's source checkout (else `repoPath`) with the preset's permissions; it is asked not to edit files, but that is not enforced. The view polls the thread, stops after three idle answers or a failure, and offers Check again (also after a failed thread lookup). A finished draft offers Preview draft.
- A preview shows its issues or warnings, the columns, and `Changes against <base>` (`version N` or `built-in kanban`), with a `custom effect <name> runs …` line for each new or changed [custom effect](#custom-effects). Apply is disabled when nothing changes. If another version was stored since the preview, Apply is refused; Preview again refreshes it.
- Applying from Setup drains: open tasks, counted by each task's current engine stage, stay on their flow. To move them, run `bb gaffer-bb flow migrate --project <PREFIX>`, or `bb plugin rpc call gaffer-bb migrateFlow --input-file input.json` with `{"projectId": "<trackerId>"}` (see [Flow versions](#flow-versions)).

| Method | Input | What it does |
| --- | --- | --- |
| `setupState` | `trackerId` | `needsFlow`, `implicitFlow`, `configured`, the latest `version`, `flowName`, `describeBlocked` and the `kanban` template. |
| `flowPreview` | `trackerId`, `spec` | The spec's issues, or its warnings, columns, change lines, base and open task count; writes nothing. |
| `setupApply` | `trackerId`, `spec`, `baseVersion` | Applies in `drain` mode when the latest version is still `baseVersion`. |
| `describeFlow` | `trackerId`, `description` | Starts the drafting thread; answers `{ threadId, path }`. |
| `flowDraft` | `trackerId`, `threadId` | `running` (with `idle`), `failed` (with `reason`, `retry`) or `done` (with the draft and its preview). |
| `projectSettings` | `trackerId` | The settings, or `null` and the issue of an invalid row, and the preset names. |
| `saveSettings` | `trackerId`, `patch`, `reset?` | Writes the changed fields; answers the settings or `{ field, message }` issues. |

## Settings

Each project has its own settings in the plugin database ([ADR 0013](adr/0013-project-settings-stored-as-data.md)). `bb gaffer-bb settings show --project <PREFIX>` prints them; `settings set` changes only the given fields. Without `--project`, both use the project linked to the invoking bb project, else the only project.

| Field | Flag | Meaning | Default |
| --- | --- | --- | --- |
| `base` | `--base` | Branch tasks start from and merge into. | `main` |
| `verify` | `--verify name=run`, `--clear-verify` | Checks run on the commits and again after the rebase before merging. | none |
| `install` | `--install`, `--clear-install` | Command run in a new worktree before the agent starts. | none |
| `maxAttempts` | `--max-attempts` | Verify failures before the task needs a person (1-20). | 2 |
| `pushAttempts` | `--push-attempts` | Merge tries while the base branch keeps moving (1-20). | 3 |
| `worktreeRoot` | `--worktree-root` | Absolute directory for task worktrees. | `<tmpdir>/gaffer-bb-worktrees` |
| `repoPath` | `--repo-path`, `--clear-repo-path` | Repository used when the linked bb project has no source path. | none |
| `presetName` | `--preset`, `--clear-preset` | Preset of the build agent. | none |
| `investigateModel` | `--investigate-model` | Model of the investigate thread. | `claude-opus-5-5` |
| `tokenBudget` | `--token-budget`, `--clear-token-budget` | Tokens one task may use across its Gaffer-launched threads; over it the task goes to needs_human until a person continues with a higher limit ([ADR 0044](adr/0044-token-accounting-and-budget.md)). | none |
| `goalTokenBudget` | `--goal-token-budget`, `--clear-goal-token-budget` | Tokens all tasks of one goal may use; at 80% of its own budget a task gets one warning comment, and over the goal budget the goal's tasks that have not started wait while the goal asks the owner to raise it by half or stop the rest ([ADR 0076](adr/0076-owner-sees-what-is-wrong.md)). | none |
| `autonomy` | `--autonomy strict\|off` | `strict`: builder threads ask no questions, record decisions in `DECISIONS.md` and escalate only blockers with `ask`; `off`: as before ([ADR 0045](adr/0045-agent-autonomy-and-attention.md)). | `strict` |
| `machineId` | `--machine`, `--clear-machine`, `--force` | bb machine the repository, worktrees, checks and agents run on; refused when the linked bb project has no folder there unless `--force` ([ADR 0040](adr/0040-projects-on-another-machine.md), [0049](adr/0049-project-link.md)). | this machine |
| `humanCheck` | `--human-check always\|gated` | `gated`: a task the evaluator found clean finishes by itself; anything with a gate, an owner criterion or a builder note under Needs owner stops at a person ([ADR 0056](adr/0056-gates.md)). | `always` |
| `maxRunning` | `--max-running` | Tasks of this project that may work at once; To start starts the next one when a slot frees; 0 keeps the queue manual ([ADR 0059](adr/0059-queue-and-wip-limit.md)). Plugin setting `maxRunningTotal` caps all projects (default 4). | 2 |
| `threads` | `--threads tidy\|keep` | `tidy`: AI review, evaluator, briefer, planner, investigator and triage threads start hidden in bb (they open from the task panel), and a done or canceled task's threads are archived 10 minutes later; reopening the task unarchives its builder thread ([ADR 0072](adr/0072-tidy-agent-threads.md)). `keep`: every thread stays visible. | `tidy` |
| `watchdog` | `--watchdog on\|off` | `on`: a running task with no sign of life for `stuckAfterHours` (plugin setting, default 4; looked at every `stuckCheckMinutes`, default 60) gets one nudge, and waits for you if it is still stuck as long again ([ADR 0086](adr/0086-stuck-task-watchdog.md)). `off`: never watched. | `on` |
| `maxWaitHours` | `--max-wait-hours` | Longest single wait of the evaluator loop, 1–24 ([ADR 0053](adr/0053-waiting.md)). | 24 |
| `roundTokenLimit` | `--round-token-limit` | Tokens one builder round may use when the task has no budget; with a budget a round gets a third of it ([ADR 0052](adr/0052-evaluator-loop-and-drift.md)). | 3 000 000 |
| `goalDelivery` | `--goal-delivery local\|pr` | `pr`: every goal gets its own branch at plan approval; after each merge into it Gaffer pushes it and keeps one draft pull request per goal into `base`, and the goal waits in PR / merge until it is merged ([ADR 0075](adr/0075-a-pull-request-per-goal.md)). `local`: nothing is pushed; a goal has a branch only when you name one (`goal-branch <goal> --branch <name>`). | `local` |
| `prMergeMethod` | `--pr-merge-method merge\|squash\|rebase` | How «Слить сейчас» merges a goal's pull request on GitHub. | `merge` |
| `runbook` | `--runbook`, `--runbook-file`, `--clear-runbook` | How to run and verify the project; the interviewer, builders and the evaluator read it ([ADR 0055](adr/0055-project-runbook.md)). | none |

- A project must be configured before its effects run. Until `settings set` has run once for it, claim, build, verify and merge park its tasks in `needs_human` with the command to run; `--reset` alone accepts the defaults.
- An empty verify list means verify and the re-check before the merge run no commands.
- Repeated `--verify` replaces the whole list; `--clear-verify` empties it. `--reset` starts from the defaults and can be combined with field options.
- Agent work needs a linked bb project and a preset. `repoPath` is only the fallback repository when the linked project has no source path.
- A task of a goal with its own branch starts from, rebases onto and merges into that branch instead of `base`; `base` stays the target of the goal's pull request ([ADR 0075](adr/0075-a-pull-request-per-goal.md)).
- Each effect launch reads the settings once, so a change applies from the next launch. Revert targets the branch the merge went to (`main` for merges made before settings existed).
- A stored row that fails validation blocks the project's effects; its error names the flag to fix it, or `--reset`.
- The Settings view edits the same fields ([ADR 0028](adr/0028-settings-over-board-rpc.md)). Save sends only the changed fields; verify is one `name=run` line per command, read-only when a command cannot round-trip that way. Issues show next to their field. An invalid stored row shows its issue with only Reset to defaults.

```sh
bb gaffer-bb settings set --project ABC --preset builder --verify 'tests=npm test' --verify 'lint=npm run lint'
```

## Upgrading

Check the optional integration settings after upgrading. Existing Hermes mirror projects keep syncing in `auto` mode. Set `hermesReview on` to import from a configured Hermes Bridge for the first time. If you relied on the previous built-in Linear team mapping, set your pairs explicitly in `syncLinearProjects`.

Settings replace the built-in demo values, and the effects take a new first step. Before installing this version:

1. Quiesce: stop building tasks with their `stop` action, or let their agents finish and settle in review, because an idle agent thread starts verify on its own. Start no tasks and call no actions. For every task, wait until `bb gaffer-bb show <KEY> --json` reports `engine.effectState` null.
2. Install the plugin and restart bb.
3. Run `bb gaffer-bb settings set --project <PREFIX> ...` for every project before its tasks run again.
4. A launch caught mid-effect replays with the new step order: it may park in `needs_human` or fail with `lastError` set, and nothing retries it. Recover it with its stage's actions; a task stuck in `merging` has none yet.

## Smoke test

[smoke/README.md](../smoke/README.md): end-to-end run on a demo repo with a real agent. Run only with approval.

Rules for contributors and agents: [AGENTS.md](../AGENTS.md). Decisions: [docs/adr](adr/README.md).

## Autonomy and attention

Builder threads follow the project's `autonomy` setting (see [Settings](#settings)); the person is told about tasks that need them by push notification ([ADR 0045](adr/0045-agent-autonomy-and-attention.md)).

- Plugin setting `notify` (Settings → Installed plugins → Gaffer, or `bb plugin config gaffer-bb set notify attention|all|off`): `attention` (default) announces a task entering review, `needs_human`, `pr_open` or `plan_review`; `all` also announces done; `off` is silent. One notification per entry into the stage; entries within 60 seconds go out as one summary. The stage list is `NOTIFY_STAGES` in `src/notify/stages.ts`. Delivery uses bb's `push-notifications` plugin; a failure is logged and never touches the task. The push names the question and the recommended option of the stop's brief ("<KEY>: <question>", "Рекомендую: …"), waiting up to 6 minutes for the brief ([ADR 0074](adr/0074-owner-attention.md)).
- Plugin setting `remindAfterHours` (default 12, 0 off): a task that has waited for you longer is recalled once a day in one message. Plugin setting `digestTime` ("HH:MM" local time of the bb server, default 09:00, `off`): the daily digest push, not sent when nothing happened and nothing waits. «Сводка» under the toolbar's `⋯` shows the same since your last look; the Needs you header's «Принять все рекомендации» answers several briefed cards at once after one «Уверены?» and a 5-second countdown, and leaves to you, with the reason, anything that merges, closes, stops an agent, reaches outside, deletes, needs your text or is stale ([ADR 0074](adr/0074-owner-attention.md), [ADR 0091](adr/0091-accept-all-asks-once-and-guards.md)).
- Owner rules ([ADR 0077](adr/0077-owner-rules.md)): after you answer a briefed card, «Не спрашивать о таком?» proposes a general rule you can edit and save for all projects or one. The briefer is given the enabled rules; when one plainly covers a stop, Gaffer runs that option itself (never a merge, a push, a budget raise, a cancel or delete, a scope change or accepting failed work), says «Gaffer: решил сам по правилу №N …» in the task, and does not announce the stop. «Это было неверно» on that line narrows, turns off or marks the rule; two marks turn it off. Toolbar «Правила» and `bb gaffer-bb rules list|add|edit|disable|enable|remove|export` read and edit them.
- PR self-check (plugin settings `prPollSeconds`, default 60, and `prPollMaxErrors`, default 5; set in Settings → Installed plugins → Gaffer, or `bb plugin config gaffer-bb set prPollSeconds 120`). On the engine's own projection pass, a task whose pinned stage has a `checkPr` action (`pr_open` in the shipped flow; found by the block, not the stage name) is asked about its PR through the project's git port (`gh` on the project's machine) at most once per `prPollSeconds`, at most 5 tasks per pass, the longest-unchecked first; a task is first asked one interval after the engine first sees it. An open PR writes nothing. A merged, closed or vanished PR goes through the stage's own check action, exactly as the "Проверить PR" button (gate, spec pin and counter fence apply, so a click at the same moment gives one action). A `gh`/network failure only warns in the log; `prPollMaxErrors` failures in a row park the task in `needs_human` ("не удаётся проверить PR: …") once, and one success resets the count. `prPollSeconds` 0 turns the self-check off; the button stays. The failure count and the last-check times live in memory: a restart loses them and costs one check per task, one interval later.
- The `ask` and `answer` actions must be listed by the flow: `ask` in the build stage, `answer` ("Ответить и продолжить") in `needs_human`. `flows-proposed/` holds `claude-sol` and `ops` with them. A pending interaction in a builder thread (a question asked the interactive way) sends the task to `needs_human` through `ask` as well, with the reason `Агент ждёт ответа в треде: …`.
