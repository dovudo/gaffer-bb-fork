# ADR 0090: Calm one-row toolbar

## Status

Proposed. Amends the toolbar contents of [ADR 0080](0080-one-row-toolbar.md); its other decisions stand.

## Context

The one-row toolbar of ADR 0080 grew to about twelve controls (three counters, «Сводка», «Найти незаконченное» with
its progress line) and wrapped. The owner could not find Settings: it sat under «⋯» and was disabled on
«Все проекты».

## Decision

- Left: the view switch as icon buttons (Board, List, Activity; English names as tooltip and label, the shown view
  also names itself), the project picker, the filter box folded to a search icon, «Фильтры». The order lives in
  `VIEW_ORDER` (`src/ui/toolbar-row.ts`) and each view needs its icon in `app/page/view-toggle.tsx`: a Focus view
  goes first there later.
- The filter box opens on a click on the icon and on «/», and stays open while it has text (`searchExpanded`).
- Right: one amber chip «Ждут меня: N» (needs you + review + questions, `waitingTotal`); a press opens the three
  filters with their own counts. Then «New task» (primary), a gear «Settings», «⋯», the manager's button, the
  error dot.
- The gear is always there. On a project's board it opens and closes that project's Settings; on «Все проекты» it
  lists the projects and a pick goes to that project with Settings open; with no project yet it is off.
- «⋯» holds «Найти незаконченное» (its progress line under it while a run goes, a pulsing dot on «⋯», the toast when
  it ends), the last run's summary, «Сводка», «Правила», Projects, Setup and the notice sound. Settings left it.

## Consequences

The toolbar fits one row at 1280 px with the manager's button: about 880 px of controls with the search folded,
about 1 160 px with the search open and every filter on. The counters, «Сводка» and «Найти незаконченное» take
one more press; Settings takes one press from anywhere.
