# ADR 0039: Built-in AI review block

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md)

## Context

The Sol cross-model review ran as a `custom` effect: `review/ai-review.mjs` copied into each project's
`.gaffer/effects/`, calling `bb` and local `git` in a child process, with its config in a file next to it.
It could not follow a project to another machine, and when the reviewer could not run it passed the task on
to the human review with only a comment, so an unchecked task looked like a checked one on the board.

## Decision

- A block `aiReview` (`src/effects/ai-review*.ts`, text logic in `src/review/`) with params `pass`, `fail`,
  `provider`, `model`, `reasoning`, `permission`, `maxRounds` (2), `waitSeconds` (1500),
  `approvalGraceSeconds` (180), `skipDocsOnly`, `docsOnlyPatterns`, `onUnavailable` (`human`), `author`.
  Prompt, `SUMMARY:`/`VERDICT:` parsing, docs-only skip and comment wording are ported from the script
  with its tests.
- The diff is read only through the git port (`revParse`, `numstat`, `diffStat`); the reviewer works in a
  detached checkout `<worktree>.ai-review` made with the git port (`addDetachedWorktree`), so the step needs
  nothing local beyond the ports and runs where the project's git runs.
- The reviewer is spawned with the `Threads` port as a synthetic preset on the machine of the project's
  agent, attached to the task (visible, stopped by stop/cancel). Its idle event does not complete the build
  stage: `submitOnIdle` only reacts to `data.threadId`.
- Steps: `settings`, `ai review: diff`, `workspace`, `spawn`, `attach`, `wait` (polls status and pending
  interactions), `stop` (only when not idle), `verdict`, `cleanup`, `comment`. A replay reuses them.
- The round lives in `data.aiReviewRound`; it is cleared on a pass and on every hand-off to a person, so a
  "request changes" after the human review starts a fresh cycle at round 1.
- Outcomes: PASS → `pass`. FAIL before the last round → `fail` with compact findings as `data.reason` (the
  builder's steer text). FAIL in the last round → `needs_human` with the findings. **Review not run**
  (settings, diff, checkout, spawn, thread error/timeout/blocked/deleted, no answer, no VERDICT) →
  `needs_human` with `AI-ревью не выполнено: <reason>` and a comment signed by the reviewer.
  `onUnavailable: "pass"` keeps the script's old behaviour (go on, say it was unchecked).

## Consequences

- A broken reviewer stops the line instead of letting unchecked work through; the flow gives needs_human
  two actions for that case: `aiRetry` (back to `ai_review`) and `toReview` (to the human review as is).
- `Threads` gained `pending(threadId)` (bb interactions), `Ports.comment` an optional author.
- The script in `gaffer-stack/review/` stays for flows that still use it (`claude-sol.v2.flow.json`).
