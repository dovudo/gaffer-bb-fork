# ADR 0042: Pull request delivery and auto-approve

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md)

## Context

After an approval Gaffer merged the task's branch into the base locally (`approve` -> `merging` -> `merge`).
A user who works only through pull requests (an outside review service plus a final check on GitHub) needs a
second way to deliver, and wants tasks whose checks and AI review are clean to skip the manual approval, with
the human check moved to the pull request.

## Decision

- Settings gain `delivery` (`merge` default | `pr`), `remote` (`origin`) and `autoApprove` (`off` default |
  `when-green`). Settings are stored as overrides over the defaults (ADR 0013), so a row stored before them
  reads as the local merge with no auto-approve; no data is rewritten. CLI: `settings set --delivery`,
  `--remote`, `--auto-approve`; `settings show` rows; the Settings form.
- `autoApprove: when-green` is valid only with `delivery: pr`. The check is a refinement of the *resolved*
  settings (`checkedSettingsSchema`, used by `resolveSettings`), not of the field schema, so `.partial()` for
  patches stays. `updateSettings` resolves before it writes, so a combination that would merge locally without
  a person is refused with `--auto-approve: when-green needs delivery pr ...` and nothing is stored.
- Git port: `Git.exec(file, args, cwd, signal)` is the port's `Exec` itself (no shell). `git push` and `gh`
  go through it, so a project on another machine (ADR 0040) runs them there; the host entry already quotes
  program arguments, so a multi-line PR body survives.
- Blocks (catalogue `git` group, params in `src/effects/params.ts`):
  - `merge` gains an optional `pr` stage. With `delivery: pr` it goes there instead of merging (after the same
    settings read and "branch moved since review" check); with `delivery: pr` and no `pr` it parks the task
    instead of merging locally. With `delivery: merge` nothing changes (same steps).
  - `openPr{open, reviewAuthor}`: steps `settings`, `pr: preflight` (gh present, remote present, `gh pr view`
    answers, i.e. gh is logged in), `pr: push` (`git push -u <remote> <branch>`), `pr: open`, then a durable
    comment. `pr: open` **finds before it creates**: `gh pr view <branch>`; an OPEN PR is reused, a MERGED one
    parks the task, none or a CLOSED one gets `gh pr create --base --head --title "<KEY>: <title>" --body`. A
    refusal "already exists" re-reads and reuses. So a replay after a crash inside `pr: open`, a second approval
    after a rework, and a retry never make a second PR. Result data: `prUrl`, `prNumber`, `prState`.
  - `checkPr{done}`: `gh pr view <prUrl|branch>`. MERGED -> `done` with `mergedSha`, `mergedBranch`, the working
    copy removed; CLOSED -> `needs_human` with the reason; OPEN -> stays (data refreshed, no comment, so a double
    click changes nothing). Any gh failure -> `needs_human`.
  - `approvalGate{manual, auto}`: runs after the AI review. With `autoApprove: when-green`, `delivery: pr`, all
    checks green, and an AI verdict for the very commit that was checked (`data.aiVerdict = {sha, verdict:
    passed | skipped_docs}`, written by `aiReview`, cleared on every other outcome) and the branch still at that
    commit, it goes to `auto` with the comment "Автоодобрено: проверки зелёные, AI-ревью пройдено; финальная
    проверка — в PR" (docs-only: "AI-ревью пропущено (только документация)"). Any other case goes to `manual`
    and says why. It never reaches a local merge. A review that "did not run" (`onUnavailable: pass`) leaves no
    verdict, so it does not qualify.
- The PR body is built from the task (description), the checks (`data.review.verify`), the newest comment of the
  AI reviewer and the commit list, with the task key (`src/pr/body.ts`).
- Failures are always visible: no `gh` (spawn error or exit 127), `gh` not logged in, no remote, push rejected,
  API error, PR closed, PR already merged -> `needs_human` with a reason in words and a comment.
- Flow: `flows-proposed/claude-sol.v4.flow.json` adds stages `approval`, `pr_opening`, `pr_open` ("PR ждёт
  проверки": `checkPr`, `reworkPr`, `markMerged`, `cancel`), the needs_human action `prRetry`, routes
  `aiReview.pass -> approval`, `merge.pr -> pr_opening`. `approve` stays byte-identical to KANBAN, so its
  hard-coded button and optimistic state stay.
- UI: `pr_open` joins the "Нужно вам" lane and the needs-you count (`needsYou` judges by stage because the
  stored stage does not follow custom stages); the sidebar counts it; rows and details carry `pr {url, number,
  state}`; a card chip and a "Pull request" section link to it; the stage actions are the generic flow actions.

## Alternatives

- Route in `approve` (a `pr` param): it would make `approve` differ from KANBAN, losing the hard-coded Approve
  button. `merge` carries the route instead; the cost is a short pass through the `merging` stage.
- Poll PR status on a schedule: schedules are not allowed in this work. See the next step below.
- Store `delivery` per flow: rejected, delivery is a property of the project's repository and its remote.

## Consequences

- The `done` stage's `revert` is a local revert of `baseSha..mergedSha`; for a PR-merged task `baseSha` is null
  and the revert is not offered usefully. Revert through GitHub.
- Cancel from `pr_open` does not close the PR on GitHub (no writes beyond create).
- The transient `approval` and `pr_opening` stages show as narrow columns on a board.
- Next step (not built): a status poll of open PRs (one `gh pr view` per `pr_open` task on an interval) that
  calls `checkPr` for the user, once schedules are allowed; the action already exists and is idempotent.
