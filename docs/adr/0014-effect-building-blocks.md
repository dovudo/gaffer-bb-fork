# ADR 0014: Effect building blocks

## Status

Proposed

## Context

ADR 0007 fixes the effect set. In code each effect factory hard-codes its target stages, and `allEffects` merges them into one map keyed by `EffectName`. A planned flow spec needs to name an effect as data and choose where it routes. Today's board must keep the exact same behaviour, durable step names and step order, so tasks in flight replay unchanged.

## Decision

Parameterised factories:

- Blocks and their params (every key at least 3 characters): `goto{stage}`, `stopThen{stage}`, `notify{body, stage?}`, `escalate{reason}`, `claim{next}`, `build{finished}`, `verify{pass, retry}`, `approve{merge, reverify}`, `merge{done, reverify}`, `rework{stage}`, `rebuild{stage}`, `retry{stage}`, `investigate{}`, `revert{stage}`.
- Params hold only routing stages, `notify`'s body and `escalate`'s reason. Per-project data stays in settings (ADR 0013); other texts stay in code.
- Escalation on failure is always `needs_human`, never a param.
- `checks` stays inside `verify`, and the internal `settings` step stays first in claim, build, verify, merge and investigate; neither is a block.
- Stage params are `z.string().min(1)`, not `StageName`, because the core's `goto` is a string. The flow spec checks that a stage exists.
- Params schemas are zod strict objects in `src/effects/params.ts`. Factories take `(ports, params)`; `investigateEffect` keeps `(ports)`.
- `adopt` is `goto{merging}` and `markMerged` is `notify{"marked merged by hand", done}`.
- Replay guard: characterization suites record `{goto, steps, data, limit, group}` per effect against the pre-refactor `allEffects`. Their expectations stay byte-identical through the refactor.

Blocks module:

- An effect is built from a block: a `BlockKind` plus params. A reference is JSON: `{ "block": "<kind>", "params": { ... } }`.
- `escalate{reason}` moves a task to `needs_human` with the reason and writes no step. "Wait for a human" is not a block: it is a stage with no entry effect.
- `src/blocks` maps each `BlockKind` to a `Block`: a params `schema` and a `create` that validates, then builds. `block(schema, factory)` ties them with one params type, so a mismatched factory fails `tsc`.
- `BlockParams` and `TypedRef` are derived from the catalogue's schemas, so a reference written in code cannot pair a kind with another kind's params.
- `effectsOf(ports, input)` validates entry by entry and throws the first problem as `composition: <issue>`, `effect <name>: <issue>` or `effect <name>: block <kind>: <issue>`. `<issue>` is `issueText` (settings): `<path> <message>` of the first zod issue. It accepts any effect name and does not check that every effect is present.
- `KANBAN` composes today's flow with `satisfies Record<EffectName, TypedRef>`. The engine registers `effectsOf(ports, compositionOf(KANBAN_SPEC))`, whose composition equals `KANBAN` ([ADR 0015](0015-flow-spec.md)).
- Dependencies run one way: `src/blocks` imports `src/effects`, never the reverse.

## Alternatives

- Free-form params (any text, settings fields): mixes per-project data into the flow and makes every text replay-relevant.
- Escalation stage as a param: a spec could route failures to a stage nobody watches.
- A `waitForHuman` block: waiting is a stage without an entry effect; a block would only move the task.
- `StageName` in params: blocks the custom stages a spec adds.
- Blocks importing nothing from effects, with effects owning the registry: a two-way module dependency.

## Consequences

Parameterised factories:

- Today's board behaves byte-identically. ADR 0007's closed flow is superseded by [ADR 0015](0015-flow-spec.md), not here.
- `notify`'s body is part of a durable step name (`note: <body>`): changing it is replay-relevant and falls under the planned flow versions.
- Every flow spec must contain `needs_human`; the flow spec rejects a spec without it.
- `adopt.ts` and `mark-merged.ts` go away.

Blocks module:

- The flow spec must reject a missing effect and an effect name no stage uses, since `effectsOf` does neither.
- The runtime completeness check of `allEffects` is replaced by the compile-time `satisfies` on `KANBAN`.
- `allEffects` and the per-area effect maps go away; the characterization suites run against `effectsOf(ports, KANBAN)`.
