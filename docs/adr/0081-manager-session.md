# ADR 0081: The manager session

## Status

Proposed

## Context

The owner wants one place in Gaffer to talk to a top-level agent that sees every task, can act on the board and can
change the plugin itself, instead of opening a separate bb thread each time. The outreach plugin has such a «Менеджер»
panel; Gaffer's runs on bb agent threads.

## Decision

- One persistent, visible bb thread «Gaffer · менеджер» (claude-code, claude-opus-5-5, permission mode auto, reasoning
  high, like the planner and the builders). Its id lives in plugin KV under `manager:thread`; it is started on the first
  open of the panel and reused. A thread deleted or archived elsewhere is replaced on the next open.
- Its working directory is the plugin's own source checkout: the `managerWorkdir` setting when set, else the directory of
  the plugin's install source (`bb plugin list`: `path:<dir>`). The thread belongs to the bb project whose source holds
  that directory, else to Personal. When it cannot start there it starts in Personal without a directory and the panel
  says so.
- Its first message (src/manager/prime.ts) says who it is, gives a snapshot of the board (counts per project and lane,
  what waits for the owner with the brief's recommendation, what runs, goals; at most 6000 characters), how to read more
  with `bb gaffer-bb`, and the rules for changing and deploying the plugin.
- «Новая сессия» archives the thread and starts a new one with a fresh snapshot; «Обновить контекст» sends a fresh
  snapshot into the same thread.
- The panel takes the right side in place of the task panel and embeds bb's ThreadChat; one right panel at a time.

## Consequences

The manager can change and redeploy the plugin; the prime prompt's rules (worktree, checks, no running engine step,
backup, deploy only on the owner's word, no push) are the guard, not a technical lock.
