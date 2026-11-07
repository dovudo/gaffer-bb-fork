# ADR 0033: Custom effects as code

## Status

Proposed

## Context

Blocks (ADR 0014) are a closed set written in this repository. A project often needs one more step in its flow: run its linter, a smoke script, a deploy check. Today that needs a new block and a plugin release. A user-defined step runs code the plugin did not ship, so what runs, where, as whom, and who can add it must be explicit.

## Decision

Block kind `custom` (`BlockKind.Custom`), params `customParams` in `src/effects/params.ts` (zod strict object):

- `script`: a name matching `^[a-z][a-z0-9-]*$`; the file `<root>/.gaffer/effects/<script>.mjs`.
- `command`: a shell command run by `bash -c`. Not blank; no control characters (`\p{Cc}`) other than tab and newline, no line or paragraph separators (U+2028, U+2029), and no Unicode format characters (`\p{Cf}`).
- Exactly one of `script` or `command` (`set exactly one of script or command`).
- `timeoutSeconds`: integer 1..3600, default 600.
- `pass`: the stage on exit 0. `fail` (optional): the stage on a non-zero exit, a kill by signal or an unknown exit; without it the task goes to `needs_human`.
- `stageKeys` is `["pass", "fail"]`, so the flow spec checks both stages exist (ADR 0015). Validation does not check that the script file exists.

What runs:

- A script runs as `<node> <root>/.gaffer/effects/<script>.mjs`, where `<node>` is the plugin's own `process.execPath`. The file is read from the root's working tree at launch, committed or not.
- A command runs as `bash -c <command>`.
- Both run in a child process (ADR 0034); the plugin never imports or evaluates them.
- `<root>` is the `repoPath` claim stored in the task data, else claim's order (`locate().repoPath ?? settings.repoPath`). The cwd is `data.worktreePath ?? <root>`.
- Env: `PATH`, `HOME`, `LANG`, `TMPDIR` from the plugin process, plus `GAFFER_TASK_ID`, `GAFFER_TASK_KEY`, `GAFFER_PROJECT`, `GAFFER_REPO_PATH` (= root), `GAFFER_WORKTREE` (`data.worktreePath`, empty when none), `GAFFER_STEP_KEY`, `GAFFER_STEP_ID`, `GAFFER_TIMEOUT_SECONDS` (ADR 0035). The allowlist keeps the env clean; it is not a security boundary.
- Permissions: the plugin's OS user. No sandbox; network and filesystem are open as for that user.

Outcome, as with verify (`verify-outcome.ts`); every note goes through `note()` and is stored as `Gaffer: <body>`. The first rule that matches wins, in this order: not started → timed out → exit 0 → signal → non-zero exit → exit unknown. So a timed-out run is a timeout even when it reports exit 0 (a background process held the pipes, ADR 0034) or `SIGKILL` (the group kill).

- Not started (a missing script, cwd or repository, a repository-lookup error, a start failure, or unconfigured settings) → `needs_human`, `custom <x> failed: <message>`. A missing cwd is `working directory <cwd> does not exist`; a missing script is `script .gaffer/effects/<name>.mjs not found in <root>`.
- Timeout → `needs_human`, `custom <x> failed: timed out after <N>s`.
- Exit 0 → `pass`, `reason: null`, note `custom <x> passed`.
- Non-zero exit → `custom <x> failed: exit <code>: <excerpt>`; a kill by signal → `custom <x> failed: killed by <signal>: <excerpt>`; no code and no signal → `custom <x> failed: exit unknown: <excerpt>`. `: <excerpt>` is left out when the excerpt is empty. With `fail` set: goto `fail` with `reason` = the body (build reads it as steer text). Without: `needs_human` with that reason.
- `<x>` is `script <name>` or `command <12 hex>`; `<excerpt>` is the cleaned last 500 code points of stderr when its trimmed text is not empty, else of stdout.
- No retries, no `limit`, no `group`, and no attempt count: unlike verify's `maxAttempts`, nothing stops a `fail` (or `pass`) route that leads back into a stage whose `onEnter` is the same custom effect. `fail` should lead to a person or to work a person reviews; use `needs_human` (or leave `fail` unset) when the failure cannot be fixed automatically. A loop guard is a shortcoming.

Triggers: a stage's `onEnter` or a board action (`runAction`, the board RPC). `bb gaffer-bb action` runs it when the stage lists it ([ADR 0037](0037-cli-operates-custom-flows.md)).

Trust boundary = the repository contents (the root checkout and the task's worktree) plus the flow versions:

- Anyone who can write the root checkout can change a script; the next launch runs it.
- The task's worktree, written by its build agent, is inside the boundary too. Anything a command or script loads from the cwd (package.json scripts, configs, tools, files it imports by relative path) runs as the plugin user without review, as with verify and install.
- The script file is read from the root checkout, not from the worktree, so a change on the task's branch does not change which script runs. This is not a guarantee: with no sandbox, anything running as the plugin user (including an agent) can still write the root checkout. Keep reading from the root.
- Anyone who can apply a flow version (CLI `flow apply`/`flow rollback`, the setup or board RPC through the remote UI, an applied draft) can add a `command` and run any command as the plugin user.
- Output is published: both stream tails (up to 8 KiB each) are stored as the durable DBOS step result, and the cleaned excerpt is stored in the `Gaffer: custom …` task comment and in `data.reason`, shown on the board (also through the remote UI), in history and ledger feedback, and passed to the build agent as steer text. Scripts must not print secrets.
- Review before running: read the spec file passed to `flow validate`/`flow apply`, or the setup preview's `custom effect <name> runs …` line (`src/setup/custom-lines.ts`), and read a script's file in the repository. `command` rejects control characters other than tab and newline, line and paragraph separators, and Unicode format characters (`\p{Cf}`: bidi controls, zero-width characters), so the spec file and the preview line (which quotes the command as JSON) show what runs. `flow show` only confirms what is active after an apply.
- The draft prompt (ADR 0027) omits `custom` from its block list and enums and forbids it; a hand-edited draft can still contain it, and the preview line shows it.
- An agent adds a custom effect only when a person asks, shows the script and the spec change, and commits only if asked.

## Alternatives

- `import()` or `eval` in the plugin process: a script could crash, block or read the plugin's memory and secrets.
- A sandbox (container, seccomp, separate user): not available in every bb host; out of scope, listed as a shortcoming.
- Refusing `custom` in setup apply: the setup view is the person's main flow editor; the preview line is the review point instead.

## Consequences

- Extends ADR 0014 (one more block, one dependency `src/effects → src/script`) and ADR 0015 (one more kind in the spec).
- `src/setup` imports `customParams` from `src/effects/index.ts` for the preview line; `src/effects` does not import `src/setup`.
- A custom stage routed back into itself loops without bound (see Outcome).
- Kanban has no custom block; its behaviour and replay are unchanged.
- A missing script is found only at run time (`needs_human`).
- The README and `skills/gaffer-bb/SKILL.md` repeat the trust and review rules, the worktree and output bullets, and the loop warning.
