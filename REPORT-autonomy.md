# REPORT autonomy (feat/autonomy)

## Done
1. Builder autonomy rules. Project setting `autonomy` (`strict` default, `off`), `settings set --autonomy`. Rules reach builder threads (build/rework/rebuild/no-git) in two ways: seed-prompt section and `bb.agents.configure` (SDK API exists) keyed on plugin metadata `role=builder` set at `threads.spawn` (`pluginMetadata`). Reference threads, reviewer, investigator get none. Files: `src/settings/*`, `src/prompt/{autonomy,seed,steer}.ts`, `src/effects/{spawn,build}.ts`, `src/threads/*`, `src/autonomy/configure.ts`, `src/server/autonomy.ts`.
2. Ask channel. Blocks `ask`/`answer`, `bb gaffer-bb ask <KEY> --question` (builder thread of that task only), answer = action `answer` ("Ответить и продолжить", needsComment like rework; board Flow actions or `action KEY answer --comment`). Same live thread is steered; new thread only if old is dead. Files: `src/effects/{ask,answer}.ts`, `src/cli/ask.ts`, `src/autonomy/ask.ts`, `src/engine/action-kind.ts`.
3. Safety net: `interaction.pending` event plus sweep (first pass and every 20th) -> `ask` with reason "Агент ждёт ответа в треде: <text>". `src/autonomy/{interaction,interaction-text,sweep}.ts`.
4. Push: `src/notify/*`, observer hook in projection (`Engine.observer`), marks table in plugin DB (`CREATE IF NOT EXISTS`, no shared migration), 60 s window, summary, retry x3, plugin setting `notify`. API: `bb.sdk.plugins.callRpc(push-notifications, notifications.send)`. Stage list: `NOTIFY_STAGES` (includes `pr_open`, `plan_review`).
ADR: `docs/adr/0042-agent-autonomy-and-attention.md` (index row in docs/adr/README.md NOT added: coordinator owns it; number may clash with sibling branches).
Flows: `flows-proposed/{claude-sol,ops}.flow.json` add `ask` (build stage) and `answer` (needs_human). Without them `ask` is refused and the safety net only logs. KANBAN_SPEC unchanged on purpose (no board button).

## Tests
- `npx --no-install vitest run src test/sim` : 221 files, 1259 tests pass (no Postgres tests run). tsc (both configs) and biome clean.
- Sim `test/sim/autonomy.sim.test.ts` (30 tests; world in `autonomy-world.ts`). Scenarios (input -> expected, all as actual):
  review entry -> 1 push after 60 s, none before; restart/replay -> no duplicate; first pass baseline -> nothing; needs_human -> reason in title; 3 tasks in 60 s -> 1 summary; notify=off -> none, none when switched on later; notify=all -> done announced; re-entry -> new push; left stage in window -> none; send fails -> warn logged, task unaffected, retried; 3 failures -> give up; ask -> needs_human + comment + push -> answer -> building, same thread steered, 1 spawn; second click on answer -> refused, 1 comment; answer without text refused; dead thread -> new thread with answer; ask from foreign/helper/reference/no thread, blank, unknown key -> refused, nothing written; ask outside building -> refused, no leftover; pending interaction of builder -> needs_human + push; twice -> once; reference/helper/foreign thread -> nothing; outside building -> nothing; autonomy off -> nothing; sweep finds missed wait once; rules in prompt+metadata (strict), none for off, none for investigator; idle during ask effect -> no `built`; CLI ask + interaction at once -> one question; flow without ask -> refused.
- Unit: effects ask/answer, action-kind, steer texts (old wording unchanged), configure, interaction-text, sweep, notify stages/message/bb send, projection observer, flows-proposed parse, settings CLI.
- Mutations (28 run + 1): killed: window, baseline, send-failure swallow, max attempts, thread-attached, builder-only (ask and interaction), queued question, autonomy-off, sweep once, strict-only rules, builder-only rules, answer steer, answer NeedsComment, answer goto, configure strict/key shape, default strict, stage list, reason text, restart dedup, observer-error guard (added test). Surviving (redundant defences, equivalent behaviour): notify-off pending mark (flush also filters by mode), drop-when-left-stage (record() already idles the mark), ask reference-thread check (isBuilderOf also refuses), interaction reference/building-only checks (builder and gate refuse), clear-question-on-refusal (needs a core refusal after prepare; untested).

## Not verified
Real bb: `configure` actually applied, `interaction.pending` payload shape, `notifications.send` delivery, `registerAutonomy` (SDK testing harness needs missing `cron-parser`). No plugin build/reload done.

## Decisions for a human
- Push has no deep link API: link is text in body (`/plugins/gaffer-bb/task/KEY`), `threadId` not passed.
- 60 s delay even for a single notification.
- `autonomy: off` also disables the safety net.
- Board settings form lacks `autonomy` (CLI only).
- Answering inside the thread leaves task in needs_human until "Ответить и продолжить"/retry.
- DECISIONS.md gets committed into the task branch.

## Merge conflict hot spots
`src/server/index.ts` and `src/server/imports.ts` (single `settings.define`), `src/engine/{projection,types,plugin}.ts`, `src/blocks/{types,stage-keys,catalogue-simple}.ts`, `test/fixtures/stage-keys.ts`, `src/effects/{params,types,index}.ts`, `src/settings/*` (new field; tests with full Settings objects), `src/threads/*` (Threads.waiting, SpawnInput.metadata; fakes), `src/lifecycle/*`, `src/prompt/steer.ts`, `vitest.config.ts` (identical to pr branch), README/FORK.md.
