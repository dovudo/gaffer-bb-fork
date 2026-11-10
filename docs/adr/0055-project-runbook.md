# ADR 0055: Project runbook

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/p7`, phase 7 of `docs/plans/autonomy-loop.md`)

## Context

How to run and verify a project (commands, where the logs are, what must not be touched) lived only in the head of
the owner. The interviewer, the builders and the evaluator each had to guess it or find it in the repository. The
contract already has a per-task `runbook` field, but it is written once per task and never reaches the next one.

## Decision

- **A project setting `runbook`**: text, 1 to 8000 characters, `null` when absent (default). Stored settings without
  it read as `null`, so no migration. Set with `settings set --runbook <text>`, `--runbook-file <path>` (read on the
  invoking machine, like `--description-file`) or `--clear-runbook` (any two of them are refused together); `settings
  show` prints the size and first line, `--json` prints all of it. The RPC `projectSettings`/`saveSettings` carry it
  through the shared settings schema; the settings form has a multi-line field with a helper text. An emptied field
  saves `null`.
- **Builders** (`build` effect only, not investigate): the seed prompt gets a `## Project runbook` section after
  `Project context`, with or without a contract, cut at 8000. A project without a runbook gets a byte-identical prompt.
- **Evaluator**: the line `Project runbook:` shows the contract's own runbook; when the contract has none, the
  project's (cut at 8000); else `none` as before. The contract's wins because it is the narrower statement, so an
  interview that added its runbook to both the contract and the project shows the evaluator only the contract's text.
- **Interviewer**: the first message gets a `## Project runbook` section and the order to put in `contract.runbook`
  only what the project runbook does not already say. The skill `gaffer-intake` says the same.
- **Accepting an addition.** `intakeApprove` takes `acceptRunbook: boolean` (optional, default false). With it, when
  the approved brief's `contract.runbook` is non-blank and the project runbook does not already contain that text,
  the text is appended as `## Added by interview <KEY> <YYYY-MM-DD>` followed by the text (the first runbook of a
  project is just that block). `<KEY>` is the task key, or the goal key for `size: "goal"`. The brief card shows an
  editable "How to run and verify" field and a checkbox "Add this to the project runbook", unchecked by default and
  shown only while the field is not empty.
- **Safe to repeat.** "Already contains" makes the append idempotent: an approval repeated after a crash between the
  runbook write and the status change does not duplicate it. A second approve of an approved session is refused as
  before. An addition that would push the runbook over 8000 characters refuses the approval before anything is
  created (shorten the runbook or untick the box); a write that still fails afterwards is a warning, the task stands.

## Consequences

- One text serves three roles; a long runbook costs tokens in every builder round (up to 8000 characters).
- The evaluator sees the project runbook only for tasks whose contract has no runbook of its own.
- The date in the heading is the server's UTC date.
