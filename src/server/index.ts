import path from "node:path";
import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { createSweep, escalateWaiting } from "../autonomy/index.js";
import { BACKLOG_REVIEW_SETTINGS } from "../backlog-review/index.js";
import {
	boardHandlers,
	boardMark,
	boardRealtime,
	gatherBrief,
	ownerAsk,
	registerBoard,
	rulePort,
	taskAsk,
} from "../board/index.js";
import type { BoardPorts } from "../board/types.js";
import { registerCli } from "../cli/index.js";
import { getRuntime, pluginPlace } from "../core/index.js";
import { abortableSleep } from "../detached/index.js";
import {
	createDigest,
	DIGEST_SETTINGS,
	digestReads,
	digestTimeOf,
} from "../digest/index.js";
import {
	countedHostCall,
	createLinkLog,
	engineHealth,
} from "../engine-health/index.js";
import { bindGit, realExec } from "../git/index.js";
import {
	HERMES_SETTINGS,
	hermesOn,
	hermesReviewEnabled,
} from "../hermes/index.js";
import { IMPORT_SETTINGS } from "../import/settings.js";
import { lifecycleHandlers } from "../lifecycle/index.js";
import { createMachineLocks } from "../machine-lock/index.js";
import {
	MACHINE_SETTINGS,
	machineStatus,
	machineWaitLimitMs,
} from "../machines/index.js";
import { MANAGER_SETTINGS } from "../manager/index.js";
import {
	bbSend,
	createNotifier,
	modeOf,
	NOTIFY_SETTINGS,
	NotifyMode,
	remindHoursOf,
} from "../notify/index.js";
import { digestQuestions } from "../owner-questions/index.js";
import { PR_WATCH_SETTINGS, prWatchConfig } from "../pr/index.js";
import { QUEUE_SETTINGS, queueConfig } from "../queue/index.js";
import { hostContract } from "../remote/contract.js";
import { type HostCall, remoteMachines } from "../remote/index.js";
import { createReviewerHealth } from "../reviewer-health/index.js";
import { registerRpc } from "../rpc/index.js";
import { createRuleApplier } from "../rules/index.js";
import { createStore, migrations } from "../store/index.js";
import { SYNC_SETTINGS } from "../sync/index.js";
import { bbThreads } from "../threads/index.js";
import { bbThreadTokens } from "../threads/tokens.js";
import { createTidy } from "../tidy/index.js";
import {
	createWatchdog,
	WATCHDOG_SETTINGS,
	watchdogConfig,
} from "../watchdog/index.js";
import { registerAutonomy } from "./autonomy.js";
import { backlogReviewWiring } from "./backlog-review.js";
import { bbProjectsOf } from "./bb-projects.js";
import { brieferWiring } from "./briefer.js";
import { engineHost } from "./engine-host.js";
import { engineRef } from "./engine-ref.js";
import { evaluatorWiring } from "./evaluator.js";
import { registerEvents } from "./events.js";
import { focusSource } from "./focus-source.js";
import { hermesWiring } from "./hermes.js";
import { intakeWiring } from "./intake.js";
import { managerWiring } from "./manager.js";
import { pluginObserver } from "./observer.js";
import { plannerWiring } from "./planner.js";
import { healthOf } from "./project-health.js";
import { PASS_INTERVAL_MS, registerService } from "./service.js";
import { sourceHostsOf, sourcePathOf } from "./source-path.js";
import { syncWiring } from "./sync.js";
import { triageWiring } from "./triage.js";

const sleepFor = (ms: number) =>
	new Promise<void>((resolve) => setTimeout(resolve, ms));

export const setupPlugin = (bb: BbPluginApi) => {
	const db = bb.storage.database();
	bb.storage.migrate(db, migrations);

	const store = createStore(db);
	const threads = bbThreads(bb);
	const { ref, current } = engineRef();
	// Gaffer's host entry (host.ts) on the machine of a project that lives elsewhere.
	const client = bb.hosts.experimental_client({ contract: hostContract });
	// Lost host calls per machine over the last hour, for the health strip (ADR 0076).
	const links = createLinkLog(Date.now);
	const rawHostCall: HostCall = {
		run: (input, options) => client.call("run", input, options),
		exists: async (path, hostId) =>
			(await client.call("exists", { path }, { hostId, timeoutMs: 30_000 }))
				.exists,
	};
	const hostCall = countedHostCall(rawHostCall, links);
	const machines = remoteMachines(hostCall);
	const localGit = bindGit(realExec);
	const warn = (message: string) => bb.log.warn(message);
	// One handle for all plugin settings: the import models, `notify` and the PR self-check.
	const settings = bb.settings.define({
		...IMPORT_SETTINGS,
		...NOTIFY_SETTINGS,
		...PR_WATCH_SETTINGS,
		...QUEUE_SETTINGS,
		...SYNC_SETTINGS,
		...DIGEST_SETTINGS,
		...BACKLOG_REVIEW_SETTINGS,
		...MANAGER_SETTINGS,
		...WATCHDOG_SETTINGS,
		...MACHINE_SETTINGS,
		...HERMES_SETTINGS,
	});
	const health = healthOf(bb, store);
	// Checks and installs run one at a time per machine (ADR 0088); the board shows who waits for whom.
	const locks = createMachineLocks();
	const notifier = createNotifier({
		db,
		send: bbSend(bb.sdk.plugins),
		mode: async () => modeOf((await settings.get()).notify),
		now: Date.now,
		warn,
		// The owner's unanswered non-blocking questions go out as one digest (ADR 0057).
		questions: () => digestQuestions(store),
		// The push says what is asked and what the brief recommends (ADR 0074).
		ask: ownerAsk(store),
		remindAfterHours: async () =>
			remindHoursOf((await settings.get()).remindAfterHours),
		// Tasks the check before Review sent back, from the second return on (ADR 0083).
		returns: {
			list: () => store.listReviewReturns(),
			pushed: (taskIds, at) => store.markReviewReturnsPushed(taskIds, at),
		},
	});
	// «Сводка» (ADR 0074): the panel's view and the daily push; the push rides the projection pass.
	const digest = createDigest({
		reads: digestReads(db),
		kv: bb.storage.kv,
		ask: (taskId) => taskAsk(boardPorts, taskId),
		send: bbSend(bb.sdk.plugins),
		now: Date.now,
		schedule: async () => {
			const values = await settings.get();

			return {
				time: digestTimeOf(values.digestTime),
				push: modeOf(values.notify) !== NotifyMode.Off,
			};
		},
		warn,
	});
	// The same handlers as bb's thread events (events.ts), for the sweep's recovered idle events.
	const lifecycle = lifecycleHandlers({
		store,
		agents: { tokens: bbThreadTokens(bb), output: threads.output },
		publish: (channel, payload) => bb.realtime.publish(channel, payload),
		engine: current,
		warn,
	});
	const sweep = createSweep({
		threads,
		escalate: (threadId, text) =>
			escalateWaiting({ store, engine: current, warn }, threadId, text),
		finished: (threadId) => lifecycle.idle(threadId),
		overRound: (threadId) => lifecycle.round(threadId),
		warn,
	});
	const plans = plannerWiring(bb, store);
	evaluatorWiring(bb, store);
	// The briefer reads a task the way the panel does, so it gathers through the board's ports (set up below).
	const briefer = brieferWiring(bb, store, {
		threads,
		gather: (taskId) => gatherBrief(boardPorts, taskId),
		now: Date.now,
		warn,
	});
	// Hermes cards mirrored into Gaffer (ADR 0071); the sync runs on the projection pass.
	const hermes = hermesWiring(store, current, () => boardPorts, warn);
	const hermesEnabled = async () =>
		hermesReviewEnabled(
			(await settings.get()).hermesReview,
			() => store.listHermes().length > 0 || hermesOn(store),
		);
	// Sync boards (ADR 0073): Linear issues offered in the Inbox; the background tick rides the projection pass
	// (at most every 30 minutes, never awaited, so it never holds the pass up).
	const sync = syncWiring(bb, store, () => boardPorts, settings, warn);
	// The weekly backlog review (ADR 0079): ticked by the projection pass, never awaited.
	const backlogReview = backlogReviewWiring(
		bb,
		store,
		threads,
		() => boardPorts,
		settings,
		warn,
	);
	const hostNames = async () =>
		new Map(
			(await bb.sdk.hosts.list()).map((item) => [item.id, item.name] as const),
		);
	// Reviewers that are down (ADR 0076): held back by the reviews, shown on the board, pushed twice.
	const reviewers = createReviewerHealth({
		kv: bb.storage.kv,
		threads,
		send: bbSend(bb.sdk.plugins),
		pushOn: async () =>
			modeOf((await settings.get()).notify) !== NotifyMode.Off,
		hostNames,
		clock: { now: Date.now, sleep: sleepFor },
		warn,
	});
	const engine = engineHost(
		bb,
		store,
		threads,
		hostCall,
		pluginObserver({
			notifier,
			sweep,
			briefer,
			unbriefed: hermes.isHermesTask,
			tidy: createTidy({ store, threads, now: Date.now, warn }),
			// Running tasks that hang get one nudge, then go to a person (ADR 0086).
			watchdog: createWatchdog({
				engine: current,
				store,
				threads,
				ended: (threadId) => lifecycle.failed(threadId),
				config: async () => watchdogConfig(await settings.get()),
				now: Date.now,
				warn,
			}),
			digest,
			// Owner rules (ADR 0077): the card's own handlers, said to be by Gaffer; the ports are set up below.
			rules: createRuleApplier({
				store,
				port: {
					stop: (taskId) => rulePort(boardPorts).stop(taskId),
					run: (taskId, option) => rulePort(boardPorts).run(taskId, option),
				},
				now: Date.now,
				changed: () => realtime.changed(),
				warn,
			}),
			warn,
		}),
		plans,
		{ config: async () => prWatchConfig(await settings.get()) },
		{
			config: async () => queueConfig(await settings.get()),
			health: (project) => health.of(project),
		},
		async (pass) => {
			sync.tick();
			backlogReview.tick();
			reviewers.tick();
			if (await hermesEnabled()) {
				await hermes.watch(pass);
			}
		},
		reviewers.port,
		// bb's machines for the waits on a lost link (ADR 0087).
		machineStatus({
			list: () => bb.sdk.hosts.list(),
			now: Date.now,
			waitLimitMs: async () => machineWaitLimitMs(await settings.get()),
		}),
		locks,
		// Checks survive a dropped link (ADR 0089): polled every 5 s, a lost link reported after 10 minutes.
		{
			on: async () => (await settings.get()).detachedChecks !== false,
			sleep: abortableSleep,
			pollMs: 5_000,
			patienceMs: 10 * 60_000,
		},
	);
	const publish = (channel: string, payload: unknown) =>
		bb.realtime.publish(channel, payload);
	const realtime = boardRealtime({
		mark: () => boardMark(db),
		publish,
		warn,
		intervalMs: PASS_INTERVAL_MS,
	});

	const machineOf = (projectId: string) => {
		try {
			return store.getSettings(projectId).machineId;
		} catch {
			return null;
		}
	};
	const healthNow = () =>
		engineHealth({
			runtime: getRuntime,
			engine: current,
			projects: () => store.listProjects(),
			machineOf,
			links,
			hostNames,
			warn,
		});

	registerRpc(bb, current);
	const boardPorts: BoardPorts = {
		store,
		engine: current,
		threads,
		git: localGit,
		gitFor: (projectId) => {
			const machine = store.getSettings(projectId).machineId;

			return machine ? machines.git(machine) : localGit;
		},
		changed: realtime.changed,
		settled: realtime.settled,
		sleep: sleepFor,
		locks,
		warn,
		sourcePath: sourcePathOf(bb),
		sourceHosts: sourceHostsOf(bb),
		bbProjects: bbProjectsOf(bb),
		health,
		queueLimits: async () => queueConfig(await settings.get()),
		hermes,
		sync,
		digest,
		backlogReview,
		reviewers,
		engineHealth: healthNow,
		hostNames,
	};

	boardPorts.triage = triageWiring(
		bb,
		store,
		threads,
		boardPorts,
		path.join(path.dirname(db.name), "import-analyst"),
		settings,
		bbSend(bb.sdk.plugins),
		hermes.triage,
		hermesEnabled,
		sync.triage,
	);
	boardPorts.intake = intakeWiring(bb, store, threads, boardPorts);
	// The owner's manager session (ADR 0081): one visible thread with the board's context.
	boardPorts.manager = managerWiring(
		bb,
		threads,
		() => boardPorts,
		async () => (await settings.get()).managerWorkdir ?? "",
		warn,
	);
	void boardPorts.intake
		.sweep()
		.catch((error: unknown) => warn(`intake sweep: ${String(error)}`));
	registerBoard(bb, boardPorts);
	registerCli(bb, {
		store,
		engine: current,
		threads,
		health,
		engineHealth: healthNow,
		// queue, decide, steer: the Focus view's reads and writes over the board's handlers (ADR 0094).
		focus: focusSource(boardHandlers(boardPorts), store),
		machine: {
			sourcePath: sourcePathOf(bb),
			sourceHosts: sourceHostsOf(bb),
			check: async (hostId, { repoPath, worktreeRoot }) => {
				try {
					const ping = await client.call("ping", {}, { hostId });
					const there = (path: string) => hostCall.exists(path, hostId);

					return {
						ping,
						error: null,
						repoPath,
						repoExists: repoPath ? await there(repoPath) : false,
						worktreeRootExists: await there(worktreeRoot),
					};
				} catch (error) {
					return {
						ping: null,
						error: error instanceof Error ? error.message : String(error),
						repoPath,
						repoExists: false,
						worktreeRootExists: false,
					};
				}
			},
		},
	});
	registerEvents(bb, store, current);
	registerAutonomy(bb.agents);
	registerService(bb, {
		...engine,
		place: pluginPlace(db.name),
		onEngine: (next) => {
			ref.engine = next;
		},
		watchBoard: realtime.run,
	});
};
