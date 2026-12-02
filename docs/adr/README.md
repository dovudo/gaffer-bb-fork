# ADRs

Format and rules: `AGENTS.md`, section ADR Rules.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-use-architecture-decision-records.md) | Use Architecture Decision Records | Accepted |
| [0002](0002-toolchain.md) | Toolchain | Accepted; check extended by [0036](0036-build-in-check.md) |
| [0003](0003-coverage.md) | Coverage | Proposed |
| [0004](0004-gaffer-bb-is-a-bb-plugin.md) | gaffer-bb is a bb plugin | Accepted; build in check per [0036](0036-build-in-check.md) |
| [0005](0005-gaffer-core-and-postgres-loaded-at-run-time.md) | Gaffer core and Postgres loaded at run time | Accepted |
| [0006](0006-own-task-store.md) | Own task store | Accepted |
| [0007](0007-stages-and-effects.md) | Stages and effects | Accepted; closed flow superseded by [0015](0015-flow-spec.md); dispatch by pinned version per [0017](0017-dynamic-registration-by-pinned-version.md) |
| [0008](0008-git-pipeline.md) | Git pipeline | Accepted; settings superseded by [0013](0013-project-settings-stored-as-data.md) |
| [0009](0009-agent-threads.md) | Agent threads | Accepted; fixed `built` completion superseded by [0020](0020-build-completion-from-the-pinned-spec.md) |
| [0010](0010-board-rpc-keeps-the-old-gaffer-contract.md) | Board RPC keeps the old gaffer contract | Accepted; columns and move rules superseded by [0022](0022-board-layout-from-the-active-spec.md)/[0023](0023-moves-from-the-pinned-spec.md); methods extended by [0022](0022-board-layout-from-the-active-spec.md)/[0025](0025-checked-spec-action-calls.md)/[0026](0026-setup-view-and-setup-rpcs.md)/[0027](0027-flow-drafts-from-an-agent-thread.md)/[0028](0028-settings-over-board-rpc.md) |
| [0011](0011-cli.md) | CLI | Accepted; commands extended by [0030](0030-flow-cli-commands.md); skill rule, `action`'s `callEffect` and, for `action --comment`, the thread comment kind partly superseded by [0037](0037-cli-operates-custom-flows.md) |
| [0012](0012-browser-safe-board-entry.md) | Browser-safe board entry | Accepted; exports extended by [0022](0022-board-layout-from-the-active-spec.md), [0027](0027-flow-drafts-from-an-agent-thread.md) |
| [0013](0013-project-settings-stored-as-data.md) | Project settings stored as data | Proposed; extended by [0028](0028-settings-over-board-rpc.md) |
| [0014](0014-effect-building-blocks.md) | Effect building blocks | Proposed; extended by [0033](0033-custom-effects-as-code.md) |
| [0015](0015-flow-spec.md) | Flow spec | Proposed; extended by [0033](0033-custom-effects-as-code.md) |
| [0016](0016-flow-versions-and-task-pins.md) | Flow versions and task pins | Proposed |
| [0017](0017-dynamic-registration-by-pinned-version.md) | Dynamic registration by pinned version | Proposed |
| [0018](0018-fenced-effect-calls.md) | Fenced effect calls | Proposed |
| [0019](0019-keyed-in-process-serializer.md) | Keyed in-process serializer | Proposed |
| [0020](0020-build-completion-from-the-pinned-spec.md) | Build completion from the pinned spec | Proposed |
| [0021](0021-applying-a-flow-version.md) | Applying a flow version | Proposed; extended by [0029](0029-expected-latest-guard-on-flow-apply.md) |
| [0022](0022-board-layout-from-the-active-spec.md) | Board layout from the active spec | Proposed |
| [0023](0023-moves-from-the-pinned-spec.md) | Moves from the pinned spec | Proposed |
| [0024](0024-spec-actions-on-the-board.md) | Spec actions on the board | Proposed |
| [0025](0025-checked-spec-action-calls.md) | Checked spec action calls | Proposed |
| [0026](0026-setup-view-and-setup-rpcs.md) | Setup view and setup RPCs | Proposed |
| [0027](0027-flow-drafts-from-an-agent-thread.md) | Flow drafts from an agent thread | Proposed |
| [0028](0028-settings-over-board-rpc.md) | Settings over board RPC | Proposed |
| [0029](0029-expected-latest-guard-on-flow-apply.md) | Expected-latest guard on flow apply | Proposed |
| [0030](0030-flow-cli-commands.md) | Flow CLI commands | Proposed; skill rule, move/action open question and, for `action --comment`, the no-`changed()` rule superseded by [0037](0037-cli-operates-custom-flows.md) |
| [0031](0031-flow-migrate-command.md) | Flow migrate command | Proposed |
| [0032](0032-flow-rollback-as-new-version.md) | Flow rollback as a new version | Proposed |
| [0033](0033-custom-effects-as-code.md) | Custom effects as code | Proposed |
| [0034](0034-script-runner-in-a-child-process.md) | Script runner in a child process | Proposed |
| [0035](0035-custom-step-resume.md) | Custom step resume | Proposed |
| [0036](0036-build-in-check.md) | Build in check | Proposed |
| [0037](0037-cli-operates-custom-flows.md) | CLI operates custom flows | Proposed |
| [0038](0038-all-projects-tracker.md) | Virtual "all projects" tracker | Proposed |
| [0039](0039-built-in-ai-review.md) | Built-in AI review block | Proposed |
| [0040](0040-projects-on-another-machine.md) | Projects on another machine | Proposed |
| [0041](0041-import-unfinished-threads.md) | Import unfinished threads | Proposed |
| [0042](0042-pull-request-delivery-and-auto-approve.md) | Pull request delivery and auto-approve | Proposed |
| [0043](0043-fallback-reviewer-and-stage-presets.md) | Fallback reviewer and stage presets | Proposed |
| [0044](0044-token-accounting-and-budget.md) | Token accounting and task budget | Proposed |
| [0045](0045-agent-autonomy-and-attention.md) | Agent autonomy, the ask channel and push notifications | Proposed |
| [0046](0046-goal-to-plan.md) | Goal to plan to confirmed tasks | Proposed |
| [0047](0047-task-dependencies.md) | Task dependencies are an engine rule | Proposed |
| [0048](0048-exits-pr-watch-stage-roles.md) | Exits from every working stage, the PR self-check, stage roles from the spec | Proposed |
| [0049](0049-project-link.md) | Project link and the machine guard | Proposed |
| [0050](0050-task-contract.md) | Task contract: definition of done | Proposed |
| [0051](0051-intake-interview.md) | Intake interview window | Proposed |
| [0052](0052-evaluator-loop-and-drift.md) | Evaluator loop and drift guard | Proposed |
| [0053](0053-waiting.md) | Waiting stage and the waker | Proposed |
| [0054](0054-cycle-view.md) | Cycle view in the task panel | Proposed |
| [0055](0055-project-runbook.md) | Project runbook | Proposed |
| [0056](0056-gates.md) | Gates and the human check mode | Proposed |
| [0057](0057-owner-questions.md) | Owner question queue | Proposed |
| [0058](0058-project-management.md) | Project management: health, archive, rename, delete, create | Proposed |
| [0059](0059-queue-and-wip-limit.md) | The queue starts tasks by itself, within a WIP limit | Proposed |
| [0060](0060-board-lanes.md) | Board lanes: few canonical columns, one Needs you lane | Proposed |
| [0061](0061-flow-metrics.md) | Flow metrics and the bottleneck hint | Proposed |
| [0062](0062-problem-solving-methods.md) | Problem-solving methods: Kepner-Tregoe, TRIZ, IDEF0 | Proposed |
| [0063](0063-one-click-triage.md) | One-click triage that ends in proposals in Needs you | Proposed; Hermes half and Russian header line per [0071](0071-hermes-in-gaffer.md) |
| [0064](0064-evaluation-design-thinking.md) | Evaluation design thinking in the interview and the planner | Proposed |
| [0065](0065-released-dependents-join-the-queue.md) | Tasks released by their dependencies join the queue | Proposed |
| [0066](0066-merge-conflicts-resolve-themselves.md) | A merge conflict goes back to the builder by itself, twice | Proposed |
| [0067](0067-decision-card.md) | The decision card of a task under Needs you | Proposed |
| [0068](0068-owner-question-options.md) | Options, a recommendation and context on owner questions | Proposed |
| [0069](0069-owner-brief.md) | A separate briefer writes the decision card for the owner | Proposed |
| [0070](0070-raise-the-budget-and-continue.md) | Raise the budget and continue | Proposed |
| [0071](0071-hermes-in-gaffer.md) | Hermes review cards mirrored into Gaffer | Proposed |
| [0072](0072-tidy-agent-threads.md) | Gaffer keeps bb's sidebar to the work in progress: hidden service threads, closed tasks' threads archived | Proposed |
| [0073](0073-sync-boards-linear-inbox.md) | Sync boards: Linear issues offered in an Inbox | Proposed |
| [0074](0074-owner-attention.md) | A push that asks, accept all recommendations, a daily digest, reminders of long waits | Proposed; accept-all panel superseded by [0091](0091-accept-all-asks-once-and-guards.md) |
| [0075](0075-a-pull-request-per-goal.md) | A branch and a pull request per goal | Proposed |
| [0076](0076-owner-sees-what-is-wrong.md) | The owner sees what is wrong: a reviewer that is down, engine and link health, spend per goal | Proposed |
| [0077](0077-owner-rules.md) | Owner rules: "do not ask me about this again" | Proposed |
| [0078](0078-same-files-not-side-by-side.md) | Tasks of one goal that change the same files do not run side by side | Proposed |
| [0079](0079-weekly-backlog-review.md) | A weekly look at the backlog for stale tasks | Proposed |
| [0080](0080-one-row-toolbar.md) | One-row toolbar: project picker, «Фильтры», «⋯», error dot, bottleneck in its lane | Proposed |
| [0081](0081-manager-session.md) | The manager session: one bb thread with the board's context that can change the plugin | Proposed |
| [0082](0082-review-lane.md) | Review lane: finished results apart from tasks that are stuck | Proposed |
| [0083](0083-check-before-review.md) | The check before Review: a task enters Review only clean, else back to work with a notice | Proposed |
| [0084](0084-decision-packet.md) | The decision packet of a Review task: how to check by hand, a grounded recommendation | Proposed |
| [0086](0086-stuck-task-watchdog.md) | A watchdog for running tasks that hang: one nudge, then a person | Proposed |
| [0087](0087-a-lost-link-waits-for-the-machine.md) | A lost link waits for the machine instead of going to the owner | Proposed |
| [0088](0088-heavy-steps-one-at-a-time-per-machine.md) | Heavy steps run one at a time per machine; a retry takes a slot | Proposed |
| [0089](0089-checks-run-detached-on-the-machine.md) | Checks run detached on the machine and are polled | Proposed |
| [0090](0090-calm-one-row-toolbar.md) | Calm one-row toolbar: view icons, folded search, «Ждут меня», Settings gear, rare tools in «⋯» | Proposed |
| [0091](0091-accept-all-asks-once-and-guards.md) | «Принять все рекомендации» asks once, counts down, and never runs what cannot be taken back | Proposed |
| [0092](0092-per-task-model-and-machine.md) | A task's own model from the New task window; its own machine waits (disabled, with the reason) | Proposed |
| [0093](0093-focus-view.md) | Focus view: one calm monitor of decisions, start questions and running agents; the default for a bare route | Proposed |
| [0094](0094-focus-queue-cli.md) | The Focus queue as a CLI contract (`queue`, `decide`, `steer`), guarded in the server; one card assembly for the page and the server | Proposed |
| [0095](0095-optional-integrations-on-new-installs.md) | Optional Hermes review and installation-specific Linear mappings | Proposed |
