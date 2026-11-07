# ADR 0034: Script runner in a child process

## Status

Proposed

## Context

Custom effects (ADR 0033) run project code with a timeout, cancellation and captured output. `src/git`'s `Exec` already spawns processes, but it passes the whole `process.env`, has a fixed 15-minute timeout, keeps 20 000 characters of mixed output and reports only `ok`. A custom step needs the exit code and signal apart, both streams apart, an env allowlist, a per-call timeout and output that is safe to store and show.

## Decision

New module `src/script`, behind the port `Scripts = { run(request, signal): Promise<ScriptResult>; exists(path): Promise<boolean> }`.

- `ScriptRequest = { program: { scriptPath } | { command }, cwd, env, timeoutMs, maxBytes }`; `scriptPath` is the absolute file path the custom effect builds (`<root>/.gaffer/effects/<name>.mjs`). A script maps to `[host.node, [scriptPath]]`, a command to `["bash", ["-c", command]]`.
- `ScriptResult = { started: true, code, signal, timedOut, stdout: Tail, stderr: Tail } | { started: false, error }`, `Tail = { text, truncated }`. JSON-serializable, so it is a durable step result.
- `runWith(host, request, signal)` holds the logic; `ScriptHost = { spawn, kill, env, node }` is the seam. `realScripts` uses node's `spawn`, `killGroup`, `process.env` and `node: process.execPath` (no `PATH` lookup); `exists` uses `fs.access`.
- `spawn` returns a narrow `Child`; listener arguments are narrowed at run time, without `as`.
- Spawn: `detached: true` (own process group), stdio `ignore, pipe, pipe`, env = the `AllowedEnv` enum (`PATH`, `HOME`, `LANG`, `TMPDIR`) from `host.env` plus `request.env`.
- Lifecycle: `exit` records code and signal; the result settles on `close`. A timeout sets `timedOut`, sends SIGKILL to the group and destroys both streams. An abort does the same, then rejects with `signal.reason`. A pre-aborted signal rejects before spawning. A once-guard ignores a second settle; the timer and the abort listener are always removed.
- Output: each stream keeps its last `maxBytes` bytes (8 KiB from custom effects), `truncated` when bytes were dropped. `finishTail` decodes the kept bytes (a split leading character becomes U+FFFD); `cleanText` turns CRLF and lone CR into LF, removes C0 control characters except LF and TAB (so the ESC of an ANSI sequence goes, its text stays), then replaces lone surrogates with U+FFFD (`wellFormed`).
- A start failure (sync throw or `error` event) gives `started: false`, `error: could not start <file>: <message>`, cleaned, plus ` (PATH=…)` for `bash` only.

## Alternatives

- Reusing `src/git`'s `Exec`: changing its env, timeout and result shape touches every git call and verify; a second small runner is safer.
- `execFile` with `maxBuffer`: kills on overflow instead of keeping a tail, and does not kill the process group.
- A grace period (SIGTERM, then SIGKILL): more states to test; scripts must tolerate a hard kill anyway (ADR 0035).

## Consequences

- A child that leaves a background process holding the pipes reads as a timeout: `close` comes only when the pipes close.
- The plugin host must stay plain node (`/usr/bin/node`, checked 2026-10-21); a different host binary would run scripts with it.
- `src/git/run.ts`'s comment that it is "the only place a shell is used" became stale; that one comment line now points to `src/script`, with no code change in `src/git`.
- `run.test` uses a fake child and host in `test/fakes/child.ts`, outside the build; real processes run only in integration tests.
