# ADR 0075: A branch and a pull request per goal

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, branch `feat/goal-pr`). Builds on ADR 0042 (PR delivery), 0046 (goals),
0048 (PR self-check), 0060 (lanes), 0069 (decision card).

## Context

The owner works one branch per ticket: a project's base is set by hand to the ticket's branch, the tasks of the
goal merge into it locally, and an agent pushes it and opens a draft pull request to `main` by hand. Changing the
project's base allows one goal at a time, tasks of two goals running together conflicted at merge, and the
"PR / merge" lane stayed empty. Per-task PR delivery (ADR 0042) makes a PR per small task, which is not wanted.

## Decision

- **A goal has its own branch**, stored on the goal (table `goal_branches`, migration id 32; the state is JSON owned
  by `src/goals/`). At plan approval (`approvePlan`, step `plan: goal branch`) a goal of a project with
  `goalDelivery: pr` is named `gaffer/<ticket>-<slug>` from a ticket id at the start of its title
  (`TRA-641: Mail context` → `gaffer/tra-641-mail-context`), else `gaffer/goal-<key>`. The owner can name a branch
  instead (`bb gaffer-bb goal-branch <goal> --branch <name>`, the field in the goal's panel, RPC `goalBranchSet`), in
  any project and before or after the approval; this is how a goal adopts `claude/tra-641-mail-context`. A rename is
  refused while the goal has an open pull request from its old branch. The branch is made in git by the first task
  that starts (claim step `goal branch`): found locally; an owner's branch only the remote has is fetched; else made
  from the project's base (the fetched remote base with `delivery: pr`). The goal records the repository then.
- **The base of a task** is one function: `taskSettings` (`Ports.settings`) gives a task whose parent goal has a
  branch `base = <goal branch>`, `delivery = merge` and `goal {…, project {base, delivery, remote}}`. Every effect
  reads its base through it (claim's worktree, verify's "commits ahead" and "already merged", rebase, the merge,
  the AI reviewer's and evaluator's diff base); `taskBaseOf` serves the board's changed files and steps. A task
  without a goal, or of a goal without a branch (every existing goal, every `local` project unless the owner names a
  branch), sees the project's settings unchanged. A goal task never opens its own PR.
- **Merging into a goal's branch.** When the main checkout holds the goal's branch it is merged there as before
  (clean checkout required). Otherwise the branch is moved without a checkout: `git update-ref refs/heads/<goal>
  <task head> <old head>` after an ancestry check, so a concurrent move fails and is retried like "main moved"; a goal's
  branch checked out in another worktree is refused. The project's base is untouched.
- **Setting `goalDelivery`** (`local` default | `pr`) and **`prMergeMethod`** (`merge` default | `squash` |
  `rebase`); stored as overrides, old rows read as `local`/`merge`. Nothing is pushed and `gh` is not called unless a
  project has `goalDelivery: pr`.
- **Publishing (only `pr`).** On the projection pass (`watchGoals`, after `watchPrs`), a goal whose set of finished
  tasks (`KEY:done|canceled`, its *print*) differs from the last published one runs `publishGoal`: `gh` preflight,
  `git push -u <remote> <branch>`, then one draft PR: the known PR (`gh pr view <n>`), else an open PR of the branch,
  else `gh pr create --draft --base <project base>`; an "already exists" refusal re-reads. An open PR's body is
  rewritten (`gh pr edit --body`): the goal's text and a checklist of its tasks. A known PR that is closed or merged
  is never replaced. A failure is kept as the goal's note (said once in its comments) with the print it failed on,
  so it is not retried on every pass; the next finished task or «Повторить» (RPC `goalPrAct retry`) tries again. A
  failure never touches a task: the task is already merged into the goal's branch. All `git`/`gh` calls go through
  the routed Git port of the goal's project.
- **Closing.** `finishEpics` does not close a published goal when its tasks are done. The watch asks
  `gh pr view <n> --json number,url,state,isDraft,mergeable,statusCheckRollup,mergeCommit` at most every
  `prPollSeconds` per goal and keeps the status (table `pr_statuses`). MERGED (by Gaffer or by hand) → the goal's own
  `epicDone`, the plan finished, a system comment, and the project's base in the server's repository fast-forwarded
  (`git fetch <remote> <base>:<base>` when another branch is checked out, else fetch + `merge --ff-only` on a clean
  checkout; never a force). CLOSED → said once; the goal waits for the owner.
- **The lane is decided by the goal's data, not a stage** (the frozen kanban rules and the flows are unchanged; no
  new flow version). The row carries `goalBranch {branch, ownerSet, phase, note, publishes, base, mergeMethod}`;
  `phase` (`goalPhaseOf`) is `building` (Goals lane), `review` (every task done or canceled, at least one done, PR
  open → PR / merge), `closed` (PR closed unmerged) or `blocked` (publishing failed with all tasks done) → Needs you
  (and `attention`), `merged`. `goalLaneOf` moves the card when the layout has that lane. The lane order is
  unchanged.
- **Cards and panel.** `prView` gains `checks` (none | pending | passing | failing), `failing`, `draft`, `mergeable`
  from the kept status of an open PR; the chip reads `PR #644 · draft · checks running ↗`, `… conflicts with base`.
  A goal row gets its own `pr`. Single tasks with `delivery: pr` get the same fields: the PR self-check keeps the
  status of an open PR it reads (`viewStatus`), still changing nothing in the task. The goal's panel has a "Goal
  branch" section (field, «Повторить», a closed PR) and, in phase `review`, a decision card drawn with the briefer's
  parts: «Слить PR #N в <base>?» — «Слить сейчас» (confirm; `gh pr ready` when draft, `gh pr merge --<method>`, then
  the goal closes at once if GitHub reports it merged), «Перевести в ready, солью сам на GitHub», «Открыть на GitHub»,
  and with failed checks or a conflict «Создать задачу-починку» recommended (a task in the goal with the failed check
  names or the conflict, autostarted; the goal goes back to Goals until it merges).

## Alternatives

- A goal stage `goal_pr` in new flow versions: the owner's flows would have to change, and the PR state is not a
  stage the core moves; the lane rule over the goal's data needs no flow change.
- Stacked per-task PRs into the goal's branch (`delivery: pr` with the goal's branch as base): many small PRs again.
- Publishing inside the merge effect: a `gh` failure would sit inside the task's delivery; the pass keeps it apart.

## Consequences

- `revert` of a task merged into a goal's branch works only when the main checkout holds that branch.
- Changing a goal's branch does not move tasks already claimed; they rebase onto the new branch at merge.
- The draft PR's title is the goal's title; Linear links it by the ticket id in it or in the branch name.
- Not verified without a live engine and GitHub: real `gh pr create --draft`/`edit`/`ready`/`merge` output, branch
  protection refusals, and `mergeable: UNKNOWN` right after a push (shown as no conflict).
