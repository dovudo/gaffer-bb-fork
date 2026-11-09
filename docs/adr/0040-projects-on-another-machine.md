# ADR 0040: Projects on another machine

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md)

## Context

ADR 0009 started an agent on its preset's host, but claim, verify, merge and custom effects ran git and
scripts in the plugin's own process, so a project whose repository lives on a connected server did not
work: the worktree was made (or not) on the wrong machine and the agent could not see it.

## Decision

- Settings gain `machineId` (bb host id, `null` = this machine). Settings are stored as overrides over the
  defaults (ADR 0013), so existing rows read as `null` with no migration. CLI `settings set --machine` /
  `--clear-machine`, `settings show` row "Machine", the Settings form field, and `machine check`.
- A `bb.host` entry (`host.ts`, contract `src/remote/contract.ts`) with three methods: `run` (a node script,
  a shell command, or a program with arguments; cwd, env, timeout, cancellation through the call signal;
  returns exit code, signal, timeout flag and bounded output tails), `exists` (a path) and `ping`. It reuses
  the local script runner (`runWith`, ADR 0034); a program with arguments runs as `exec` of single-quoted
  words. Nothing else: no file reads, no file transfer.
- `remoteExec` (the git port's `Exec`) and `remoteScripts` (the `Scripts` port) call it. An unreachable
  machine is a failed command naming the machine; an abort rejects. A script longer than one host call
  (30 minutes) is cut to 29.5 minutes.
- Routing: `Ports.route(taskId)` returns the ports of the task's project machine (`src/remote/route.ts`).
  `block()` builds each effect per launch with those ports, so every block (claim, build, verify, aiReview,
  merge, revert, retry, rebuild, investigate, custom) uses the same machine without changes to the effects.
- Agents start where the worktree is: `resolveHostId` of the routed ports returns the project's machine (or
  this machine) and refuses a preset pinned to another machine with a hint, instead of starting an agent
  that cannot see its worktree.
- The board's changed-files read, the flow-draft thread (setup) and the project list follow the same
  setting; `projects` reports `machine: { id, name }` for the New task form.

## Consequences

- The engine (Postgres, SQLite store, bb SDK calls) stays on the bb server; only repository work moves.
- The machine is read at each launch. Changing it while tasks are in flight strands their worktrees on the
  old machine: move a project only when its tasks are idle.
- The host entry runs as the daemon's user with its PATH; tools (git, node, npm) must be on that PATH.
