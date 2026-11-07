# ADR 0024: Spec actions on the board

## Status

Proposed

## Context

The board's buttons are hard-coded RPCs (ADR 0010), and their labels and allowed effects come from `src/flow/labels.ts` and `actionsOf`. A pinned spec may remove a kanban effect, change its params, label or tone, add actions of its own, or add stages kanban lacks. The buttons must follow each task's pin.

## Decision

- An action is `builtIn` when the `KANBAN_SPEC` stage and the pinned stage both list the effect with the same `{ block, params }` (`builtIn`, `src/engine/move-guard.ts`). `actionKind` classifies a stage's effect as `missing`, `builtIn`, `needsComment` (a `rework` block) or `plain`.
- Labels come only from specs: `labelIn(spec, effect)` reads own keys of `spec.effects`, then `KANBAN_SPEC.effects`, else the effect name. `LABELS`, `labelOf`, `actionsOf`, `TONES` and the `src/flow` `STAGES` export are removed. Engine state, CLI `show` and the board guard's refusals use the pinned spec's labels.
- Each row and detail lists the pinned stage's actions in spec order as `{ effect, label, tone, builtIn, needsComment, relabeled, retoned, target? }`. `relabeled`/`retoned`: `KANBAN_SPEC` has the effect and its label/tone differs. `target` is set for `builtIn = false` actions only ([ADR 0023](0023-moves-from-the-pinned-spec.md)).
- `hiddenEffects` lists the effects whose hard-coded controls must not show: for a `KANBAN_SPEC` stage, the effects its `KANBAN_SPEC` stage or its pinned stage lists that are not `builtIn` under the pin, so a removed, changed or newly listed effect (say a `rework` block added to `needs_human`) hides the control that would run it (all kanban effects of the stage when the pin is unreadable); for a stage `KANBAN_SPEC` lacks, every effect a control runs, so a custom stage shows no legacy control and its actions run only through Flow actions ([ADR 0025](0025-checked-spec-action-calls.md)).
- The browser-safe table `BUTTON_EFFECTS` maps each `ButtonId` to the effects its control runs (Release → `stop`, `backlog`; Resolve conflicts → `rebuild`; Request changes → `rework`). A control shows only when none of its effects is hidden; each stop choice through its `STOP_EFFECTS` effect, and the stop menu shows only when a choice is left. Set status and Delete are not effect-backed and stay.
- The server applies the same gate to the hard-coded RPCs (`allowedButton`): a call is refused when any effect its control runs is in `hiddenEffects` (the server form of `shows`), and a stop choice (`stop` with `to` todo, backlog or canceled) when its `STOP_EFFECTS` effect is (the server form of `showsStop`). The first hidden effect, in the control's order, names the refusal: `<label> is a flow action here; use Flow actions` when the pinned stage lists it, else `<label> is not allowed in <stage>`.
- A single-effect control shows the pinned label when relabeled and the pinned tone (mapped to a button tone) when retoned, else its literal label and tone. Release and Resolve conflicts keep their literals.
- Gating and faces are pure functions in `src/ui` over `hiddenEffects` and `actions`; the server computes both, so the app never needs a spec. An open confirmation or change form (Release, Request changes, Revert, a stop choice) closes once its control is hidden by a refresh.

## Alternatives

- Gating in the app from the spec: the app would need the pinned spec and `KANBAN_SPEC`, which are server-side.
- Showing legacy controls on custom stages: Release and the banner buttons would run kanban effects the custom stage may not list.

## Consequences

- Under kanban `hiddenEffects` is `[]`, nothing is relabeled, retoned or targeted, and every button reads as today.
- Release is refused under a pin whose stage drops `stop` even though `backlog` is builtIn there, as the UI hides it.
- The gate runs outside the project key (ADR 0019), before `callEffect` reconciles migrations, and `gateOf` checks only that the effect is listed: as with the label (`runFirstAllowed`), a migration landing between the gate and the submit can still run an effect it newly hides.
- Deletion's paths are unchanged: its engine cancel (`cancelUnlocked`) keeps `allowedEffect`; its no-engine `runEffect(cancel)` now passes `allowedButton`, whose `requireEngine` throws first, so it fails as before.
- Release and Resolve conflicts keep their literal text.
- Deletion still refuses tasks whose pinned stage changes `cancel` or `onEnter` (`deletionRefusal`).
