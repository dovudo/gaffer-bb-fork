---
name: gaffer-bb
description: "Work on or manage Gaffer tasks, or change a project's flow when a person asks, with the bb gaffer-bb CLI, including task keys such as ABC-12."
---

# Gaffer tasks

Use the `bb gaffer-bb` CLI to read your task, report progress on it, and manage tasks. Gaffer owns a task's stage: an agent never changes the stage of the task it works on.

## Work a task

1. Read the task before acting. The detail has the description, stage, branch, worktree, the reason of the last verify or review, attached threads and all comments:

   ```sh
   bb gaffer-bb show ABC-12
   ```

   Use `--json` when the result drives commands or code.

2. Do the work in the worktree you were started in, and commit it. When your turn ends and the thread goes idle, Gaffer takes the branch to verification. You do not report completion by a command.

3. Post one substantive comment at each meaningful milestone: a finished investigation, an implementation ready for checks, a concrete blocker:

   ```sh
   bb gaffer-bb comment ABC-12 --body "Implemented the change; focused tests pass."
   ```

   Comments from your thread are kind `agent`. Use `--body-file <path>` for long text. Add `--notify` to also send the comment to the task's live agent thread.

4. If this thread was not started by Gaffer, attach it so the task shows the work, and detach a finished or dead thread:

   ```sh
   bb gaffer-bb attach ABC-12
   bb gaffer-bb detach ABC-12 --thread thr_dead
   ```

## Stage changes only when a person asks

Do not run `move` or `action` on the task you work on. Run them on a task only when a person asks you to; stages and effects (start, verify, approve, merge, cancel...) are otherwise for people and for Gaffer itself. Flow commands that move tasks (`--mode migrate`, `flow migrate`) run only when a person explicitly asks. If the task cannot proceed, comment with the blocker, what you tried and what would unblock it, then stop.

The owner's rules (`rules list|export` to read; `rules add|edit|disable|enable|remove`) are the owner's standing decisions: Gaffer acts on one only through the brief of a stop. Read them freely; change them only when a person asks.

## Manage tasks (people and planning agents)

`move` and `action` change a task's stage: run them only when a person asks.

```sh
bb gaffer-bb project list            # --all adds archived projects; shows health and open tasks
bb gaffer-bb create --project ABC --title "Fix login" --description-file ./spec.md --priority high --label bug
bb gaffer-bb list --project ABC --stage review --search login --limit 20
bb gaffer-bb update ABC-12 --priority urgent --add-label ui
bb gaffer-bb action ABC-12 start
bb gaffer-bb move ABC-12 todo
```

- `action <key> <effect>` runs any action the task's stage lists (`show <key>`, Actions), custom ones included. An action that needs a change request takes `--comment "<text>"`, stored as a user comment; any other action takes none. A refusal prints its reason and exits 1.
- `move <key> <stage>` takes any stage of the task's flow. Between two built-in stages it runs the kanban effect for that pair when the current stage lists it unchanged from kanban; otherwise the current stage's first own action that goes to the target directly (goto, stopThen or notify). If neither exists, run the named action with `action`; an impossible move is refused. `show <key>` lists the actions; `flow show` the stages.
- `list` knows only built-in stages: `--stage` cannot select a custom stage, and a task in a custom stage lists with the last built-in stage it was in. Read its stage with `show <key>`.
- A builder agent (the thread Gaffer started for a task) does not ask the person. It decides inside the task, records each non-trivial decision in `DECISIONS.md`, and only for a blocker (no access or secrets, an irreversible action outside the working copy, contradictory requirements) runs `bb gaffer-bb ask <KEY> --question "..."`, then stops and waits for the answer in its thread. `ask` is refused for any other thread or task.
- What waits for the person, as the Focus view shows it: `queue [--project <PREFIX>] [--json]` (decisions first, then start questions; each with numbered choices). `decide <KEY> <n> [--text "..."] [--confirm] [--id <id>]` runs a choice by the Focus card's own path and `steer <KEY> --text "..."` gives the task's agent an instruction. Both are the person's: run them only when a person asks, never from a task's own agent thread (refused). A choice marked confirm cannot be taken back: repeat its outcome to the person before passing `--confirm`.
- Projects: `project archive|unarchive <prefix>` (refused while a task is at work unless `--force`; an archived project refuses new tasks and starts nothing by itself), `project rename <prefix> --name <name>`, `project delete <prefix>` (only an archived project with no tasks; bb is never touched). Run them only when a person asks.
- Presets say how agent threads start: `preset create|list|show|update|delete`.
- Each project's pipeline settings (base, verify commands, preset, ...) are `settings show|set --project <PREFIX>`; a project's tasks park in `needs_human` until `settings set` has run once.
- A project can live on another bb machine: `settings set --project <PREFIX> --machine <host-id>` (`bb machine list`; `--clear-machine` returns it here). Git, worktrees, verify/install commands, custom effects and the agents then run on that machine through Gaffer's host entry; `--worktree-root` must be a path there. `machine check --project <PREFIX>` shows whether the host entry answers and sees the repository and worktree root. A preset pinned to a different machine is refused.
- The built-in `aiReview` block (flow effect `{ "block": "aiReview", "params": { "pass": ..., "fail": ... } }`) runs a cross-model reviewer on the task's diff; when the review cannot run the task goes to `needs_human` with `AI-ревью не выполнено: …` unless `onUnavailable` is `pass`.

### Goals and dependencies

- `plan --project ABC --goal-file ./goal.md [--notes-file ./architecture.md]` states a goal: a planner on a strong model reads the repository (read only) and proposes tasks with dependencies; the goal waits in `plan_review` for a person. `plan-show <key>` prints the plan. Approve with `action <key> approvePlan` (tasks go to the backlog) or `approvePlanStart` (they also start by themselves in dependency order), send back with `action <key> rewritePlan --comment "<text>"`. Run these only when a person asks.
- A goal can have its own branch: its tasks start from and merge into it instead of the project's base. `goal-branch <goal>` shows it, `goal-branch <goal> --branch <name>` adopts an existing branch (or names a new one, made from the base by the next task). With the project setting `--goal-delivery pr` every goal gets one at plan approval, and after each merge Gaffer pushes it and keeps one draft pull request per goal; once all tasks are done the goal waits in PR / merge until the PR is merged (then it closes by itself). Run `--branch` only when a person asks.
- A task with open dependencies cannot start: the refusal names them. Dependencies are `blockedBy` on `list`/board rows; the board's `relate`/`unrelate` manage them. A canceled dependency parks its not-yet-started dependents in `needs_human` (`зависимость KEY отменена`).
- A task can carry a contract, the stored definition of done (goal, criteria with a way to check, gates, out of scope). `contract show <key> [--draft]` prints it; `contract set <key> --file <json>` is the owner's command (an agent thread of the task is refused, and a file with `status` or `evidence` is refused: only the evaluator sets those). Tasks made from a plan get a contract from their acceptance lines. Run `contract set` only when a person asks.

## Change the flow (only when a person asks)

A project's flow (stages, effects, columns) is a list of versions; the latest is active. Change it only when a person asks, for example "add a security-review stage":

1. Save one snapshot: `bb gaffer-bb flow show --project ABC --json > snapshot.json`.
2. Copy its `spec` into `flow.json`. The `--base` for step 5 is the same file's `version` (`null` → `builtin`). Never take the spec and the base from separate commands.
3. Edit `flow.json`. A security review reached from review:
   - add the stage `"security_review": {"actions": ["approve", "rework", "cancel"]}` to `stages`;
   - add the effect `"securityReview": {"block": "goto", "params": {"stage": "security_review"}, "label": "Security review"}` to `effects`;
   - append `"securityReview"` to `stages.review.actions`;
   - append `{"stage": "security_review", "title": "Security review", "icon": "shield"}` to `columns`.

   Stage ids allow `_` (`security_review`); effect names allow only letters and digits (`securityReview`).
4. `bb gaffer-bb flow validate flow.json --project ABC` until it prints `valid` (warnings follow it). On `invalid_spec`, fix each `path: message` line and validate again.
5. `bb gaffer-bb flow apply flow.json --project ABC --base <N|builtin>`. Drain is the default: existing tasks stay on their version. On `refused`, follow the hint, not the message (the message mentions a preview, which the CLI does not have): take a new snapshot, redo the edit, apply again.
6. Stop and report the stored version. The output names the migrate command; report it, do not run it.

### Add a custom effect (only when a person asks)

A `custom` block runs a project script or shell command as the plugin's OS user, with no sandbox, and its output is shown on the board and stored. Add one only when a person asks for it, for example "run lint before review":

1. Write the script to `.gaffer/effects/<name>.mjs` in the repository root (not a task worktree): it is read from there and runs at once on the next launch, committed or not. Commit it only if the person asks.
2. Add the effect, with exactly one of `script` or `command`: `"lint": {"block": "custom", "params": {"script": "lint", "pass": "review", "fail": "needs_human"}, "label": "Run lint"}`, then use it as an action or as a stage's `onEnter`. `timeoutSeconds` defaults to 600 (max 3600).
3. Show the person the script and the `flow.json` change before `flow apply`; `flow show` only confirms what is active afterwards.
4. Exit 0 goes to `pass`; a failure goes to `fail` (unset: `needs_human`) with `custom <x> failed: …` as the reason. Point `fail` at a person or reviewed work, never back into the same custom stage: nothing retries or counts attempts, so that loops.
5. The script can run twice (a plugin reload kills it and runs it again; a plugin crash re-runs it while the old run may continue). Make it safe to repeat: exit 0 when `gaffer-$GAFFER_STEP_ID.done` exists in `os.tmpdir()` (or in the output of `git rev-parse --git-dir`), and write that file after success. It must not print secrets.

A custom action runs from the board, a stage's `onEnter`, or `bb gaffer-bb action` when a person asks.

### Moving existing tasks (only when the person explicitly asks)

`bb gaffer-bb flow migrate --project ABC` moves every task to the latest version: idle tasks are repinned, or displaced to `needs_human` when their stage was removed; busy tasks drain, so run it again once they settle. `flow apply --mode migrate` stores and moves in one step. Run either only on an explicit request.

### History and rollback

- `bb gaffer-bb flow history --project ABC` lists VERSION, CREATED, TASKS and STATE. TASKS counts all tasks pinned to a version, done and canceled included.
- `bb gaffer-bb flow rollback <N|builtin> --project ABC --base <the active VERSION from flow history>` stores that version's spec again as the next version. Drain is the default, and the migrate rule above applies. Rolling back to the active spec stores nothing. On `invalid_spec`, pick another version.
- If `flow show` fails with `invalid_version` (the latest version is corrupt), run `flow history`, roll back to an older version with `--base` set to the active VERSION from history, then run `flow show --json` again. This is the one case where `--base` comes from `flow history`.

## Conventions

- `bb gaffer-bb --help` lists the commands; `bb gaffer-bb <command> --help` prints options and limits.
- `--project` takes a project prefix or id (`ABC`), never a bb project id (`proj_...`).
- Repeatable options (`--label`, `--add-label`, `--remove-label`) take a repeated flag or a comma-separated list.
- With `--json` a failure prints `{"ok":false,"error":{"code","message","hint"}}` on stdout.
- One comment per milestone: what changed or was learned, what was validated, remaining risk. No progress pings.
- Link a task in answers with its key, for example `ABC-12`.
- "Разобрать незавершённое" (board button; RPCs importScan, importAnalyze, importRun, importApply, importStart): scans bb root threads that are not running, archived, Gaffer's own or attached; on an explicit press a cheap model sorts them and a strong model proposes tasks for the unfinished ones. Create puts chosen proposals in the backlog without starting them; start is a separate confirmed action. Models: plugin settings importCheapModels / importStrongModels (`bb plugin config gaffer-bb`).
- Flows without git: block `workdir` (`{ "block": "workdir", "params": { "next": "working" } }`) gives the task a plain directory under the worktree root; `build` then works there without a branch (see gaffer-stack/flows/ops.flow.json).
