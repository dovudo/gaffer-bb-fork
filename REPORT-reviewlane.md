# REPORT: Review lane (`feat/review-lane`)

Four commits on top of `e1b9fe5`: `8d2bc08` (A: role, lane, counter, card marks, buttons; ADR 0082), `47195cb` (B: check before Review, return notice, pushes; migration id 36; ADR 0083), `d3b5113` (C: `howToCheck` / `unchecked` / `risks`, grounded recommendation, decision packet; ADR 0084), `658aaec` (E: one control box, «Найти незаконченное» on the toolbar, one wait figure per lane header; ADR 0080 amended). No flow files needed: everything is derived from the pinned spec.

## Behaviour
- Review stage = calls for a person, is not `needs_human`, offers an accept action (`approve` / `approvePlan` block or `goto` to done) and a send-back action (`rework` / `rewritePlan`). Covers kanban and claude-sol `review`, `plan_review`, ops `check`. `rolesOf().attention` is unchanged.
- Lane order: Needs you, Backlog, To start, Planning, Working, Checking, Waiting, Goals, Review, PR / merge, Done, Canceled. `needsYou(row)` no longer counts Review cards.
- Check before Review runs in `evaluate` on every `done` except `auto`: checks, AI review and evaluator on one commit, every judged must passed with evidence, no major drift, no open blocking question. Caveats, not failures: owner criterion, unmet want, minor drift, open gate. On failure: back to the builder (counts as `evalRound`), last round goes to needs_human; notice in `review_returns` keyed by the core counter; quiet toast on every return, batched push from the second.
- In claude-sol the check also gates auto-approve into a PR.
- Принять on `plan_review` = `approvePlanStart`.
- E: the progress line of «Найти незаконченное» shows beside the button only while a run goes; afterwards it is the button's tooltip (always showing it wrapped the toolbar at 1440).

## Tests
- Targeted: 272 unit files / 1729 tests, 11 sim files / 211 tests (15 in `test/sim/reviewlane.sim.test.ts`). 17 mutations, all caught. biome and both tsc configs clean.
- Not run: full suite, `test/integration`, `opsplan.sim` (about 15 min, one `spawnSync git ELOOP` failure; not checked against `main`).
- Existing tests changed on purpose: lanes / roles / frozen kanban columns, `needsYou` counts, `lane-drop`, `triage` sim, `evaluate-world` (tasks get green checks and an AI review first), projection toast payload, migration count 37.

## Not verified
- Nothing ran in the live bb app; React components are only type-checked. Screenshots in thread storage `thr_qn47vd4qvy/review-lane-shots/` are a simulation with the live build's `app.css`.
- The empty cream strip under the toolbar: hypothesis is a health notice with empty text; needs a look on the live board.
- Whether the evaluator fills `howToCheck` well needs a live run.
- «Replay» and «screenshot» evidence kinds cannot be told apart yet (the contract records command or inspection).

## Merge-conflict hot spots
`src/effects/{evaluate,evaluate-route,ports,noop-ports}.ts`, `src/flow/{types-data,eval-data,index}.ts`, `src/store/{index,sql}.ts` (migration id 36), `src/engine/{projection,ports,types-store}.ts`, `src/notify/{notifier,index}.ts`, `src/server/index.ts`, `src/board/*` rows and schemas, `src/spec/column-role*.ts`, `src/ui/{lane-table,lane-order,lane-count,needs-you,now-line,status-notice}.ts`, `src/evaluator/schema.ts`, `src/prompt/evaluator.ts`, `app/board/*`, `app/page/*`, `app/detail/body/index.tsx`, `app/shared/button.tsx`, `app/inbox/index.tsx`, `app/health/*`.

## Phase D (self-check verifier), not built
Plugs in after the gate in `src/effects/evaluate-precheck.ts`, or as its own `selfcheck` stage between `evaluating` and `approval` / `review`. Reads `preCheck.howToCheck`, the runbook, `review.reviewedSha`; writes one result per step into `preCheck.selfCheck` (or a table) with attachments; shows as a fifth mark and per-step results in the packet.
