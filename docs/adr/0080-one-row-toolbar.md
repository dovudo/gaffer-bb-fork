# ADR 0080: One-row toolbar

## Status

Proposed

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
- «⋯» holds the rare tools: «Найти незаконченное» (its progress line is the entry's second line, a toast says when a run
  ends), the last run's summary, «Правила», Projects, Setup, Settings and the notice sound.
- A load error is a red dot with a tooltip; a press fetches again. A new error other than «Gaffer did not answer» also
  shows once as a toast.
- The bottleneck banner of ADR 0061 is gone: the lane that holds the work up says in its header how long its cards wait
  («ждут в среднем 22 ч»), with the old sentence as its tooltip.
- The health strip and the reviewer notice of ADR 0076 are one thin line each, only while something is wrong; two or
  more fold into «N предупреждения». The Inbox is one thin line until opened.

## Consequences

The board starts right under one row. Rare tools take one more press. Setup and Settings are reached from «⋯».
