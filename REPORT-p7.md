# REPORT-p7: project runbook (phase 7)

Branch `feat/p7`, ADR `docs/adr/0055-project-runbook.md`, section in `FORK.md`.

## Done

- Setting `runbook` (text 1..8000 chars, default `null`, no migration): `src/settings/{schema,defaults,flags,index}.ts`.
  Added the same way as `roundTokenLimit`: CLI `settings set --runbook <text> | --runbook-file <path> | --clear-runbook`
  (any two refused), `settings show` row "Runbook" (size and first line; `--json` has all of it), RPC through the
  shared settings schema (`projectSettings`/`saveSettings`), settings form `app/settings/runbook-field.tsx` (multi-line,
  helper text as specified), form draft field `runbook` (emptied saves `null`).
- Builder seed (`src/prompt/seed.ts`, passed by `src/effects/spawn.ts` for `builder: true` only, not for investigate):
  `## Project runbook` after `Project context`, with or without a contract, cut at 8000.
- Evaluator (`src/prompt/evaluator.ts`, caller `src/effects/evaluate.ts`): `Project runbook:` shows the contract's
  runbook, else the project's (cut at 8000), else `none`.
- Interviewer (`src/intake/prompt.ts`, `start.ts`): `## Project runbook` section in the first message plus the order to
  put in `contract.runbook` only what is not there; `skills/gaffer-intake/SKILL.md` line updated.
- `intakeApprove` takes `acceptRunbook` (RPC schema, handler, service, `src/intake/approve.ts`, `src/intake/runbook.ts`):
  with the flag, a non-blank `contract.runbook` that the project runbook does not already contain is appended under
  `## Added by interview <KEY> <YYYY-MM-DD>`. An addition that would exceed 8000 refuses the approval before anything is
  created; a later write failure is a warning.
- Brief card: `app/intake/brief-runbook.tsx` (editable "How to run and verify" field and the checkbox "Add this to the
  project runbook", unchecked by default, shown only while the field is not empty), wired in `brief-editor.tsx` and
  `use-intake.ts` (`approve(brief, acceptRunbook)`).
- Projects without a runbook: byte-identical prompts (tests below).

## Tests (new or extended)

`src/settings/resolve.test.ts` (round trip, 8000 boundary, empty, wrong type, old rows), `src/cli/settings.test.ts`
(text, file, clear, show, unreadable file, over 8000, conflicting options), `src/setup/settings-rpc.test.ts` (multi-line
round trip, null clears, over 8000 gives an issue), `src/ui/setup.test.ts` (form), `src/prompt/seed.test.ts`,
`src/prompt/evaluator.test.ts` (fallback, contract wins, byte-identical), `src/intake/prompt.test.ts` (new),
`src/intake/service.test.ts` (interviewer seed with/without; approve: dated append, first runbook, goal key, no flag,
null/blank, already contained, second approve refused and crash retry without duplicate, over-limit refused before
creating), `src/board/intake.test.ts` (RPC schema and handler forwards the flag), `src/effects/agent.test.ts` (builder
gets it, investigator does not), `test/sim/runbook.sim.test.ts` (new: builder seed with/without runbook and contract,
cut, evaluator fallback through the real evaluate effect).

Results: `tsc` (both configs) clean, `biome check .` clean. `vitest run src test/sim`: 2139 of 2141 passed in the full
run; the two failures were `test/sim/e2e.sim.test.ts` and `test/sim/prwatch.sim.test.ts` "goal -> ... -> goal done",
which hit their 30 s test timeout on the loaded machine; both pass when run alone (41/41 and 20/20). The tests added
after that run (agent.test.ts, board/intake.test.ts) were run on their files only.

## Mutation checks (22, all killed)

Each mutation applied, the relevant tests run, the file restored: `.max(8000)` removed; default non-null; `--runbook-file`
ignored; `--clear-runbook` ignored; form does not null an emptied field; seed section never / always / not cut; spawn
does not pass it / passes it to non-builders; evaluator without fallback / project wins over contract; evaluate effect
does not pass it; interview prompt without it / always with a section; approve ignores the flag / never appends / no
"already contains" check / blank allowed / no pre-flight fit check; RPC schema lacks the flag / handler does not forward it.
Two first survived (non-builder spawn, handler forwarding); tests were added and both are killed now.

## Not verified / not done

- The UI was not rendered: the settings field and the Brief card checkbox are type-checked and linted only. No browser,
  no component tests exist for them.
- No full Postgres run, no `test/integration`. No live data, no `bb plugin build/reload`, no push.
- No `test/sim/p7` scenario table beyond `test/sim/runbook.sim.test.ts` (the task did not ask for more).
- The interviewer's real behavior with the new prompt text is not tried against a model.
- Known gap by the spec's wording: the evaluator sees the contract's runbook instead of the project's when both exist,
  so an interview that put its addition in the contract and in the project shows the evaluator only the addition.
- The date in the heading is the server's UTC date.

## Likely merge conflicts

Additive edits in shared files: `src/settings/{schema,defaults,flags,index}.ts`, `src/cli/settings-{input,options,rows,set}.ts`,
`src/ui/{types-setup,settings-fields}.ts`, `src/prompt/{seed,evaluator}.ts`, `src/effects/{spawn,evaluate}.ts`,
`src/intake/{approve,deps,prompt,service,start}.ts`, `src/board/{contract-intake,intake-handlers}.ts`,
`app/intake/{brief-editor,use-intake}`, `app/settings/{field-list,fields}`, `FORK.md`, `docs/adr/README.md`.
A sibling branch that adds another setting will touch the same lines of the settings files and of full `Settings`
literals in tests (`src/ui/setup.test.ts` `loaded`, the `toEqual` in `src/cli/settings.test.ts`); a second ADR 0055
file name would also clash.
