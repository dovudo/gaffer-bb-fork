# ADR 0049: Project link and the machine guard

## Status

Proposed. Phase 0 of `docs/plans/autonomy-loop.md`.

## Context

A Gaffer project points at a bb project (`projects.bb_project_id`), and the agents of its tasks run in that bb project. Nothing could change the link after the project was created. Project TPOPS was bound to the bb project `proj_personal`; its settings put it on a server machine; spawning an agent there failed with `HTTP 400: Personal project threads must use a personal workspace`, and the link had to be repaired by editing the database.

The project's machine (`settings.machineId`) is a bb host id. A bb project lists its sources, each with a `hostId`. An agent can only start on a machine where the bb project has a source, but nothing in Gaffer compared the two, so the failure surfaced as an exception from bb in the middle of a launch.

## Decision

- **`bb gaffer-bb project link --project <prefix> --bb-project <proj_id>`** and the RPC `projectLink {tracker, bbProjectId}` call one function, `linkProject` (`src/project-link/`). It refuses:
  - an id that is not `proj_...` (`invalid_bb_project`);
  - a bb project that bb cannot read, when the host lookup is wired (`bb_project_unreadable`);
  - a project with a task at work (`project_busy`, naming the keys): an effect is running, or the stage is in the running list of `src/lifecycle/budget.ts`, or the stage holds a builder under the task's own pin (`rolesUnder`). A task parked with a person is not at work. Thread rows are not read: a finished helper thread can stay `starting`;
  - a project with tasks while the engine starts (`engine_starting`); a project without tasks links either way.

  The check and the write run under `engine.versions.serialize(project.id)`. Linking to the bb project the project already has succeeds and changes nothing.
- **The machine guard.** `Projects` gets an optional `sourceHosts(taskId, signal)` (the host ids of the sources of the task's linked bb project; wired in the plugin from `bb.sdk.projects.get`). Before an effect spawns anything, `linkProblem` (`src/effects/link-guard.ts`) checks: if the project has a machine and the linked bb project has no source on it, the task goes to `needs_human` with a reason that names the machine, the bb project and `bb gaffer-bb project link --project <prefix> --bb-project <proj_id>`. A lookup that fails is a reason too, never an exception. The guard sits in `claim`, `workdir`, `spawnAgent` (build and investigate) and the planner. A project without a machine, or a world without the lookup, is not checked.
- **`settings set --machine`** and **`project link`** warn (output and JSON `warning`) when the machine would have no source in the linked bb project. They do not refuse: the machine may be set before the link, and bb may be unreachable.
- **The project settings screen** shows the linked bb project and the machine read-only, with the link command. `projectSettings` returns the project's `prefix` and `bbProjectId` for it.

## Alternatives

- Refuse `settings set --machine` without a source: blocks setting the machine before the link and when bb is down.
- Check only in `claim`: a rework or an investigation after the link changed would still reach bb.
- Count live thread rows as "at work": a stale `starting` row would block the link for good.

## Consequences

- A bad machine and link pair now ends in `needs_human` with a repair command, not in an HTTP 400.
- The check costs one bb call per launch of an effect on a project with a machine (a durable step, replayed from the log).
- `locate` still takes the default source path of the bb project whatever its host. With the guard the bb project has a source on the machine, but the path used may be another host's source; choosing the source of the project's host is left for a later change.
- No new table and no migration.
