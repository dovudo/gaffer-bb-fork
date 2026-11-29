# ADR 0092: A task's own model; its own machine waits

## Status

Proposed. Branch `ui/newtask`.

## Context

The owner wants to choose, when creating a task, the model its agents run on and the machine it runs on. Both were
project-wide: the project's preset (ADR 0043 lets a flow's `build`/`investigate` name another one) and the project's
machine (ADR 0040), which `Ports.route(taskId)` uses for every block.

## Decision

- **Model.** A task may carry its own preset: column `tasks.preset_override` (migration 37, NULL for every existing
  task = the project's preset). The New task window has a «Model» select: «По умолчанию проекта (<preset>)» and every
  preset as `name (provider · model)` (RPC `newTaskOptions`). The choice goes with Start (kept on the interview in
  `intake_sessions.preset_override`, migration 38, and given to the task the approved brief creates), with Skip
  interview (`create` takes `preset`), and with `bb gaffer-bb create --preset <name>`. An unknown preset is refused
  before anything is created.
- **Where it applies.** `spawnAgent` (`stageChoice`, `src/effects/task-preset.ts`): the task's preset wins over the
  stage's `preset` param and over the project's preset; it also drops the stage's `model` (the investigate model
  belongs to the project's preset). So `build` and `investigate` use it, and so do `rework`, `rebuild` and `retry`,
  which route to the build stage. The planner, the interviewer, the AI review and the evaluator keep their own models;
  the AI review still skips the builder's model, read from the thread's preset. The board's steps view names it, and
  the task panel shows «Model: …» (`taskModel`).
- **A goal** created by the interview does not pass the preset to the tasks the planner makes from it.
- **Machine: offered, but not choosable yet.** «Где запускать» lists the project's machine (the default and the only
  enabled choice) and every other bb machine, disabled with a reason (`machineChoices`,
  `src/board/new-task-machines.ts`): «На этой машине нет репозитория проекта» when the linked bb project has no source
  there (ADR 0049), else that only the project's machine is supported for now. Nothing is stored for the machine.

## Why the machine is not live

Routing alone (`Ports.route` reading a task override) would move git, scripts and agents, but the project's
settings are tied to its machine, and per-task routing would break them:

- `worktreeRoot` is a path on the project's machine (TP: `/home/dov/gaffer-worktrees/tp`); there is no per-machine
  root, so a claim on another machine makes its worktree in a path that does not exist there.
- `verify` and `install` commands carry the machine's paths (TP: `PATH=/home/dov/.nvm/...`); they fail elsewhere.
- `Projects.locate` returns the bb project's *default* source path, not the source on the routed machine, so the
  claim would use the server's repository path on the Mac.
- Delivery "merge (local fast-forward)" merges into the base branch of the clone on the machine the task ran on; the
  project's other tasks, its goal branches (ADR 0075) and the PR watch read the project machine's clone, so the result
  would land in another clone and the board would not see it.
- Readers outside the effects use the project's machine directly: the board's changed-files read (`gitFor`), the
  machine-wait watcher and the outage line (ADR 0087), the heavy-step lock key (ADR 0088, `settings.machineId`) and
  the detached checks (ADR 0089).

Making it live needs, in one decision: per-machine `worktreeRoot`/`verify`/`install` (or machine-neutral commands),
`locate` choosing the source on the task's machine, a delivery that pushes the result to the project's clone (or a
PR), and the task's machine passed through `Ports.settings(taskId)` so the lock, the wait and the board readers follow.

## Consequences

- Two nullable columns; existing tasks and interviews read as the project's preset. A deleted preset makes the task's
  build fail with `preset "<name>" not found`, as a stage preset does.
- The project's preset changes no longer reach a task created with its own preset.
