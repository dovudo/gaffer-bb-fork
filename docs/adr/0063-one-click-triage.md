# ADR 0063: One-click triage that ends in proposals in Needs you

## Status

Proposed (fork `gaffer-stack/gaffer-bb`, see FORK.md). Extended by [0071](0071-hermes-in-gaffer.md): the run has
a Hermes half and the header line is Russian («Ищу незаконченное: …», «Найдено: …»). Supersedes the flow of ADR 0041 (scan, a second click,
checkbox panel, "Create in backlog"); keeps its source-thread rules and settings.

## Context

ADR 0041 made the person press three things (analyse, tick rows, create) and looked only at bb threads outside
Gaffer. Nothing landed in Needs you, and Gaffer tasks whose agent had stopped half way were never looked at. The
person wants to press one button, have every unfinished piece of work found, and decide each in Needs you with one
more click.

## Decision

`src/triage/` (module), `src/board/{proposal*,triage-*}.ts`, `src/server/triage.ts`, RPCs `triagePreview`,
`triageStart`, `triageRun`, `proposalGet`, `proposalAccept`, `proposalDismiss` (`src/board/contract-triage.ts`).
The RPCs `importScan|Analyze|Run|Apply|Start` and `src/import/{apply,service,prompts,schemas}.ts` are gone;
`src/import/` keeps the scan, the model choice, the settings and the bb port. The settings `importCheapModels`,
`importStrongModels` and `importAnalystProject` are unchanged.

- **One click.** «Найти незаконченное» (was "Triage unfinished") opens a Russian confirmation (`triagePreview`:
  «Проверю N тредов (M уже в Gaffer, K вне его); дешёвая модель: X, сильная для незаконченных: Y, не больше 15
  предложений.») with «Запустить».
  `triageStart` returns at once; the run (scan, cheap triage, strong proposals, write) goes on in the background
  and is saved in plugin KV (`triage:last`). The header shows one line from `triageRun` ("Triage: checking
  12/30…", "Triage: 4 proposals waiting in Needs you"); clicking it opens the run summary (counts, links to
  proposals, errors, unclear threads, threads whose bb project has no Gaffer project with a "Create project"
  shortcut to the Projects panel). One run at a time; a run left over from a restart reads as stale.
- **Candidates.** (a) bb root threads outside Gaffer, as in ADR 0041 (not active, archived, child, Gaffer's own,
  attached; updated in 14 days). (b) Gaffer tasks in a stage whose column role is Backlog, Queue or Attention
  (not Working, Waiting, Goal or closed), of a project that is not archived, with no live builder (store status
  starting or working) and an agent thread (not a reference, evaluator or planner thread); a thread bb reports
  `active` counts as running and is not checked. The cheap model gets the title, description, contract goal and
  criteria with statuses, the stage, the last stop reason (core data `reason`) and the tail of the thread's
  output (`TaskSource`, `src/board/triage-tasks.ts`).
- **Do not re-check.** `triage_marks (source_id, kind, source_updated_at, verdict, proposal_id, checked_at)`;
  a source whose update time (thread `updatedAt`; for a task the later of its own and its thread's) is not later
  than the mark's is skipped and counted as skipped. A task with a pending proposal is skipped. Finished and
  unclear verdicts, and proposals, write a mark; errors and sources left over by the cap do not.
- **Cheap triage.** Batches of 10 per cheap-model thread: `{ref, verdict finished|unfinished|unclear,
  stoppedAt, evidence}`, every ref once. A bad answer is an error for that batch only. Unclear counts as
  unfinished for a Gaffer task; for an outside thread it is reported and not proposed.
- **Strong proposals.** At most 15 per run, Gaffer tasks first, then the most recently changed. One strong-model
  thread per source: `{ref, summary, plan (3 to 7 steps), project, brief}`; the brief is the interview's brief
  and goes through `validateBrief`. A refusal is sent back once with its problems listed (a second thread with
  the problems in the prompt); a second refusal is an error and nothing is saved. Models are picked before
  anything starts; none available fails the run.
- **Where proposals live.** Table `proposals (id, kind new_task|continue_task, task_id, thread_id, run_id,
  status pending|accepted|dismissed, body JSON, created_at, decided_at)`; both tables are migration id 26,
  registered last. An outside thread gets its task at once, in the backlog, in the only Gaffer project linked to
  its bb project (several: the model's pick, else the first; none: no task, no strong call, no mark, listed in
  the summary), with the source thread attached as a reference (`imported`, idle) and a system comment
  "Proposed by triage: …". A Gaffer task only gets the proposal; its stage is not touched. The board row carries
  `proposal {id, summary}`; `groupByLane` puts such a row in Needs you whatever its stage (when the layout has the
  lane), `needsYou()` and the counter count it, and the card keeps its real stage for drags.
- **Decision.** At the top of the task panel a yellow-bordered "Proposal" section: where it stopped, what is
  left, the plan, MUST and WANT criteria, gates. **Accept and start**: a new task gets its contract
  (`addContract`) and moves to To start (the queue starts it); an existing task gets the proposed criteria merged
  (`mergeProposed`, saved with `saveDraft`, so existing criteria keep their status and new ones start pending)
  and is restarted by its own stage action, in order rework (the plan is the change request), restart, retry,
  rebuild, start; when the stage offers none nothing is changed and the proposal stays, with a message.
  **Edit** opens the interview's brief editor on the proposal; Approve does what Accept does with the edited
  (and re-validated) brief. **Not needed** closes the proposal, cancels a task triage made from an outside thread
  (comment "Dismissed in triage"), leaves an existing task alone, and marks the source finished until it
  changes. Enter on the focused section is Accept.
- **Notification.** One digest at the end of a run with proposals: "Triage: N unfinished found, proposals wait
  for you (<keys>)", sent unless the `notify` setting is off. N is the number of proposals.

## Alternatives

- Keep the second click and the checkbox panel: rejected, it is the chore the person wants gone.
- A new stage or column for proposals: rejected, ADR 0060 keeps the lanes few; a row flag moves the card.
- One strong thread for all sources: a refusal could not be retried per source, and one bad brief would lose
  the rest.

## Consequences

- Triage writes to Gaffer on its own: backlog tasks for outside threads and proposals on tasks. Nothing starts
  until the person accepts; the source threads are never modified, archived or messaged.
- The contract boundary test lists `board/proposal.ts` as a second owner path that calls `saveDraft`.
- The old Russian enum values in `src/import/types.ts` (`Unfinished`, `WorkType`, `Decision`, `FlowKind`) are now
  unused and left as they were.
