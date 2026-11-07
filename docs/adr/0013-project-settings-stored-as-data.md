# ADR 0013: Project settings stored as data

## Status

Proposed; extended by [0028](0028-settings-over-board-rpc.md)

## Context

ADR 0008 kept the pipeline settings (base branch, verify commands, install, attempts, worktree root, repository fallback, preset, investigate model) as constants in `src/settings`, with demo paths (`gaffer-demo`, `haiku-demo`, `sum.mjs`). Every project ran with the same values and nothing could change them at run time.

## Decision

Settings are per-project data in the plugin SQLite, and effects refuse to run until a project has them.

- Table `project_settings (project_id PRIMARY KEY REFERENCES projects ON DELETE CASCADE, data TEXT)`. `data` is a JSON object holding only the fields the user set; a read merges it over code defaults that hold no machine or demo values and validates the result with zod (`src/settings`), so a new field needs no SQL migration. `src/store` imports `src/settings` for this; `src/settings` stays a leaf.
- No row means *not configured*: `settings show` and the board display the defaults, but claim, build, verify and merge park the task in `needs_human` with the `settings set` command to run. Once a row exists (`--reset` alone writes `{}`), an empty verify list is the user's choice. An invalid row blocks the project's effects the same way, with an error that names the `settings set` flag that fixes it, or `--reset`.
- Effects get settings through `Ports.settings(taskId)` and read them once per launch, in a durable step named `settings`, before any git, check or agent call. A change applies from the next launch. Retry and revert read no settings.
- Merge records the branch it merged into (`mergedBranch`); revert targets it, or `main` for merges recorded before this ADR, the only base those could have had.
- `bb gaffer-bb settings show|set` reads and changes them (README, section Settings). `repoPath` stays only the fallback repository when the linked bb project has no source path (ADR 0008).

## Alternatives

- One column per field: every new field needs a migration.
- Seeding the demo values: hides machine paths in every new project.
- Absent row means defaults: after an upgrade, merges would silently run with no checks.
- Reading settings outside a durable step: a replay could see different values than the first run.
- Revert using the current `base`, or refusing legacy reverts: the first reverts the wrong branch after a base change, the second strands old merges.
- Versioning effect workflows now: belongs to the flow versions item (applicationVersion).

## Consequences

- Upgrade: quiesce first (stop building tasks or let them settle in review, since an idle agent thread starts verify on its own; then wait until every task's `engine.effectState` is null in `bb gaffer-bb show <KEY> --json`), install, restart bb, and run `settings set` for every project.
- A launch caught mid-effect replays with a new step order. It may park in `needs_human` or fail with `lastError` set; nothing retries it. It is recovered with its stage's actions; `merging` has none yet.
- A `base` change applies to tasks in progress at their next verify or merge launch, although claim cut their branch from the old base. Change `base` only when no task is past claiming, or retry the affected tasks.
