# Owner actions: inventory and interaction rules

Every action the owner can trigger in the Gaffer board, how it behaved before this pass and how it behaves
now. "Before" is the state on `main` at 50c3275, checked in the code and in the live UI (read-only, 2026-11-19).

## The rule

| Kind of action | Confirm | Feedback |
| --- | --- | --- |
| Irreversible or costly: merge into main, accept as done, cancel, delete, discard work, redo from scratch, rebuild, revert, reset settings | A small panel or popover anchored to the control: one sentence on what happens and what cannot be undone, the action repeated as a verb, and Cancel (Keep task when the action itself cancels; Отмена / Оставить on Russian labels). Escape and a click outside close it; the focus moves in (to the way out for a destructive action) and back. | Spinner on the control while it runs; one success toast; an error next to the control. |
| Reversible | None, it runs at once | One short success toast; a move between free columns offers Undo in the toast. |
| Edits (title, labels, priority, description, comment) | None | The change shows in place; errors next to the field. |

Other rules: one primary button per area, every other button outline, red only for destructive actions,
rare actions in a "⋯" menu (Flow actions show at most three controls); labels are a verb and its object;
every async button shows a spinner and is disabled while it runs; errors are rewritten into plain words with
what to do next (`plainError`); Escape closes popovers, menus and confirmation panels, newest first; Enter sends
the comment, answer, change request and token-limit forms (Shift+Enter adds a line).

Pure rules live in `src/ui`: `confirm.ts` (which actions ask), `confirm-copy.ts` and `confirm-texts.ts`
(the sentence and buttons), `danger-copy.ts` (stop, release, delete, set status, revert), `move-feedback.ts`
(which moves ask, which offer Undo), `action-toast.ts` (toast texts), `action-row.ts` (primary and "⋯"),
`plain-error.ts`, `own-echo.ts` (one toast per action).

## Inventory

Flow stage actions are those of `flows-proposed/claude-sol.v8.flow.json`, `ops.v4.flow.json` and
`planner.flow.json`. A task under Needs you shows the decision card (another branch) instead of the stage's
button row; the card uses `ConfirmButton` and the same task actions, so it gets the new confirmation popover
and toasts without changes to its files.

### Stage actions from the flows

| Effect | Label v8 / ops.v4 (planner) | Tone | Target / block | Reversible | Confirm before → now | Toast now |
| --- | --- | --- | --- | --- | --- | --- |
| plan | Queue (Планировщик) | – | todo | yes | none | `TP-6 queued` |
| start | Start (Запустить) | primary | claiming / preparing | stop | none | `TP-6 started` |
| reopen | Back to work (Вернуть в работу) | – | todo | yes | none | `TP-6 is back in work` |
| built / worked | Agent finished → check | – | verifying / evaluating | no | none | label fallback |
| adopt | Accept the branch as is (Принять ветку как есть) | – | merging | no (merge) | Sure? → popover | `TP-6: branch taken as it is; merging into main` |
| stop | Stop (Остановить) | – | todo (stopThen) | partly: uncommitted work lost | panel "Confirm / Never mind" → panel "Stop agent / Cancel" | `TP-6 stopped; it waits in To start` |
| backlog | To backlog (В бэклог) | – | backlog (stopThen) | partly | same | `TP-6 moved to the backlog` |
| cancel | Cancel (Отменить) | destructive | canceled (stopThen) | reopen exists, run lost | Sure? / panel → popover or panel, "Keep task" | `TP-6 cancelled` |
| markMerged | Already merged (Уже влито) | – | done (notify) | no | Sure? → popover | `TP-6 marked as merged` |
| approve | Approve (Одобрить и влить) | primary | merging | no (merge) | Sure? → popover | inline "Approved — merging…" (no toast) |
| rework | Request changes (Запросить правки) | – | building, needs a comment | yes | form | `TP-6 sent back to the agent with your changes` |
| rebuild | Rebuild with context | – | building | no: branch replaced | none → popover | `TP-6 rebuilds from main with context` |
| retry | Redo from scratch (Заново с нуля) | primary | claiming | no: branch thrown away | none → popover | `TP-6 starts again from scratch` |
| investigate | Investigate (Разобраться) | – | opens a thread | yes | none | opens the thread |
| revert | Revert the merge (Откатить слияние) | destructive | todo, revert commit | no | panel "Confirm" → panel "Revert merge" | `Revert of TP-6 queued` |
| aiRetry, evalRetry, gateRetry, mergeRetry, prRetry | Repeat … / Merge again / Reopen PR | – | machine stage | yes | none | specific text |
| toReview | To your review without AI | – | review | yes | none | `TP-6 waits for your review` |
| toHuman | Hand to me | – | needs_human | yes | none | `TP-6 handed to you` |
| checkPr | Check PR | primary | done when merged | yes | none | `TP-6: checking the PR now` |
| reworkPr | Rework | – | building, comment | yes | form | as rework |
| answer | Answer and continue | primary | building, comment | yes | form | `Answer sent; TP-6 continues` |
| wakeNow | Check now | primary | building / working | yes | none | `TP-6: checking now` |
| accept (ops) | Accept (Принять) | primary | done | no: closes the task | none → popover in Flow actions; the decision card keeps its own flag | `TP-6 accepted as done` |
| restart (ops) | Start again | primary | preparing | partly | none | `TP-6 starts again` |
| decompose, replan, rewritePlan | Plan / Plan again / Rewrite the plan | – | planning | yes | none | specific text |
| approvePlan, approvePlanStart | Approve the plan / Approve and start | primary | epic | creates tasks | none | specific text |
| epicDone | Goal done (Цель выполнена) | – | done | no | none → popover | `TP-6 closed as done` |

### Built-in controls

| Control | Where | What it does | Reversible | Confirm before → now | Loading | Error before → now |
| --- | --- | --- | --- | --- | --- | --- |
| Approve (literal "Approve and merge") | Human review section | merge | no | Sure? → popover; tone success-green → primary | spinner | raw → plain |
| Request changes | Human review | opens the change form | – | toggle | – | raw → plain |
| Send (change form) → "Send to agent" | Human review, Flow actions | rework with text | yes | none | spinner | raw → plain; Enter now sends, Escape closes |
| Rebuild with context | Human review, conflict buttons | new round from main | no | none → popover | spinner | raw → plain |
| Resolve conflicts | conflict buttons (decision card) | rebuild with conflict context | no | none (kept: it is the conflict's recovery) | spinner | raw → plain |
| Stop / Back to Backlog / Cancel → Stop agent / Move to backlog / Cancel task | Stop section, card "⋯" | stopThen | partly | panel "Confirm / Never mind" → ConfirmPanel with verb buttons | spinner | raw → plain |
| Revert → Revert merge | Revert section (done) | revert commit on base | no | panel "Confirm" → ConfirmPanel "Revert merge"; tone warning → outline | spinner | raw → plain |
| Cancel revert | Revert section (parked) | drops a parked revert | yes | none | spinner | raw → plain |
| Release → Release task | header "⋯", card "⋯" | stops the run, drops the ledger row | partly | panel → ConfirmPanel | spinner | raw → plain |
| Set status… | header "⋯", card "⋯" | forced status | partly | panel with picker → ConfirmPanel with picker | spinner | raw → plain |
| Delete → Delete task / Delete anyway | header "⋯", card "⋯" | removes the task for good | no | panel → ConfirmPanel, destructive | spinner | raw → plain |
| Status menu (header chip) | detail header | the same moves as a drag | see moves | only Canceled asked ("Cancel task / Keep") → moveConfirm | optimistic | raw in page header → plain under the status line |
| Mark merged, Adopt, Cancel, Retry, Investigate | decision card (BUILT_IN) | as the effects | – | Sure? (by option flag) → popover | spinner | raw (card's own line) |
| Comment "Send" → "Send comment" | Comment section | adds a comment | – | none | spinner | raw → plain |
| Continue with new limit | Tokens section | resumes a budget stop | – | none | none → spinner; Enter submits | raw → plain |
| Wide, Thread ↗, ✕ | panel toolbar | view | yes | none | – | – |
| Reset to defaults | Settings | resets and saves every setting | no | none → popover | spinner on Save | unchanged |
| Save | Settings | saves | yes | none | spinner | inline issues |
| Analyse with a model, Start created tasks | Import panel | starts threads / tasks | spends tokens | Sure? → popover with a sentence | spinner | unchanged |
| Discard → Discard interview / Discard brief | New task window | drops the interview | no | Sure? → popover | – | unchanged |
| Remove / Remove and reconnect | plan rows | edits the plan | – | Sure? (with dependents) → popover | – | unchanged |
| Archive / Restore / Delete project | Projects | project lifecycle | Archive yes, Delete no | Delete: Sure? → popover "Delete project" | spinner | unchanged |
| View toggle, filters, project chips, Needs you, Questions, sound, Hide done/canceled | toolbar | view filters | yes | none | – | – (view toggle had no focus ring) |
| New task, Projects, Найти незаконченное, Setup, Settings | toolbar | open screens | yes | none | – | – |

### Drag and drop between lanes

| Move | Before | Now |
| --- | --- | --- |
| Between free drop columns (Backlog, To start, Canceled) | ran at once, no feedback; a refusal showed raw in the page header | runs at once; toast `TP-6 moved to Backlog` with **Undo** back to the old column; a refusal shows in the board's notice in plain words |
| Into Canceled | ran at once by drag (the status menu asked) | asks in a panel at the bottom of the board: "TP-6 is cancelled. You can reopen it later." · Cancel task · Keep task |
| Out of a stop column (agent running) | ran at once, stopping the agent | asks: "The agent stops and its uncommitted work is lost; the branch is kept." · Stop and move to Backlog · Cancel |
| Into a lane that refuses it | hover notice with the reason | unchanged |
| Into a lane off screen | the board did not scroll during a drag; Done and Canceled were out of reach | the board scrolls while the card nears its left or right edge (80 px, faster nearer the edge); a strip at the bottom offers Done and Canceled, enabled only where the lane takes the card, and drops there as on the lane (Canceled still asks) |

## Problems found

1. **"Sure? <label>"** (`ConfirmButton`, `confirmLabel`, `CONFIRM_WINDOW_MS`): the button's own text changed
   for 5 s, said nothing about the consequence, and blurring or waiting disarmed it silently. Replaced by an
   anchored popover everywhere, including the decision card.
2. **Four different confirm patterns** with four vocabularies: "Sure? X", "Confirm / Never mind" (stop, danger
   menu), "Confirm / Cancel" (revert), "Cancel task / Keep" (status menu). Now one component (`ConfirmBody`) as
   popover or panel, the action repeated as a verb.
3. **Costly actions with no confirm**: Rebuild with context and Redo from scratch replace the branch; a drag
   into Canceled or out of a running stage stopped the agent at once.
4. **No success feedback** for any action or move; a drag gave no sign it worked until the next refresh. Now one
   toast per action; a status toast that only echoes the owner's own action of the last 10 s stays quiet.
5. **Raw errors**: `Gaffer: cancel rejected (stale)`, `Error: Failed to fetch`, `X is not allowed in todo`, and
   move refusals in the page header far from the card. Now `plainError` next to the control.
6. **Button hierarchy**: Approve green "success", Request changes amber "warning", Revert amber; Flow actions as
   a row of up to five equal buttons (`pr_open`: Check PR, Rework, Already merged, Cancel). Now one primary,
   outline for the rest, red only for destructive, "⋯" past three.
7. **Card "⋯" menu** (live): did not close on a click outside, so two cards' menus stayed open at once; an empty
   divider line topped it when the task had no stop actions. Fixed.
8. **Header "⋯"** toggled the danger menu inline below the chips with no Escape and no outside click. Now a
   popover (`MoreMenu`) that closes on Escape, outside click and after a successful action.
9. **Escape** in a confirmation inside a menu closed both; now only the newest overlay closes.
10. **Keyboard**: the change-request form had no Enter-to-send (every other text box had); view toggle, filter
    options, comment and report folds had no visible focus ring. Fixed.
11. **Labels**: nouns and bare verbs ("Stop", "Cancel", "Release", "Delete", "Send", "Revert", "Already merged",
    "To backlog", "Rework"). Built-in literals now name the object; `flows-proposed/claude-sol.v9.flow.json` and
    `ops.v5.flow.json` are wording-only copies of v8 and ops.v4 with verb-and-object labels for the flow side.
12. Not changed, noted: the priority icon "No priority" is drawn as three dots next to the card's "⋯" menu, so
    each card shows two look-alike "···" glyphs (live); the card header wraps keys and stages ("OC-\n7",
    "needs\nhuman") in the narrow Needs you lane; `app/detail/banner/needs-you-card.tsx` is no longer imported.

## Mixed language: where it hurts most (recommendation)

The decision card and the board's one-line question are Russian; the rest is English. Not translated here.

1. **The Needs you card on the board**: an English lane title and English stage chip ("needs human",
   "check") sit next to a Russian question ("Работа встала — направить агента?"). Highest traffic, most jarring.
2. **The decision card's buttons next to English panel controls**: "Ответить и продолжить", "Решу позже → в
   бэклог" right above "Description", "AGENT THREAD", "Wide", "Thread ↗". The card's own consequence lines
   mention English names ("пока вы не нажмёте Start").
3. **Toasts**: action toasts are English (`TP-6 cancelled`) while the action pressed on the card was Russian
   ("Отменить задачу"). Confirmations follow the label's language, toasts do not.
4. **Flow labels**: claude-sol v8 and ops.v4 are English, planner is Russian; a board mixing projects of both
   shows both languages in the same lane.

Recommendation: pick one language for every owner-facing sentence (card, question line, toasts,
confirmations) and keep technical nouns (stage ids, PR, main) as they are; the cheapest first step is making
the toast language follow the label like the confirmation does.

## Not verified without a live build

- The sonner shim's `action` option (Undo button) and `toast.error`; the host provides sonner at run time.
- The popover's position near the panel's right edge and inside the board's scrolling lanes.
- The focus return after a confirmation inside the card menu closes it.

## Open questions for the owner

1. Should Accept on the decision card ask first, as the rule says? The card's option flags come from
   `src/ui/decision-options.ts` (the other branch); Flow actions now ask for accept, retry, rebuild, epicDone.
2. Should Approve toast as well, or is the "Approved — merging…" line enough?
3. Apply `claude-sol.v9` and `ops.v5` (labels only) to the live projects?
4. One language for owner-facing sentences, and which one?
