# ADR 0015: Flow spec

## Status

Proposed

## Context

ADR 0007 fixes one closed flow: stages, effects, labels, tones and columns live in enums and code (`src/flow/rules.ts`, `src/flow/labels.ts`, `src/ui/columns.ts`). ADR 0014 made each effect a block reference that can be data, and left to the flow spec the checks `effectsOf` does not make: a missing or unused effect name, a missing `needs_human` stage and stage params that name no stage. A user-described flow needs one data format that holds all of it, and validation that tells a person or an agent exactly what is wrong.

## Decision

A flow is a JSON flow spec, validated by `src/spec`. This supersedes ADR 0007's closed-flow decision.

`src/spec` is server-side, imports `src/flow` and `src/blocks`, and imports neither `src/ui` nor `src/board`.

Format (zod strict objects throughout, `src/spec/schema.ts`):

```json
{
  "name": "kanban",
  "stages": { "<stage id>": { "onEnter": "<effect>", "actions": ["<effect>"] } },
  "effects": { "<effect name>": { "block": "<kind>", "params": {}, "label": "Plan", "tone": "primary" } },
  "columns": [{ "stage": "<stage id>", "title": "Backlog", "icon": "circle-dashed" }]
}
```

- A stage id matches `^[a-z][a-z0-9_]*$`, an effect name `^[a-z][A-Za-z0-9]*$`, as record keys and wherever a spec names one.
- `onEnter` is optional. `actions` are the effects a person may call.
- An effect is a block reference (ADR 0014) plus a non-empty `label` and an optional `tone` (`primary`, `secondary`, `destructive`); no tone means `secondary`.
- `columns` is the board order (it differs from stage order) and each column's non-empty `title` and `icon`. Icons are lucide names and are not checked against a list.
- `name` is the template name. The core flow keeps the name `board` (`FLOW_NAME`), because the core keeps flows by name and the projection filters on it.

Validation, `parseFlowSpec(input)` returns `{ spec }` or `{ issues }`, in two phases:

1. Shape: a `__proto__` pre-check plus the zod parse; all issues listed. zod's record skips an own `__proto__` key before running the key schema, and `JSON.parse` creates one, so the pre-check reports it in raw `stages` and `effects` (with the key rule) and in an effect's `params` (`Unrecognized key: "__proto__"`). Strict objects already reject it.
2. Cross-references, only when the shape is valid; all issues listed:
   - `onEnter` and every action name a defined effect; no action twice in one stage;
   - every effect is used by an `onEnter` or an action;
   - a `needs_human` stage exists;
   - columns list every stage exactly once and only defined stages;
   - block params pass their kind's schema (`paramsSchemaOf`), and, once they pass, every stage param (`stageKeys` in `src/blocks`) names a defined stage.

Existence is tested on own keys only (`Object.hasOwn`), since names such as `constructor` or `toString` pass the name rules.

Issue format: one line per issue, `<path>: <message>`, the path joined with `.`; an empty path reads `spec`. A bad record key reports the key's own rule at the key's path, not zod's "Invalid key in record", e.g. `stages.Building: stage id must start with a lowercase letter and use only a-z, 0-9 and _`. Block param issues read `effects.<name>.params.<path>: <message>`.

Template and registration:

- The current board is the built-in template `KANBAN_SPEC` (`src/spec`): stages in `StageName` declaration order (`stagesOf(KANBAN_SPEC)`), effects in `KANBAN`'s key order, each spreading its `KANBAN` reference. Board moves follow each task's pinned spec ([ADR 0023](0023-moves-from-the-pinned-spec.md)).
- The engine registers `stagesOf(KANBAN_SPEC)` and `effectsOf(ports, compositionOf(KANBAN_SPEC))`; `defineFlow` takes the stages as a parameter (`Flow<BoardData>["stages"]`). `test/integration/engine-plugin.integration.test.ts` and `engine-template.integration.test.ts` pin this wiring.
- The engine imports `src/spec` (engine → spec → blocks → effects → flow).

## Alternatives

- `superRefine` inside the zod schema: cross-reference issues mixed with shape issues, and checks run on partly invalid data.
- Columns as a map keyed by stage: loses the board order, which differs from stage order.
- Stage ids restricted to `StageName`: blocks the custom stages a spec adds.
- An icon whitelist: ties the spec to one icon set version.
- Tones as a plain string list: `Tone` already names them and the UI reads it.
- A `start` stage field now: creation stages stay fixed (see Consequences), so it would not be used.
- Null-prototype records instead of `Object.hasOwn` checks: zod builds plain objects, so every parse result would need a copy.
- Spec `name` as the core flow name: the core keeps the first flow by name for the process.

## Consequences

- Creation stages (`backlog`, `todo`) and the store and CLI stage enums stay fixed.
- Labels come only from specs through `labelIn` ([ADR 0024](0024-spec-actions-on-the-board.md)), and `KANBAN_SPEC`'s block params are the `KANBAN` objects from `src/blocks`. A notify body is part of a durable step name and stays replay-relevant (ADR 0014).
- `KANBAN_SPEC` writes its ids with `StageName` and `EffectName`, so `tsc` catches a renamed stage or effect; a spec from a user is plain JSON.
- The UI column id `needsHuman` differs from the stage id `needs_human`; `columnOfStageId` maps it ([ADR 0022](0022-board-layout-from-the-active-spec.md)).
- Out of scope: versions and storage (item 4, [ADR 0016](0016-flow-versions-and-task-pins.md)), the UI and drag rules ([ADR 0022](0022-board-layout-from-the-active-spec.md)), moves ([ADR 0023](0023-moves-from-the-pinned-spec.md)) and actions ([ADR 0024](0024-spec-actions-on-the-board.md)), the CLI ([ADR 0030](0030-flow-cli-commands.md)), custom code effects (item 8).
