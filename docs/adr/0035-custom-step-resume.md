# ADR 0035: Custom step resume

## Status

Proposed

## Context

The core runs each effect step through DBOS (`DBOS.runStep`) under its step name and passes work a retry key `<launch id>:<step name>` (gaffer's, not DBOS's). After a restart, DBOS replays the workflow's steps by position (function ID): the Nth step gets the Nth stored result, and DBOS throws `DBOSUnexpectedStepError` when the stored step's name differs. A step without a stored result runs again. So both the order and the names of steps must be deterministic. A custom effect (ADR 0033) runs project code with side effects, so its steps must not depend on anything that changes between runs, and scripts must know they can run more than once.

## Decision

Steps of a custom effect, in order:

1. `settings`: `readSettings`, as in claim and verify.
2. `custom cwd`: returns `CwdRead = { root, cwd, worktree, key, prefix } | { error }`. When `data.repoPath` is set it reads key and prefix from the store (`getTaskById`, `getProject`; a missing task or project is `{ error: "task <id> not found" }`); otherwise it calls `ports.projects.locate`. Root = `data.repoPath ?? located.repoPath ?? settings.repoPath`, cwd = `data.worktreePath ?? root`, worktree = `data.worktreePath ?? null` (`GAFFER_WORKTREE` = worktree or empty). Errors (no root, task not found, a locate error) come back as `{ error }`; the step rethrows only when its signal is aborted, so cancellation and replay aborts still propagate.
3. `custom: script <name>` or `custom: command <first 12 hex of sha256(command)>`: checks the cwd exists, then the script file (scripts only), then runs it; returns the `ScriptResult`. A missing path is `started: false` with `working directory <cwd> does not exist` or `script .gaffer/effects/<name>.mjs not found in <root>`.
4. `note: <body>` through `say()`.

- On a given path steps 1-4 always run in this order. Every branch (a settings error, a `{ error }` from `custom cwd`, the outcome that picks the note) depends only on stored step results, so a resume takes the same path and the same positions.
- Any `{ error }` or settings error goes to `say` + `needs_human`; there is no try/catch around `run.step`.
- The step's work callback is `(signal, stepKey)`. `GAFFER_STEP_KEY` = stepKey, `GAFFER_STEP_ID` = the first 16 hex of `sha256(stepKey)`. A re-run of the same step after a restart gets the same values.
- The custom effect sets no `retries`; the core never retries a failed custom step.

At-least-once:

- The run step's result is stored only after the child exits. A plugin crash or SIGKILL before that re-runs the script under the same key on resume.
- On process termination the detached group survives as an orphan with no timeout, so it can run at the same time as its re-run. The runner kills with SIGKILL and no grace period.
- A same-process stop or reload does not abort the step's signal (`DBOS.shutdown` leaves running steps alone), and the core module, loaded once per process, is shared by the next load: a stale run that settles after the restart would reach the core and record its result over the resumed run (seen live: the task stayed in its custom stage with no effect). So the scripts port is fenced by the service start's signal (`fencedScripts`): a stop kills the child's group, and a run that was started before the stop, or would start after it, never settles. The resumed run re-runs the script once.
- Scripts must tolerate repeats and concurrent runs and bound themselves with `GAFFER_TIMEOUT_SECONDS`. The documented pattern is a done marker: exit 0 at once when `<dir>/gaffer-<GAFFER_STEP_ID>.done` exists, and write it after success; `<dir>` is `os.tmpdir()` or the output of `git rev-parse --git-dir` in the cwd. Any lock must handle a stale holder and a concurrent orphan.

## Alternatives

- A step name with the raw command: long, and a changed command must still change the name, which a hash does.
- One step for cwd and run together: a cwd error would hide inside the script result, and a replay would re-resolve the repository.
- Core retries: a second run of a non-idempotent script is the user's choice, not the plugin's.

## Consequences

- Changing a custom effect's `script` or `command` changes its step name; tasks pinned to the old version (ADR 0016) keep the old one.
- A crash after the run step does not run the script again on resume. The note step is itself at-least-once: a crash between the comment write and the stored step result can write the note twice.
- A fenced run's workflow stays pending in the old load for the life of the process.
- Tests: a replay fixture (`test/fakes/replay-context.ts`) that, like DBOS, replays stored results by position and rejects a name mismatch; a real-core run (`custom-core`); and a restart test (`custom-restart`) that SIGKILLs a plugin worker process during the script and at the note, then checks that the next worker re-runs the script under the same key, or only the note, once; unit tests for the fence (`src/script/fence.test.ts`). The same-process reload itself is checked only on the installed plugin: a test that stops and restarts the core inside one vitest process does not resume the step at all, unlike the plugin, so it cannot reproduce the reload. The worker runs the repository's TypeScript under node's `--experimental-transform-types` with a test-only resolve hook.
