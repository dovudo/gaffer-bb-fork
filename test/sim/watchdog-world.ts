import { createSweep, escalateWaiting } from "../../src/autonomy/index.js";
import {
	createProjection,
	ensureCoreTask,
	type Observer,
} from "../../src/engine/index.js";
import { lifecycleHandlers } from "../../src/lifecycle/index.js";
import {
	createNotifier,
	type Message,
	NotifyMode,
} from "../../src/notify/index.js";
import { pluginObserver } from "../../src/server/observer.js";
import type { FlowSpec } from "../../src/spec/index.js";
import { CommentKind } from "../../src/store/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { createWatchdog, watchdogConfig } from "../../src/watchdog/index.js";
import { fakeSettings } from "../fakes/ports.js";
import { runPending } from "../fakes/run-pending.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, liveCore } from "../fakes/versioned-tasks.js";
import { AUTONOMY_SPEC } from "./autonomy-world.js";

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

type Options = {
	spec?: FlowSpec;
	stuckAfterHours?: number;
	stuckCheckMinutes?: number;
};

// The watchdog's world (ADR 0086): a versioned engine over fake threads, the projection with the plugin's
// observer (notifier, sweep, watchdog) and lifecycle handlers, all on one fake clock; a restart builds a new
// observer and watchdog over the same database and core, as a plugin reload does.
export const watchdogWorld = (options: Options = {}) => {
	const db = openDatabase();
	const setup = openStore(db);
	setup.createProject({ prefix: "ABC", name: "Demo", bbProjectId: "bb-1" });
	setup.savePreset({
		name: "haiku-demo",
		providerId: "claude",
		modelId: "haiku",
		reasoningLevel: "low",
		permissionMode: "auto",
		environmentKind: "project-default",
		instructions: "",
	});
	const agents = fakeThreads();
	const test = createVersionedEngine({
		db,
		ports: { agents: agents.threads, settings: () => fakeSettings },
	});
	addVersion(test, options.spec ?? AUTONOMY_SPEC);

	const state = { now: 1_000_000, sendFails: false };
	const pushed: Message[] = [];
	const warns: string[] = [];
	const warn = (message: string) => warns.push(message);
	const now = () => state.now;

	test.engine.now = now;
	test.engine.wake = { now };

	const handlers = lifecycleHandlers({
		store: test.store,
		engine: () => test.engine,
		warn,
	});
	const threads = {
		...agents.threads,
		send: async (threadId: string, text: string) => {
			if (state.sendFails) {
				throw new Error("bb is not answering");
			}

			await agents.threads.send(threadId, text);
		},
	};

	const boot = () => {
		const notifier = createNotifier({
			db,
			send: async (message) => {
				pushed.push(message);
			},
			mode: async () => NotifyMode.Attention,
			now,
			warn,
		});
		const sweep = createSweep({
			threads: agents.threads,
			escalate: (threadId, text) =>
				escalateWaiting(
					{ store: test.store, engine: () => test.engine, warn },
					threadId,
					text,
				),
			warn,
			every: 1,
		});
		const watchdog = createWatchdog({
			engine: () => test.engine,
			store: test.store,
			threads,
			ended: (threadId) => handlers.failed(threadId),
			config: async () =>
				watchdogConfig({
					stuckAfterHours: options.stuckAfterHours ?? 4,
					stuckCheckMinutes: options.stuckCheckMinutes ?? 60,
				}),
			now,
			warn,
		});
		const observer: Observer = pluginObserver({
			notifier,
			sweep,
			watchdog,
			warn,
		});

		test.engine.observer = observer;

		return createProjection(test.engine);
	};
	let projection = boot();

	// Runs the moves the engine called (a park's `block`, the `built` an idle builder submits), as the core would
	// right away; the stage work they lead to (verify) is left running.
	const settle = async () => {
		for (const core of test.fake.tasks.values()) {
			if (core.effectName === "block" || core.effectName === "built") {
				await runPending(test, core.id);
			}
		}
	};
	const pass = async () => {
		await projection();
		await settle();
		await projection();
	};

	// A task whose builder thread the build effect spawned, as after a claim.
	const building = async (title = "task") => {
		const task = test.addTask(title);
		const coreTaskId = await ensureCoreTask(test.engine, task.id);
		const core = liveCore(test, coreTaskId);
		core.data = {
			...core.data,
			worktreePath: `/wt/${task.key}`,
			branch: `gaffer/${task.key}`,
			repoPath: "/repo",
		};
		test.fake.enter(coreTaskId, "building");
		await runPending(test, coreTaskId);
		const threadId = liveCore(test, coreTaskId).data.threadId ?? "";

		agents.lastEvents.set(threadId, state.now);

		return { task, coreTaskId, threadId };
	};

	return {
		...test,
		...agents,
		state,
		pushed,
		warns,
		handlers,
		building,
		pass,
		restart: () => {
			projection = boot();
		},
		// Moves the clock, then runs one pass.
		after: async (ms: number) => {
			state.now += ms;
			await pass();
		},
		// Moves the clock hour by hour, a pass each time, as the plugin's passes would.
		hours: async (count: number) => {
			for (let hour = 0; hour < count; hour++) {
				state.now += HOUR;
				await pass();
			}
		},
		core: (coreTaskId: string) => liveCore(test, coreTaskId),
		systemOf: (taskId: string) =>
			test.store
				.listComments(taskId)
				.filter((comment) => comment.kind === CommentKind.System)
				.map((comment) => comment.body),
	};
};

export type WatchdogWorld = ReturnType<typeof watchdogWorld>;
