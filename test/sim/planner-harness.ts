import { readFileSync } from "node:fs";
import { EffectState } from "gaffer";
import { boardHandlers } from "../../src/board/handlers.js";
import type { BoardPorts } from "../../src/board/types.js";
import {
	ActionKind,
	checkedCall,
	createGoal,
	createProjection,
	ensureCoreTask,
} from "../../src/engine/index.js";
import type { ModelChoice } from "../../src/import/index.js";
import { type Proposed, proposePlan } from "../../src/plan/index.js";
import { parseFlowSpec } from "../../src/spec/index.js";
import { CommentKind, type Task } from "../../src/store/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeGit } from "../fakes/git.js";
import { fakeSettings } from "../fakes/ports.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion } from "../fakes/versioned-tasks.js";

// Effects that do real work in a repository; the sim does not run them, a started task just sits in claiming.
const NOT_RUN = ["claim", "build", "verify", "aiReview", "merge", "revert"];

export type Agent = (call: {
	threadId: string;
	poll: number;
	tool: (plan: unknown) => Proposed;
}) => "idle" | "error";

export type SimOptions = {
	models?: ModelChoice[];
	available?: Record<string, string[]>;
	maxTasks?: number;
};

const OPUS: ModelChoice = { provider: "claude-code", model: "claude-opus-5-5" };
const SOL: ModelChoice = { provider: "codex", model: "gpt-6.1-sol" };

// The flow with planning stages, the engine over the fake core, a scripted planner agent and a driver
// that runs the planner and move effects the way the core would.
export const createSim = (options: SimOptions = {}) => {
	const db = openDatabase();
	const base = openStore(db);
	const project = base.createProject({
		prefix: "ABC",
		name: "Demo",
		bbProjectId: "bb-project-1",
	});
	const state = {
		models: options.models ?? [OPUS, SOL],
		available: options.available ?? {
			"claude-code": ["claude-opus-5-5"],
			codex: ["gpt-6.1-sol"],
		},
		maxTasks: options.maxTasks ?? 15,
	};
	const fake = fakeThreads();
	const polls = new Map<string, number>();
	const sim = {
		agent: (() => "idle") as Agent,
		crashAt: null as string | null,
		crashes: 0,
		ran: [] as string[],
	};
	const planners = new Set<string>();
	let store = base;

	const tool = (threadId: string) => (plan: unknown) =>
		proposePlan(store, threadId, plan, state.maxTasks);
	const agents = {
		...fake.threads,
		spawn: async (input: Parameters<typeof fake.threads.spawn>[0]) => {
			const id = await fake.threads.spawn(input);

			if (input.metadata?.gafferRole === "planner") {
				planners.add(id);
			}

			return id;
		},
		get: async (threadId: string) => {
			if (!planners.has(threadId)) {
				return fake.threads.get(threadId);
			}

			const poll = (polls.get(threadId) ?? 0) + 1;

			polls.set(threadId, poll);

			return {
				status: sim.agent({ threadId, poll, tool: tool(threadId) }),
				deleted: false,
			};
		},
	};
	const v = createVersionedEngine({
		db,
		ports: {
			agents,
			git: fakeGit(),
			comment: (taskId, body, author) => {
				base.addComment({
					taskId,
					kind: CommentKind.System,
					authorName: author ?? "Gaffer",
					body,
				});
			},
			projects: {
				locate: async (taskId) => {
					const task = base.getTaskById(taskId);

					return {
						key: task?.key ?? "ABC-0",
						prefix: "ABC",
						repoPath: "/repo",
					};
				},
			},
			settings: () => ({ ...fakeSettings, machineId: null }),
			plans: {
				models: async () => state.models,
				catalog: async (provider) => {
					const models = state.available[provider];

					return {
						available: models !== undefined,
						loadError: null,
						models: models ?? [],
					};
				},
				maxTasks: async () => state.maxTasks,
			},
		},
	});

	store = v.store;
	const raw: unknown = JSON.parse(
		readFileSync(
			new URL("../../flows-proposed/planner.flow.json", import.meta.url),
			"utf8",
		),
	);
	const parsed = parseFlowSpec(raw);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	addVersion(v, parsed.spec);

	const memo = new Map<string, Map<string, string>>();

	// One effect run, as the core runs it: steps keep their JSON result, so a rerun replays them.
	const runOne = async (coreTaskId: string) => {
		const core = v.fake.tasks.get(coreTaskId);
		const name = core?.effectName;
		const effect = name ? v.engine.flow.effects[name] : undefined;

		if (!core || !name || !effect) {
			return;
		}

		const key = `${coreTaskId}:${core.counter}`;
		const done = memo.get(key) ?? new Map<string, string>();

		memo.set(key, done);
		sim.ran.push(`${name}@${core.stageName}`);
		const result = await effect.run({
			task: structuredClone(core),
			step: async (step, work) => {
				const kept = done.get(step);

				if (kept !== undefined) {
					return JSON.parse(kept);
				}

				const value = await work(new AbortController().signal, step);

				if (sim.crashAt === step) {
					sim.crashAt = null;
					sim.crashes += 1;
					throw new Error(`crash after step ${step}`);
				}

				done.set(step, JSON.stringify(value) ?? "null");

				return value;
			},
		});

		if (result.data) {
			await v.fake.hooks.update(coreTaskId, result.data);
		}

		v.fake.hooks.finish(coreTaskId, result.goto);
	};

	// Runs every waiting effect until none is left; a crash leaves the effect waiting, as a dead process would.
	const drain = async () => {
		for (let round = 0; round < 60; round += 1) {
			const waiting = [...v.fake.tasks.values()].filter(
				(task) =>
					task.effectName &&
					task.effectState === EffectState.Waiting &&
					!NOT_RUN.includes(task.effectName),
			);

			if (waiting.length === 0) {
				return;
			}

			for (const task of waiting) {
				try {
					await runOne(task.id);
				} catch (error) {
					if (!String(error).includes("crash after step")) {
						throw error;
					}

					return;
				}
			}
		}

		throw new Error("effects did not settle");
	};
	// One driver at a time, as the core runs an effect once.
	let lock: Promise<unknown> = Promise.resolve();
	const settle = () => {
		const next = lock.then(drain);

		lock = next.catch(() => {});

		return next;
	};

	let pass = createProjection(v.engine);
	const tick = async () => {
		await pass();
		await settle();
		await pass();
	};
	// A new process: a fresh projection (no memory of earlier stages), the same database and core.
	const restart = () => {
		pass = createProjection(v.engine);
	};

	const ports: BoardPorts = {
		store: v.store,
		engine: () => v.engine,
		threads: agents,
		git: fakeGit(),
		changed: () => {},
		settled: () => {},
		sleep: async () => {},
		warn: (message) => v.warnings.push(message),
		sourcePath: async () => null,
	};
	const board = boardHandlers(ports);

	const stageOf = async (task: Task) => {
		const core = await v.engine.core.getTask(
			await ensureCoreTask(v.engine, task.id),
		);

		return core?.stageName;
	};
	const reasonOf = async (task: Task) =>
		(await v.engine.core.getTask(await ensureCoreTask(v.engine, task.id)))?.data
			.reason ?? null;
	const comments = (task: Task) =>
		v.store.listComments(task.id).map((comment) => comment.body);
	const byTitle = (title: string) => {
		const found = v.store.listTasks().find((task) => task.title === title);

		if (!found) {
			throw new Error(`no task titled ${title}`);
		}

		return found;
	};

	// A person's action through the same checked path the board and the CLI use.
	const act = async (task: Task, effect: string, comment?: string) => {
		if (comment !== undefined) {
			v.store.addComment({
				taskId: task.id,
				kind: CommentKind.User,
				authorName: "You",
				body: comment,
			});
		}

		const result = await checkedCall(v.engine, task.id, effect, async (kind) =>
			kind === ActionKind.NeedsComment && comment === undefined
				? "needs a change request"
				: undefined,
		);

		await settle();

		return result;
	};

	// The task is merged by someone else: its core task is simply in done.
	const finish = async (task: Task) => {
		const id = await ensureCoreTask(v.engine, task.id);

		v.fake.hooks.finish(id);
		v.fake.enter(id, "done");
	};

	const goal = async (text: string, notes?: string) => {
		const created = await createGoal(v.engine, v.store, {
			projectId: project.id,
			goal: text,
			notes,
		});

		await settle();

		return created;
	};

	return {
		v,
		state,
		sim,
		fake,
		board,
		project,
		tick,
		settle,
		restart,
		stageOf,
		reasonOf,
		comments,
		byTitle,
		act,
		finish,
		goal,
		tool,
		children: (epic: Task) =>
			v.store.listTasks().filter((task) => task.parentTaskId === epic.id),
	};
};

export type Sim = ReturnType<typeof createSim>;

// A plan in the tool's shape; `deps` maps a ref to what it waits for.
export const planOf = (deps: Record<string, string[]>) => ({
	summary: "Plan for the goal",
	tasks: Object.entries(deps).map(([ref, dependsOn]) => ({
		ref,
		title: `Task ${ref}`,
		description: `Do ${ref}`,
		acceptance: [`${ref} works`],
		dependsOn,
		flow: "код" as const,
		touches: "unknown" as const,
	})),
});

// An agent that hands over `plan` on its first poll.
export const handsOver =
	(plan: unknown): Agent =>
	({ tool }) => {
		tool(plan);

		return "idle";
	};
