# ADR 0038: Virtual "all projects" tracker

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md)

## Context

The board shows one tracker at a time. A person running several projects wants one board with every
project's tasks, each marked with its project, and wants to act on them from there.

## Decision

- `projects` lists a virtual tracker `{ id: "all", prefix: "ALL", projectId: "all", projectName: "Все
  проекты" }` first (`src/board/all-tracker.ts`). Real ids are UUIDs, so `"all"` never collides.
- `board`, `layout` and `activity` accept `trackerId: "all"`: rows of every project in project order (each
  row keeps its own `tracker`), `mergeLayouts` over every readable layout (richest flow's order, other
  stages after their nearest earlier stage), activity of every project newest first.
- Every other RPC naming a project (`trackerId`, `tracker`, `projectId`) refuses `"all"` with
  `Gaffer: Выберите конкретный проект` (`realProject` in `handlers.ts`); a test lists every input schema
  with a project field so a new one cannot slip past.
- Task writes stay keyed by task key, so they work unchanged from the "all" board; `create` takes the
  project picked in the New task form.
- Real trackers gain an optional `configured` flag (settings saved), used to pick the form's default.

## Consequences

- The merged layout's drag and drop rules come from the first flow that has the stage; the server still
  checks each move against the task's own pin, so a refused drop rolls back with its reason.
- Setup and Settings have no meaning on "all" and are disabled there.
