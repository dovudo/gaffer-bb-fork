import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { createSweep, escalateWaiting } from "../../src/autonomy/index.js";
import { BlockKind } from "../../src/blocks/index.js";
import { cliSpec } from "../../src/cli/index.js";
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
import type { Settings } from "../../src/settings/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../../src/spec/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeSettings } from "../fakes/ports.js";
import { runPending } from "../fakes/run-pending.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, liveCore } from "../fakes/versioned-tasks.js";

// KANBAN plus the two actions the autonomy feature needs (flows-proposed/ carries the same for real flows).
export const AUTONOMY_SPEC: FlowSpec = {
	...KANBAN_SPEC,
	stages: {
		...KANBAN_SPEC.stages,
		building: {
			onEnter: "build",
			actions: [...(KANBAN_SPEC.stages.building?.actions ?? []), "ask"],
		},
		needs_human: {
			actions: [...(KANBAN_SPEC.stages.needs_human?.actions ?? []), "answer"],
		},
	},
	effects: {
		...KANBAN_SPEC.effects,
		ask: { block: BlockKind.Ask, params: {}, label: "Agent asks" },
		answer: {
			block: BlockKind.Answer,
			params: { stage: "building" },
			label: "Ответить и продолжить",
		},
	},
};

export const MINUTE = 60_000;

type Options = { spec?: FlowSpec; settings?: Partial<Settings> };

// A project with a linked bb project and a preset, a versioned engine over fake threads, and the plugin's
// observer (notifier + sweep) on a fake clock and a recording sender.
export const world = (options: Options = {}) => {
	const db = openDatabase();
	const setup = openStore(db);
	const project = setup.createProject({
		prefix: "ABC",
		name: "Demo",
		bbProjectId: "bb-project-1",
	});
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
	const comments: string[] = [];
	const test = createVersionedEngine({
		db,
		ports: {
			agents: agents.threads,
			settings: () => ({ ...fakeSettings, ...options.settings }),
			comment: (_taskId, body) => comments.push(body),
		},
	});
	addVersion(test, options.spec ?? AUTONOMY_SPEC);

	const pushed: Message[] = [];
	const warns: string[] = [];
	const state = { now: 1_000_000, mode: NotifyMode.Attention, failSend: false };
	const warn = (message: string) => warns.push(message);
	const escalation = {
		store: test.store,
		engine: () => test.engine,
		warn,
	};

	// One engine instance of the plugin; a restart builds another over the same database.
	const boot = () => {
		const notifier = createNotifier({
			db,
			send: async (message) => {
				if (state.failSend) {
					throw new Error("push down");
				}

				pushed.push(message);
			},
			mode: async () => state.mode,
			now: () => state.now,
			warn,
		});
		const sweep = createSweep({
			threads: agents.threads,
			escalate: (threadId, text) => escalateWaiting(escalation, threadId, text),
			warn,
			every: 1,
		});
		const observer: Observer = pluginObserver({ notifier, sweep, warn });

		test.engine.observer = observer;

		return createProjection(test.engine);
	};
	let projection = boot();

	const cli = cliSpec({
		store: test.store,
		engine: () => test.engine,
		threads: agents.threads,
		readFile: async () => "",
		changed: () => {},
		engineStatus: () => ({ ready: true, message: null }),
	});
	const cmd = (argv: string[], ctx: PluginCliContext = {}) =>
		cli.run(argv, ctx);
	const json = async (argv: string[], ctx: PluginCliContext = {}) => {
		const result = await cli.run([...argv, "--json"], ctx);

		return {
			exitCode: result.exitCode,
			body: JSON.parse(result.stdout ?? "null"),
		};
	};
	const handlers = lifecycleHandlers({
		store: test.store,
		engine: () => test.engine,
		warn,
	});

	// A task whose builder thread was spawned by the build effect, as after a claim.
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

		return { task, coreTaskId, core, threadId: core.data.threadId ?? "" };
	};

	return {
		...test,
		...agents,
		comments,
		pushed,
		warns,
		state,
		cmd,
		json,
		handlers,
		building,
		project,
		pass: () => projection(),
		restart: () => {
			projection = boot();
		},
		// Moves the clock, then runs one projection pass.
		after: async (ms: number) => {
			state.now += ms;
			await projection();
		},
		enter: (coreTaskId: string, stage: string) => {
			test.fake.enter(coreTaskId, stage);
			test.fake.hooks.finish(coreTaskId);
		},
		run: (coreTaskId: string) => runPending(test, coreTaskId),
		stageOf: (coreTaskId: string) => liveCore(test, coreTaskId).stageName,
	};
};

export type World = ReturnType<typeof world>;
