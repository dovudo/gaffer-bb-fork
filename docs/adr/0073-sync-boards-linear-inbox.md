# ADR 0073: Sync boards: Linear issues offered in an Inbox

## Status

Proposed. Branch `feat/sync-linear`. Extends [0063](0063-one-click-triage.md) (the triage button gets a Linear
half, as [0071](0071-hermes-in-gaffer.md) gave it a Hermes half). ADR 0072 is thread hygiene.

## Context

The owner wants Gaffer to be the one board of all their work. Their work also lives in Linear (one team, `TRA`,
about 50 open issues assigned to them) and in meeting notes (Granola). Gaffer task titles often already carry the
Linear identifier ("TRA-463: …"). Fifty issues must not flood Needs you, and an issue the owner said no to must
never come back.

## Decision

- **Module `src/sync/`.** Linear behind a read-only port `LinearPort` (`src/sync/linear/`): `openIssues` (the
  viewer and the issues assigned to them whose state type is not completed or canceled, 50 a page, at most 10
  pages, newest change first) and `issuesById` (any state, by Linear's uuid). GraphQL POST to
  `https://api.linear.app/graphql` with `Authorization: <key>`, 20 s timeout. The key is read at each call from
  `~/.config/gaffer-bb/sync.env` (`LINEAR_API_KEY=…`) on the bb server's machine; it is never cached, logged or
  put in a message. Failures are plain Russian with a kind: `no_key`, `refused` (401/403, AUTHENTICATION_ERROR),
  `rate_limited` (429, RATELIMITED), `timeout`, `network`, `broken`.
- **Store.** Table `sync_items` (migration id 31): key `(source, external_id)` (`linear`, `TRA-123`),
  `remote_id` (uuid), `url`, `status` `pending | dismissed | linked`, `task_id` (null when its task is deleted:
  the item is still not offered again), `item` (the issue as last seen, JSON owned by `src/sync/`),
  `closed_noted_at`, times.
- **Matching.** An issue is in Gaffer when it has a row (a pending suggestion, a dismissal or a link) or when any
  task, any project or stage including closed ones, names its identifier in its title or description (whole
  word, any case: `tra-12` yes, `XTRA-12` and `TRA-123` no). Such an issue gets a `linked` row to the first task
  naming it and is not suggested. A pending suggestion a task names later is linked on the next sync. A pending
  suggestion Linear no longer lists as open for the owner (closed, reassigned) leaves the Inbox; a decided row
  stays.
- **Inbox, not a lane.** Suggestions are not tasks and have no stage, and lanes are made of stage roles (ADR
  0060), so the Inbox is a section above the board and the list (`app/inbox/`), not an entry of
  `src/ui/lane-table.ts`. Collapsed by default (remembered per browser) with the count and the last sync line;
  «Синхронизировать» runs a sync now. Opened, the body (`InboxBody`) scrolls on its own, at most 45vh in the
  strip; `fill` makes it take its parent's height, for a later view of its own. A row: pick box, «▸» that
  unfolds the issue's description (a preview cut at 1000 characters, sent as `description` in the `inbox`
  item), the identifier linked to the issue, title, Linear state, priority, age, the project it would go to (the
  picked one, else the team's; amber «нет проекта» when neither), «В бэклог», «Не нужно», «Открыть в Linear».
  Every suggestion is assigned to the owner (the query's filter), so no assignee is shown; the «Linear» badge
  comes back when a second source does. Above the rows, stuck to the top of the scroll area: a project picker
  («по команде Linear» by default), «В бэклог (n)» and «Не нужно (n)» for the picked rows, «Взять все начатые
  (n)» (state type `started`). The end of every sync, failed ones too, publishes `gaffer-changed` after its
  record is kept, so the Inbox line never stays on «синхронизирую…». RPCs `inbox`, `inboxSync`, `inboxAccept`,
  `inboxAcceptStarted`, `inboxDismiss` (`src/board/contract-sync.ts`); decisions answer
  `{accepted, dismissed, failed}` per identifier, never throw for one bad item. An identifier being decided is
  refused to a second click, and only a pending row can be decided, so a double click makes one task.
- **Accept.** «В бэклог» makes the board's ordinary backlog task: title `TRA-123: <title>`, description the
  issue's (trimmed to 4000 characters) plus `Linear: [TRA-123](url)`, label `linear`, priority mapped (Linear 1
  urgent, 2 high, 3 medium, 4 low, 0 none), and links the row to it. A task made since the last sync that
  already names the issue is linked instead, with no second task. No agent runs. «Не нужно» dismisses for
  good.
- **Team → project.** Plugin setting `syncLinearProjects`, `TEAM=PREFIX` pairs (default `TRA=TP`); a team
  without a pair goes to the project whose prefix is the team key; archived and Hermes projects never. Without
  either the row's «В бэклог» is off until a project is picked.
- **When.** (1) The «Найти незаконченное» run has a Linear half (`TriageDeps.linear`, `TriageRun.linear`
  `{phase, note, created, pending}`); the header line adds «, Linear: 12 ждут (3 новых)» or «. Linear пропущен: <why>»,
  and Run is enabled with Linear alone. (2) The engine's projection pass calls `tick`, which starts a sync when
  none started in the last 30 minutes and returns at once (never awaited, so the pass is never held up). (3)
  «Синхронизировать». One sync at a time; a second caller shares the running one. The last sync is kept in
  plugin KV (`sync:linear:last`).
- **Keeping in step, read only.** A task with a linked issue shows a badge (identifier · state, linking to the
  issue) on its card and at the top of its panel (`linear` on the board row and the task detail). Linked issues
  that left the open list are read again by id; one completed or canceled is seen once (`closed_noted_at`), its
  badge reads «закрыта в Linear», and a task still in backlog or todo gets a system comment saying so. The task
  is never moved. A reopened issue clears the mark.
- **Writing back (not built).** The port would get `comment(issueId, body)` (mutation `commentCreate`) and
  perhaps `setState(issueId, stateId)`, called when a linked task reaches done, behind a plugin setting
  `syncLinearWriteBack` that is off by default. Not in this step: no write to Linear exists in code.

## Granola (next)

Meetings give work the owner promised aloud; nothing in a note says "this is a task for you". So the Granola
source needs a model pass over each new meeting's notes (and transcript where the summary is thin) that
extracts action items owned by the owner, with the meeting and the words it came from.

Granola does have a public REST API (docs.granola.ai, `https://public-api.granola.ai/v1`, bearer keys `grn_…`,
personal or workspace scope; `GET /v1/notes` with `created_after` and cursor paging, `GET /v1/notes/{id}`
with `?include=transcript`, `/transcript`, `POST /v1/notes/search`; only notes with an AI summary are listed;
about 5 requests a second). It was not called. Whether the owner's plan can issue a key is not known; the
Granola blog presents the API alongside enterprise features. With a key the plugin server could read notes
directly (`GRANOLA_API_KEY` in the same `sync.env`) but would still need a model; without one, the pass runs as an
agent thread with the Granola connector (MCP), started by the triage run like the analysts, which writes its
answer through a tool.

Either way the result lands in the same Inbox as a `sync_items` row with `source = granola`, `external_id` =
`<note id>#<n>` (stable per item), `url` the note's link, `remote_id` the note id, and `item`
`{title, description (what was promised, by whom, the quote), meetingTitle, meetingAt, attendees, dueHint}`.
The Inbox row shows a «Granola» badge and the meeting instead of a Linear state; accept and dismiss work as for
Linear (label `granola`). A note already read is not read again (`triage_marks`-style mark per note id).

## Alternatives

- Proposals in Needs you (ADR 0063): rejected, 50 issues would bury the owner's decisions.
- A lane with a new column role: lanes hold stages; suggestions have none, and a lane drawn for no stage would
  need special cases in grouping, drag and collapse.
- Creating backlog tasks for every issue at once: the owner wants to choose; the board would fill with work they
  may not do.
- Linear webhooks: need a public URL into the bb server; polling every 30 minutes is enough.

## Consequences

- One new migration (id 31, appended last); a branch that adds another must renumber.
- The plugin server reaches `api.linear.app` from its own machine; not verified on the live server.
- A Linear issue whose identifier changes (moved to another team) is a new item.
