# ADR 0008: Git pipeline

## Status

Accepted; the settings decision is superseded by [ADR 0013](0013-project-settings-stored-as-data.md).

## Context

Tasks end as commits on the base branch of a git repository. The agent builds, Gaffer verifies and merges, a person reviews. The core runs one effect per task and can serialize effects of a `group`.

## Decision

- One git worktree per task at `<worktreeRoot>/<KEY>` on branch `gaffer/<key lowercased>`, created by `git worktree add -B` from the base branch. The repository is the default source path of the task project's linked bb project, else `settings.repoPath`.
- Every git and shell call goes through one `Exec` function (`src/git`), bound into a `Git` value that effects receive through `Ports`. Tests use a fake `Exec`, a fake `Git`, or temporary repositories.
- `verify` runs outside the agent: it commits leftovers (`git add -A`, no hooks), requires commits ahead of base, runs the configured verify commands as durable steps and stores a `Review` (reviewed sha, commits, diff stat, results). A failure returns the task to `building` until `maxAttempts`, then to `needs_human`.
- `approve` merges only when the branch head is still the reviewed sha; otherwise the task is verified again.
- `merge` and `revert` use `limit: 1` and `group: "main"`, so the core queues them: rebase onto base, verify again, require the main checkout to be clean and on base, then `git merge --ff-only`. If main moved, the loop repeats up to `pushAttempts`. Conflicts, a failing check or a blocked main checkout park the task in `needs_human` with the reason.
- `merge` records `baseSha` and `mergedSha` and removes the worktree. `revert` runs `git revert --no-edit baseSha..mergedSha` on the main checkout; on success the task goes to `todo`, on a conflict (aborted) or a blocked main checkout it stays in `done` with a comment.
- `adopt` sends a task to `merging`, `markMerged` to `done`, both without git.
- Settings are constants in `src/settings` and are passed to effects through `Ports`.

## Consequences

- One host, no remote: nothing is pushed or fetched.
- The main checkout must be clean (tracked files) and on the base branch while a task merges or reverts; otherwise the task waits for a person.
- A revert undoes commits made by the merge only; later commits that touch the same lines make it conflict.
- Settings are not editable at run time yet.
