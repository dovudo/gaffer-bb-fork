# ADR 0089: Checks run detached on the machine and are polled

## Status

Proposed. Branch `fix/outage`.

## Context

A check ran as one host call of up to 15 minutes (`remoteExec`, `src/remote/client.ts`). Each dropped link lost the
call: the check started again from zero (a 6-minute vitest run), which added load and made more drops. An engine
restart in the middle of a check did the same.

## Decision

- **Detached run, polled.** The verify checks and the claim's install (`runHeavy`, `src/effects/heavy-run.ts`) run
  one script on the machine through the existing exec port (`src/detached/script.ts`, no change to the host entry or
  its contract): it starts the command in its own process group with SIGHUP ignored and every output redirected
  (`nohup` refused to start without a terminal on macOS: "can't detach from console"), writes `pid`, `started`, `out` and, at the end, `exit` (written
  to a temporary name and moved), and answers at once. The engine polls the same script every 5 s
  (`detachedRun`, `src/detached/run.ts`) until `exit` is there, and returns the exit code and the tail of the output
  (20 000 bytes), as the one long call did.
- **Where and by what key.** `<worktree's own git dir>/gaffer-checks/<name>-<HEAD 12>`, `name` = task key, step, a
  hash of the command, and the stage visit (core `enteredAt`). The git dir of a worktree is never committed and goes
  with the worktree. HEAD in the key: a result is only ever read for the commit it checked, never for older code
  after a new commit, and a changed check command never reads the old command's result. The visit in the key: a
  re-run after a lost link (the machine watcher's `enter`, ADR 0087) or an engine restart (the same step run again)
  attaches to the same run; the owner's «Run the checks again» and a new builder round are a new visit and run
  afresh.
- **Never two copies.** A run is alive when `kill -0 <pid>` answers and, where `/proc/<pid>/cmdline` or `ps` can
  tell, its arguments carry the run's marker `gaffer-check:<key>` (so a reused pid is not taken for it). The start
  attaches to an alive run, reads an existing `exit`, and otherwise creates the directory with `mkdir` (atomic). A
  machine-wide list of live runs (`$GAFFER_CHECKS_ACTIVE`, default `$TMPDIR/gaffer-checks-<uid>`) makes a start
  answer `BUSY` while another live check runs on the machine: it covers the window after a restart in which the
  in-memory lock of ADR 0088 is empty. A `BUSY` longer than twice the timeout starts anyway.
- **A stale run** is a directory with no `exit` and no live process (the machine rebooted, the process was killed):
  a start removes and starts it again; a poll that finds it gone starts it again, at most twice, then reports «the
  check stopped on the machine without an exit code».
- **Timeout** 15 minutes, counted on the machine from `started`: the engine kills the process group and returns the
  output with "timed out", as before. An aborted step (a person stopped or moved the task) kills it too.
- **A lost poll** is asked again; only after 10 minutes of lost polls (counted in polls) does the step report the
  lost link, and the task waits for the machine (ADR 0087) while the run goes on there.
- **Clean-up**: a start removes the directories of other HEADs of the worktree that are not alive; the worktree's
  removal removes the rest.
- **Setting** `detachedChecks` (plugin setting, default on); off runs each check as one call, as before.

## Alternatives

- `setsid`/`nohup`: `setsid` is not on macOS and `nohup` failed there without a terminal (seen under the agent
  sandbox, not checked outside it); `set -m` gives the process group on both.
- A new `bb.host` RPC that runs in the background: it changes the host entry, which is installed on the machine
  separately, and needs the same files anyway.
- Results under `/tmp` keyed by task: they outlive the worktree and are not tied to the commit.

## Consequences

- A check is many short host calls instead of one long one (about 72 for a 6-minute run).
- A run whose result is read after a restart is not run again, also when it failed: the same commit and visit give
  the same answer; the owner's re-run is a new visit.
- `ps` may be refused (a sandbox): the run is then alive on `kill -0` alone.
- Hypothesis, not confirmed in code: the DBOS step signal is aborted on a workflow cancel (a newer call) and not on a
  plugin shutdown; if a shutdown aborted it, the check would be killed at a restart and run again from zero.
