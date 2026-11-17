# REPORT: feat/goalcard — a goal card lists its tasks

Branch `feat/goalcard`, from `main` at `9f437dd`. Not built, not deployed: the coordinator merges and deploys.

## What was asked

The owner liked how Treelanes lists a card's threads inside the card and chose, of the Treelanes mechanics, only this one for now: the goal card with its tasks inside. Decisions: unfinished tasks only, most urgent first; build as in the mockup; task titles on two lines; keep the "holds N" mark.

## What changed

| Where | What |
|---|---|
| `src/ui/goal-tasks.ts` | `goalTasks(layout, goalKey, rows)`: a goal's tasks grouped by lane in urgency order, by number inside a lane; done and canceled as counts. A task that waits on a person (`needsYou`) is under "Needs you" in any stage. |
| `src/ui/goal-task-note.ts` | `holdsOf`, `goalNote`: "holds N" on a Needs-you task (open tasks of the goal that wait on it), "waits KEY" / "waits KEY +N" on any other. |
| `src/ui/goal-fold.ts` | `foldGoalGroup`: To start and Backlog show 3 tasks and "N more"; other lanes never fold. |
| `src/ui/types-goal.ts`, `src/ui/index.ts` | Types and exports. |
| `app/board/goal-rows.ts` | Context with every board row (before filters). |
| `app/board/goal-progress.tsx` | Progress bar and "N of M done"; a click filters to the goal (what the "Epic N/M" chip did). |
| `app/board/goal-tasks.tsx`, `goal-group.tsx`, `goal-task-row.tsx` | The nested list. A row is a button that calls the card's `onOpen` with the task's key. |
| `app/board/card.tsx` | A row with `progress` draws the progress line and the list; the Epic chip is drawn only on rows that are not a goal. |
| `app/board/index.tsx`, `app/page/main-content.tsx` | `BoardView` takes `all` (unfiltered rows) and provides it. |

No server, schema, flow, engine or CLI change. No new dependency. None of the files the coordinator reserved were touched.

## Checks run

| Command | Result |
|---|---|
| `npx --no-install vitest run src/ui/goal-tasks.test.ts` | 14 passed |
| `npx --no-install vitest run src/ui` | 66 files, 386 tests passed |
| `npx --no-install tsc --noEmit` | exit 0 |
| `npx --no-install tsc --noEmit -p tsconfig.plugin.json` | exit 0 |
| `npx --no-install biome check .` | 1612 files, no fixes |

Not run, by the rules for parallel branches: the full test suite, `test/integration`, `bb plugin build`.

### Mutation checks (each change removed, the test file rerun)

| Mutation | Result |
|---|---|
| Needs you not first in the order | 1 failed |
| "holds" counts done and canceled tasks | 1 failed |
| A task whose effect threw is not under Needs you | 1 failed |
| No sort by "holds" in Needs you | 1 failed |
| Other goals' tasks listed | 1 failed |
| No order by number | 1 failed |
| "waits" drops "+N" | 1 failed |
| "holds" and "waits" swapped | 3 failed |
| Needs you folds | 1 failed |
| An opened group stays folded | 1 failed |

### Live data, read only

`goalTasks` and `foldGoalGroup` were run on the live `board` and `layout` RPC output for goal TP-1 (2026-11-17): Needs you 1 (TP-8, "holds 2"), Checking 3 (TP-6, TP-7, TP-10), Backlog 4 (3 shown, "1 more"; "waits TP-6 +3", "waits TP-13"), done 7, which equals the server's `progress.done`.

### Markup

A page with the same markup and classes as the components, filled with that live result, was opened in headless Chrome at the lane's width (card 272 px): titles take two lines; a click at the centre of a task row and of the progress line lands on that button, not on the card's cover. Theme colours on that page are stand-ins.

## Not verified

- The components themselves were never rendered: the repo has no `react-dom` and no Tailwind, and a plugin build is not allowed on a branch. So the look in the bb theme, and a real click opening the task panel, are unchecked. To close: after the merge and build, open the board, check TP-1's card in Goals, click a row, click the progress line, open and fold Backlog.
- The "all projects" board and a goal whose tasks sit in several flows: logic only (the merged layout is what `laneOfStage` reads).
- Narrow screens.

## Known limits

- A row with a mark still cuts its title (the mark takes about 75 px of a 272 px card). The full title is in the row's tooltip.
- A task whose stage has no column in the shown layout is left out of the list, as it is left off the board; the progress total still counts it.
- Only Needs-you tasks show "holds N". A running task that holds others shows nothing.

## Decisions for a person

- None open. The owner's three decisions (as in the mockup, two-line titles, keep "holds N") came through the coordinator.

## Where merges may conflict

`src/ui/index.ts` (two export lines), `app/board/card.tsx`, `app/board/index.tsx` (the lanes are wrapped in a provider, so the block is re-indented), `app/page/main-content.tsx` (one prop), `FORK.md`.
