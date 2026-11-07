# ADR 0037: CLI operates custom flows

## Status

Proposed

## Context

ADR 0030 left CLI `move` and `action` on built-in names: `parseTarget` and `parseEffect` reject a custom stage or a spec-only action, so a task in a custom flow moves only from the board. ADR 0011 and ADR 0030 tell agents never to run move or action. An agent asked to operate a custom flow cannot. This ADR supersedes ADR 0030's open question for move and action and narrows ADR 0011's and ADR 0030's skill rule. It also replaces ADR 0011's `callEffect` with `checkedCall` for `action`, and narrows ADR 0011's comment-kind rule: an `action --comment` is kind `user` even from a thread.

## Decision

- Name check: `knownName(kind, builtIns, defined)` (`src/cli/known-name.ts`) accepts a built-in name or a name the task's stored pin defines. `pinnedNames(deps, task)` (`src/cli/pinned-names.ts`) reads that pin once (`taskPinned` over `pinResolver(store, engine())`) for both commands: stage ids for `move`; for `action`, `Object.keys(spec.effects)` without the `InternalEffect` values (`enter`, `displace`, `repin`), which never reach the engine from the CLI (a module-level `const INTERNAL: string[] = Object.values(InternalEffect)` there, as in `src/versions/checks.ts`; `pinnedNames` reads only the stored pin, and stored versions already reject these names, so the filter only guards a version stored before that check). An unreadable pin gives `undefined` and `knownName` skips its check, so the engine refuses with the pin's reason (`Gaffer: <reason>`) through `refused()`. An unknown name fails with `invalid_value`, `unknown <stage|effect>: <input>` and the hint `one of: <built-ins>, <defined names not built in>`. Under a readable pin the check runs before the engine is needed, so a kanban typo gives today's output (a kanban pin is always readable).
- `move <key> <stage>` calls `requestStage` with any known stage id; its refusals come from the engine (ADR 0023) through `refused()`. Description: `Between two built-in stages a move runs the kanban effect for that pair when the current stage lists it unchanged from kanban. Otherwise it runs the current stage's first own action that goes to the target directly (goto, stopThen or notify). If neither exists, run the named action with \`action\`; an impossible move is refused. See \`flow show\` for the stages.`
- `action <key> <effect> [--comment <text>]` runs any action the task's pinned stage lists through `checkedCall` (ADR 0025); BuiltIn actions run too. The command lives in `src/cli/action.ts`. Its prepare step (`actionPrepare(deps, task, { comment, threadId })`, `src/cli/action-prepare.ts`): a NeedsComment action without `--comment` is refused with `<label> needs a change request`; with it, the comment is stored as kind `user` (`authorName` = the invoking thread id or `cli`, `threadId` = the invoking thread) and `changed()` runs; this happens inside `checkedCall`, under the project key after the gate's checks and before the fenced submit, so an unlisted or not-allowed action writes nothing; any other kind given `--comment` is refused with `<label> takes no comment`. A blank `--comment` fails with `invalid_value` and `comment must not be blank`; this check runs with input parsing, before `resolveTask`, the pin read and the name check. Success output keeps today's format for every action, spec-only ones too: `<key>: <effect> done`, and `{ ok: true, effect }` with `--json`.
- Skill rule: Gaffer owns a task's stage; an agent never changes the stage of the task it works on. It runs `move` or `action` on a task only when a person asks.

## Alternatives

- A separate `run-action` command: two commands for one engine call.
- `--comment` as kind `agent` from a thread: the rework block (`src/effects/rework.ts`) reads the newest user comment, so an agent-kind change request would not reach a NeedsComment action.

## Consequences

- A kanban project gives byte-identical output for valid names and for typos.
- Under an unreadable stored pin any name reaches the engine, which reports the pin's reason instead of `unknown <kind>`.
- The name check uses the stored pin; during a migration a name valid only under the core pin is rejected or reaches the engine, which decides.
- Between kanban pairs redefined from kanban, and outside built-in pairs, a move reaches only targets with a goto-like action.
- `action --comment` calls `changed()` for the comment write, as `comment` does, an exception to ADR 0030's rule for engine writes; a successful call is announced again by the engine.
- A change-request comment stays when its call is refused afterwards. An agent-written `--comment` shows as a person's comment; its provenance is only in `authorName` and `threadId`.
- Built-in `rework` takes no `--comment`. From an agent thread, `comment` writes kind `agent`, so an agent cannot write the change request a built-in rework reads; a person runs `comment` then `action rework`. There is no request-changes command.
- The CLI has no delete; deletion stays on the board under ADR 0017's and ADR 0024's rules (`deletionRefusal`). `list --status` still cannot select custom stages.
