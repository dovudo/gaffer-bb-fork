# ADR 0042: Fallback reviewer and stage presets

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/review`)

## Context

The `aiReview` block (ADR 0039) judged a task with one fixed model, Codex. A corporate account with only
Claude had no reviewer at all: every task went to `needs_human`. Separately, one preset per project made
the builder and the investigate thread use the same models, though a project wants Sonnet to build and
Opus to investigate.

## Decision

- `aiReview` takes an ordered list `reviewers` (`provider`, `model`, optional `reasoning`/`permission`).
  The default is `codex/gpt-6.1-sol`, then `claude-code/claude-opus-5-5`. The old `provider`/`model` params
  still name the primary; the default fallback follows. `fallback: false` keeps only the first.
- The first usable reviewer reviews. One is passed over when: it is the builder's own model (the builder is
  the preset of the task's build thread; independence is the point), its provider is off or its model is not
  in bb's catalog (`pickModel`, the import's check), the thread cannot start (no host, no authorisation), or the
  thread ends as `error`/`gone`. A reviewer that ran but did not answer (timeout, blocked approval) is not
  replaced: the review ran.
- Each candidate is a fresh thread in the reviewer's checkout, with the reviewer prompt only: no context of
  the builder. Durable step names of the first candidate are unchanged; later ones get ` #n`.
- A review by a fallback says so in its comment: `Ревью выполнил запасной ревьюер <model>: основной
  недоступен — <reasons>`. If none is usable the task goes to `needs_human` (or passes, with
  `onUnavailable: "pass"`) with every reason, as before.
- `build` and `investigate` take an optional `preset`. Without it the project's preset is used, as before.
  `applyChecks` (flow validate, apply, preview) refuses a name that is not a preset. `rework`, `rebuild`,
  `retry` and `workdir` start no agent (they route to the build stage), so they take none.
- `Threads` gained `catalog(provider)` (shared with the import) and `tokens(threadId)` (ADR 0043).

## Consequences

- The primary reviewer is now also checked against the builder's model and the catalog, so a flow that
  names a model bb does not offer fails with a reason before a thread is started.
- A fallback review costs one more catalog read, and a failed primary start costs one failed spawn.
- The choice of `claude-code/claude-opus-5-5` assumes those ids in bb's catalog; the list is a param.
