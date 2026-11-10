# ADR 0058: Project management: health, archive, rename, delete, create

## Status

Proposed. Branch `feat/pm`.

## Context

A project could be linked to a bb project that was later deleted in bb: the interview failed with `HTTP 404: Project not found` and the project could neither be repaired from the screen nor removed from the board. There was no way to archive, rename, delete or create a project from the UI. The board's project chips (one per project in a wrapping row) do not scale to 10 to 30 projects, and dead or temporary projects clutter every picker (New task defaulted to the first project, a dead one).

## Decision

- **Health** (`src/project-health/`). Per project `health: {state, detail}`: `ok`, `bb_missing` (the linked bb project answers a clear 404, or the project is not linked), `no_source_on_machine` (the project's machine has no source in the bb project), `unknown` (bb could not be asked). The lookup is the existing `sourceHosts` port (`bb.sdk.projects.get`), 3 s timeout, cached 60 s per bb project id (an outage too, so a down bb is not asked on every reload). Only a 404 (`isGone`) means missing; a timeout or a 5xx is `unknown`. The machine is read fresh, so a settings change shows at once. The `projects` RPC reports it as an optional `health`; it is absent while the lookup is not wired and for archived projects.
- **Archive.** Column `projects.archived_at` (migration id 22, appended last). `listProjects` stays complete; `listActiveProjects` and the task filter `activeProjects` serve the views. An archived project is hidden from the `projects` RPC (input `includeArchived`), the all-projects board, layout and activity, the pickers and the chips; its tasks are kept. `store.assertNotArchived` makes `create`, `planCreate` (`createGoal`), `intakeStart` and the CLI `create` refuse it with the way back (`project unarchive`). The engine keeps running tasks already at work; the dependency scheduler does not start dependents of an archived project and keeps their autostart mark, so unarchive resumes the chain. Archiving is refused while a task is at work (`busyKeys` of ADR 0049) unless forced. Unarchive restores everything.
- **Manage** (`src/project-manage/`). `archiveProject`, `unarchiveProject`, `renameProject`, `deleteProject`, `createProject` return `{ok}` or a refusal `{code, message}`; the CLI (`project archive|unarchive|rename|delete`, `project list [--all]` with state, health and open tasks) and the RPCs (`projectArchive`, `projectRename`, `projectDelete`, `projectCreate`, `bbProjects`) are thin shells over them. Delete works only for an archived project with no task at all, names the count otherwise, and never touches bb. Create validates the prefix as `project create` does (`prefixFor`), derives it when omitted, and the RPC also checks the bb project id and that bb can read it.
- **`bbProjects`.** The user's bb projects (id, name, default source path, host id and name), cached 30 s, a failure is not cached.
- **Colours.** A project's colour index is its place among all projects (archived too), sent as `colorIndex`; the UI uses it, so archiving another project never recolours it. The index is the position in the prefix-ordered full list, which is what the colour was before, so no existing project changes colour.
- **UI.** A Projects button next to the chips opens a panel (rows with health, counts, Rename, Relink, Settings, Archive; an Archived disclosure with Restore and Delete; a New project form). Up to six projects keep the chip row; with more, the five busiest (the selected always) and a searchable "+N" multi-select menu. Pickers exclude archived projects, mark and disable `bb_missing` ones and default to the last used healthy one. The settings header shows the health badge and Relink. Pure logic lives in `src/ui/project-*.ts`.

## Alternatives

- Archive by deleting the row: loses tasks and history; the owner asked to keep tasks.
- Refuse new work through the store's `createTask`: also refuses plan approval of a plan made before the archive; entry-point guards leave in-flight work to finish.
- Colours by creation order: would recolour projects today.
- Cache health for the whole `projects` result: a settings change would show a minute late.

## Consequences

- One new migration; migration ids stay positional, so a branch that adds another migration must renumber.
- `health` costs at most one bb call per bb project per minute, in parallel, 3 s at worst per `projects` call.
- `attention` (the sidebar counters) still counts tasks of archived projects that wait on a person: they are not hidden from the owner's "needs you" total.
- The Relink on the settings screen updates the health badge; the read-only linked bb project line there refreshes on the next load.
- `project delete` removes the project's settings, flow versions and labels with it (cascade); there is no undo.
