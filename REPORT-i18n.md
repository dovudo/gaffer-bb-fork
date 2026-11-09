# i18n: backend text in English

Scope: `src/**` outside `src/ui/**`, `test/**`, and English copies of the two live flows. `app/**` and `src/ui/**` were not touched.

## Changed
- Runtime text of the engine and effects: task comments, needs-human reasons, error messages (`src/effects/*`, `src/engine/*`, `src/pr/*`, `src/import/*`, `src/autonomy/*`, `src/usage`, `src/cli/ask.ts`).
- Notifications (`src/notify/*`): stage labels ("review", "needs a decision", "PR open", "plan awaiting approval", "needs your action", "done"), titles ("<KEY> is waiting for you: ...", "N task(s) waiting for you").
- PR body (`src/pr/body.ts`), settings labels and descriptions (plan, import, pr/watch, notify), `AUTHOR` = "Planner", `IMPORT_AUTHOR` = "Unfinished-thread triage".
- `src/board/all-tracker.ts` ("All projects", "Gaffer: pick a specific project"), `src/board/reads.ts` and `src/server/imports.ts` ("local"), `src/spec/roles.ts` and other comments that quoted "Нужно вам" now say "Needs you".
- LLM prompts: `src/import/prompts.ts` fully in English; `src/plan/prompt.ts` now asks for English unless the goal is written in another language.
- Tests: expected strings moved to the new English text with the same assertions; Russian fixtures (questions, goals, titles) translated.
- Flows: `flows-proposed/claude-sol.v7.flow.json` (copy of v6) and `flows-proposed/ops.v3.flow.json` (copy of ops.v2), only `label` and `title` translated. Flow files carry no version field, the version is the file name. The live `flows/` files were not edited; v6 and ops.v2 are unchanged and still used by the sim tests (pinned).
- New test `src/cli/flow-proposed-english.test.ts` (per flow: accepted by `flow validate`, no Cyrillic, identical to the pinned flow except label/title). v7 and ops.v3 were also added to `flow-proposed-exits.test.ts` and `proposed-flows.test.ts`.

## Kept on purpose (protocol, listed by the final grep)
- `src/plan/types.ts`, `src/import/types.ts`: enum values `FlowKind`/`WorkType`/`Decision`/`Unfinished` ("код", "операции без git", "операции", "исследование", "продолжить", "оставить как есть", "закрыть", "да", "нет", "неясно").
- `src/import/schemas.ts`: Russian JSON keys of the analyst schemas (and `item.незавершено`).
- `src/import/prompts.ts`: the schema literals, the packet keys sent to the model (заголовок, статус, ...; input only, kept so the prompt vocabulary matches the answer keys) and an English glossary that names them.
- Tests that use those protocol values: `src/import/import.test.ts`, `src/plan/propose.test.ts`, `test/sim/e2e-world.ts`, `test/sim/planner-harness.ts`.
- `src/cli/flow-proposed-pr.test.ts`: asserts the title "PR ждёт проверки" of the historic `claude-sol.v4.flow.json`, which is pinned and not translated.
- `src/plan/prompt.ts`: the `flow: "код"` / `"операции без git"` values named in the prompt.

## Notes
- Display and protocol never overlapped in a string I found. The `flow` values of tasks created by plan approval (`Work type: код`) show the protocol value inside an English sentence.
- Packet keys in the import prompt are Russian but are input only; only the answer keys are parsed.
- Tests under `src/ui/*` and `app/**` were not changed. The full `src test/sim` run was green, so nothing in `test/` fails on a string owned by the UI.
- Other agents' sessions still running on the already installed (Russian) plugin keep the old text until a rebuild; stored comments are not rewritten.
- `test/integration` was not run (as instructed).
