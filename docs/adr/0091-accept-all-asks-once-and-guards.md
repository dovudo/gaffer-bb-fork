# ADR 0090: «Принять все рекомендации» asks once, counts down, and never runs what cannot be taken back

## Status

Proposed. Branch `ui/accept`. Supersedes the panel of «Принять все рекомендации» in
[0074](0074-owner-attention.md) (ticks, option chips, «Изменить ▾»); the run path it describes stays.

## Context

The owner found the panel confusing: a checkbox, an option chip and «Изменить ▾» per task. He wants one press,
«Уверены?», «Да», and the recommendations applied, but nothing dumb or harmful done on his behalf.

## Decision

- **A short dialog.** The button opens a modal: «Применю N рекомендаций», «Уверены?…», one line per task it will
  run, `KEY — option → outcome` (cut, whole on hover), then «Да, применить» and «Отмена» (focused, so a stray Enter
  runs nothing). Escape cancels. No ticks and no other option: a task the owner wants answered differently is
  answered from its card.
- **The guard** (`guardOf`, `src/ui/accept-guard.ts`) leaves a task to the owner, listed under «Не трогаю —
  посмотри сам» with the reason and «Открыть задачу», when, first match wins: the card has no recommendation now
  (`None`) or could not be read (`Unread`); the brief says the task is stale (`Stale`, with its reason); only the
  task panel runs the option (`Open`); the budget stopped the task or it is a goal (`Budget`, `Goal`); the option
  merges, closes or cancels the task, stops an agent, reaches outside or destroys work (`Merge`, `Close`, `Stop`,
  `Outward`, `Destroy`, `src/ui/accept-harm.ts`); the card asks a second press for it (`Confirm`); it sends the
  agent a text (`commentNeeded`) the brief left empty (`Text`). With a text the brief wrote, it runs.
- **Harm by kind.** A stage action is judged by its effect id (`approve`, `adopt`, `markMerged`, `cancel`, `stop`,
  `revert`, `accept`, `epicDone`, and any id with merge, push, deploy, release, publish, cancel, close, done, stop,
  delete, drop, revert, reset…), the stage it leads to (`done`, `canceled`, `merging`) and a destructive tone. Only
  a Hermes option, which has no kind, is judged by the words of its label (Russian and English).
- **Safety on apply.** «Да» starts a 5-second countdown with «Отменить» (Escape and closing stop it too); nothing
  runs before it is out. Then the tasks run one after another through the card's path as in 0074, the head says
  «Применяю K из N…», and the run ends with «Применено A, не удалось F, пропущено S» (skipped = held), a refusal in
  plain Russian with «Повторить». Right before a briefed task runs, the dialog reads it again and runs nothing
  when its stage, question or recommended option changed since it opened.
- With nothing to run the dialog says so and offers only «Закрыть».

## Consequences

- A rework whose brief left the agent's text empty is no longer sent as «label: outcome»; the owner writes it.
- Keyword lists err on the side of holding: a harmless option named like a harmful one is left to the owner.
- One more `task` read per briefed task at run time.
