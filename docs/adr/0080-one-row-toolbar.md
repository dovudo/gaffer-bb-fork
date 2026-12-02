# ADR 0080: One-row toolbar

## Status

Proposed. The toolbar contents are amended by [ADR 0090](0090-calm-one-row-toolbar.md).

## Context

The Gaffer page grew three toolbar rows, an error line, the bottleneck banner, the health strip and the reviewer
notice above the board. At 1440×900 the board started about 200 px down. The owner asked for a calmer, native
header.

## Decision

- One toolbar row (it wraps only on a narrow screen). Left: List/Board/Activity, the project picker, the filter box,
  «Фильтры» (Priority, Label, Hide done/canceled, with a count while any is on). Right: «Needs you: N», «Questions: N»
  only while there are any, «New task» (primary), «Сводка», a «⋯» menu, the manager's button and an error dot.
- The project picker replaces the project chips of ADR 0058: on «Все проекты» a press on a project narrows the board
  (several at once), «↗» opens its own board; on a project's board a press switches project.
- «Найти незаконченное» is a button on the toolbar (branch `feat/review-lane`, phase E: the owner wants it at hand); its
  progress line shows beside it while a run goes (on a wide screen), the last run's line is its tooltip, a toast says
  when a run ends. «⋯» holds the rest: the last run's summary, «Правила», Projects, Setup, Settings and the notice sound.
- Every toolbar control has one box (phase E, `CONTROL_BOX` in `app/shared/button.tsx`): height 28 px, `rounded-md`, a
  border, no shadow; the counters use it too (`pillClass`), and «⋯» on the toolbar is a default button, not a ghost.
- A load error is a red dot with a tooltip; a press fetches again. A new error other than «Gaffer did not answer» also
  shows once as a toast.
- The bottleneck banner of ADR 0061 is gone: the lane that holds the work up says in its header how long its cards wait,
  with the old sentence as its tooltip. A lane header shows one figure only (phase E, `laneFigure`): there the wait in
  amber («avg 22 h»), elsewhere the lane's usual time; the title never wraps.
- The health strip and the reviewer notice of ADR 0076 are one thin line each, only while something is wrong; two or
  more fold into «N предупреждения»; a notice with no words is not drawn. The Inbox is one thin line until opened, with
  the toolbar's padding and a default «Синхронизировать» button.

## Consequences

The board starts right under one row. Rare tools take one more press. Setup and Settings are reached from «⋯».
