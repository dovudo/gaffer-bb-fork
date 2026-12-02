import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PluginCliContext } from "@get-bb/plugin-sdk";
import { type Task as CoreTask, EffectState } from "gaffer";
import { createSweep, escalateWaiting } from "../../src/autonomy/index.js";
import { boardHandlers } from "../../src/board/handlers.js";
import { rulePort } from "../../src/board/rule-port.js";
import type { BbProjectSource, BoardPorts } from "../../src/board/types.js";
import { cliSpec } from "../../src/cli/index.js";
import { abortableSleep } from "../../src/detached/index.js";
import type { Ports } from "../../src/effects/index.js";
import { createProjection, type Observer } from "../../src/engine/index.js";
import { enginePorts } from "../../src/engine/ports.js";
import type { BoardData } from "../../src/flow/index.js";
import { bindGit, type Exec, type Git, realExec } from "../../src/git/index.js";
import { lifecycleHandlers } from "../../src/lifecycle/index.js";
import { createMachineLocks } from "../../src/machine-lock/index.js";
import {
	createNotifier,
	type Message,
	NotifyMode,
} from "../../src/notify/index.js";
import { type Proposed, proposePlan } from "../../src/plan/index.js";
import {
	DEFAULT_BATCH,
	DEFAULT_MAX_ERRORS,
	DEFAULT_POLL_SECONDS,
	type PrWatchConfig,
} from "../../src/pr/index.js";
import { projectHealth } from "../../src/project-health/index.js";
import { createRuleApplier } from "../../src/rules/index.js";
import { pluginObserver } from "../../src/server/observer.js";
import { parseFlowSpec } from "../../src/spec/index.js";
import {
	CommentKind,
	LiveStatus,
	REFERENCE_PRESET,
	type Task,
} from "../../src/store/index.js";
import { openDatabase, openStore } from "../../src/store/test-db.js";
import { fakeThreads, type SpawnInput } from "../../src/threads/index.js";
import { replayContext } from "../fakes/replay-context.js";
import {
	type Checkpoint,
	InterruptAt,
	type StoredStep,
} from "../fakes/replay-types.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion } from "../fakes/versioned-tasks.js";
import { ghFake } from "./pr-gh.js";

export { InterruptAt };

export const V5 = new URL(
	"../../flows-proposed/claude-sol.v5.flow.json",
	import.meta.url,
);

export const V6 = new URL(
	"../../flows-proposed/claude-sol.v6.flow.json",
	import.meta.url,
);

// The flow without git, with the exits of flow v6 and the stage roles marked (ADR 0013, the opsplan branch).
export const OPS_V2 = new URL(
	"../../flows-proposed/ops.v2.flow.json",
	import.meta.url,
);

export const MINUTE = 60_000;

const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

export const PASS_OUTPUT = "SUMMARY: ok\nNo blocking issues.\nVERDICT: PASS";

export type PlanCall = {
	threadId: string;
	poll: number;
	tool: (plan: unknown) => Proposed;
};

// A plan in the planner tool's shape; `deps` maps a ref to what it waits for.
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

type Reviewed = { status: "idle" | "error"; output: string };

// One world for the whole flow v5: the real store, engine, projection, effects, notifier, sweep, lifecycle,
// CLI and board handlers over a real git repository with a bare "remote", a fake `gh`, fake bb threads and
// a fake core. What the fake core cannot do for itself (running a started effect, as the core does) is the
// `drain` below: one effect at a time, steps kept by launch so a crash replays them.
export const createE2e = (
	options: {
		settings?: Record<string, unknown>;
		notify?: NotifyMode;
		// The flow file the project runs; flow v5 unless said (e.g. V6, OPS_V2).
		flow?: URL;
		// Turns the PR self-check on (the server always has it); absent leaves it out of the world.
		prWatch?: Partial<PrWatchConfig>;
		// The bb hosts that hold a source of each bb project (ADR 0049); given, it wires the machine guard and
		// the lookups of `project link`. A bb project missing here is one bb cannot read. Absent leaves it off.
		sources?: Record<string, string[]>;
		// Turns the queue's auto-start on (ADR 0059) with this global limit (default 4); absent leaves it out.
		queue?: { maxTotal?: number };
		// Decides stops by the owner's rules (ADR 0077), as the server does; absent leaves it out.
		rules?: boolean;
		// The project lives on this bb machine (ADR 0087): `world.linkDown` makes every command on it fail as a lost
		// host call, and the engine asks `world.online` (default: not linkDown) whether bb sees it connected.
		machine?: { hostId: string; name: string };
	} = {},
) => {
	const dir = mkdtempSync(join(tmpdir(), "gaffer-e2e-"));
	const bare = join(dir, "remote.git");
	const repo = join(dir, "repo");
	const worktreeRoot = join(dir, "wt");
	const identity = ["-c", "user.name=Test", "-c", "user.email=test@local"];

	mkdirSync(repo, { recursive: true });
	mkdirSync(worktreeRoot);
	git(dir, "init", "--bare", "-b", "main", bare);
	git(repo, "init", "-b", "main");
	writeFileSync(join(repo, "README.md"), "demo\n");
	git(repo, "add", "-A");
	git(repo, ...identity, "commit", "-m", "init");
	git(repo, "remote", "add", "origin", bare);
	git(repo, "push", "-u", "origin", "main");

	const gh = ghFake(join(dir, "ghdir"));
	const bin = join(dir, "bin");
	mkdirSync(bin);
	symlinkSync(
		execFileSync("which", ["git"], { encoding: "utf8" }).trim(),
		join(bin, "git"),
	);
	const originalPath = process.env.PATH;
	const originalEnv = {
		an: process.env.GIT_AUTHOR_NAME,
		ae: process.env.GIT_AUTHOR_EMAIL,
		cn: process.env.GIT_COMMITTER_NAME,
		ce: process.env.GIT_COMMITTER_EMAIL,
	};
	process.env.PATH = `${gh.dir}:${bin}:/usr/bin:/bin`;
	const originalActive = process.env.GAFFER_CHECKS_ACTIVE;
	process.env.GAFFER_CHECKS_ACTIVE = join(dir, "checks-active");
	process.env.GIT_AUTHOR_NAME = "Test";
	process.env.GIT_AUTHOR_EMAIL = "test@local";
	process.env.GIT_COMMITTER_NAME = "Test";
	process.env.GIT_COMMITTER_EMAIL = "test@local";

	// Everything the outside world saw, in order.
	const calls: string[] = [];
	const execCalls: { file: string; args: string[]; cwd: string }[] = [];
	const warns: string[] = [];
	const spy: Exec = async (file, args, cwd, signal) => {
		execCalls.push({ file, args, cwd });

		if (world.linkDown && options.machine) {
			return {
				ok: false,
				code: null,
				stdout: "",
				output: `machine ${options.machine.hostId}: Host is not connected`,
			};
		}

		const throws = world.execThrows;

		if (throws && file === "git" && args.join(" ").includes(throws.match)) {
			world.execThrows = null;

			throw new Error(throws.message);
		}

		return realExec(file, args, cwd, signal);
	};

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
		environmentKind: "unmanaged",
		instructions: "",
	});
	setup.updateSettings(project.id, {
		presetName: "haiku-demo",
		worktreeRoot,
		repoPath: repo,
		verify: [{ name: "tests", run: "true" }],
		delivery: "pr",
		autoApprove: "when-green",
		...(options.machine ? { machineId: options.machine.hostId } : {}),
		...options.settings,
	});

	// Threads: fake bb threads; a planner thread calls the plan tool when polled; a reviewer thread ends at once.
	const fake = fakeThreads();
	const planners = new Set<string>();
	const polls = new Map<string, number>();
	const world = {
		planAgent: (() => "idle") as (call: PlanCall) => "idle" | "error",
		review: ((_input: SpawnInput): Reviewed => ({
			status: "idle",
			output: PASS_OUTPUT,
		})) as (input: SpawnInput) => Reviewed,
		onSpawn: null as null | ((input: SpawnInput) => Promise<void>),
		// Runs right after bb created a thread and before the effect goes on.
		afterSpawn: null as
			| null
			| ((threadId: string, input: SpawnInput) => Promise<void>),
		afterSend: null as null | ((threadId: string) => Promise<void>),
		// Effects of different tasks run at the same time, as in the core.
		parallel: false,
		beforeEffect: null as
			| null
			| ((name: string, taskId: string) => Promise<void>),
		crash: null as null | { effect?: string; checkpoint: Checkpoint },
		crashes: 0,
		// The process is dead after a crash until restart().
		down: false,
		ran: [] as string[],
		now: 1_000_000,
		failSend: false,
		// An effect that throws is what the core records as `lastError` and never starts again; without this
		// the world rethrows it, so an unexpected exception fails the test.
		coreFails: false,
		// Exceptions for the next runs of an effect, as if its work threw: `<effect>` -> messages, one per run.
		throwIn: new Map<string, string[]>(),
		// Makes a git command throw (not fail): the first match of `args` joined by space, once.
		// The projection does not run (the engine is slow or down): effects still run and fail, nothing parks them.
		passesOff: false,
		execThrows: null as null | { match: string; message: string },
		// The PR self-check's settings, read on every pass; `watchGit` replaces the git port it asks through.
		prWatch: {
			pollSeconds: DEFAULT_POLL_SECONDS,
			maxErrors: DEFAULT_MAX_ERRORS,
			batch: DEFAULT_BATCH,
			...options.prWatch,
		} as PrWatchConfig,
		watchGit: null as null | ((taskId: string) => Git),
		// The queue's global limit, read on every pass.
		queueTotal: options.queue?.maxTotal ?? 4,
		// The sources by bb project id, edited by tests; the lookups read it on every call.
		sources: { ...options.sources } as Record<string, string[]>,
		// A failure for every lookup of sources, as a bb outage (not a deleted project): the message it throws.
		sourcesDown: null as string | null,
		// The bb projects `bbProjects` lists (ADR 0058), edited by tests.
		bbProjects: [] as BbProjectSource[],
		// The link to `options.machine` is down: its commands fail as lost host calls.
		linkDown: false,
		// What bb says of the machine; null follows linkDown.
		online: null as boolean | null,
		// How long a task waits for its machine (the plugin setting machineWaitHours).
		machineWaitMs: 2 * 60 * MINUTE,
		// Checks run detached on the machine (ADR 0089, plugin setting detachedChecks), polled every 10 ms; polls
		// that lose the link for this long report it.
		detachedOn: true,
		patienceMs: 2_000,
	};
	const sourceHosts = options.sources
		? async (bbProjectId: string): Promise<string[]> => {
				if (world.sourcesDown) {
					throw new Error(world.sourcesDown);
				}

				const hosts = world.sources[bbProjectId];

				if (!hosts) {
					throw new Error(`project ${bbProjectId} not found`);
				}

				return hosts;
			}
		: undefined;
	let store = setup;

	const agents: Ports["agents"] = {
		...fake.threads,
		spawn: async (input) => {
			await world.onSpawn?.(input);
			const id = await fake.threads.spawn(input);

			calls.push(`spawn ${id} ${input.title}`);
			await world.afterSpawn?.(id, input);

			if (input.metadata?.gafferRole === "planner") {
				planners.add(id);
			}

			if (input.title.startsWith("AI review")) {
				const reviewed = world.review(input);
				const info = fake.infos.get(id);

				if (info) {
					info.status = reviewed.status;
				}

				fake.outputs.set(id, reviewed.output);
			}

			return id;
		},
		send: async (threadId, text) => {
			calls.push(`send ${threadId}`);
			await fake.threads.send(threadId, text);
			// Like bb: a steered thread starts a turn at once, so it is no longer idle.
			const steered = fake.infos.get(threadId);

			if (steered && !steered.deleted) {
				steered.status = "active";
			}

			await world.afterSend?.(threadId);
		},
		stop: async (threadId) => {
			calls.push(`stop ${threadId}`);
			await fake.threads.stop(threadId);
		},
		get: async (threadId) => {
			if (!planners.has(threadId)) {
				return fake.threads.get(threadId);
			}

			const poll = (polls.get(threadId) ?? 0) + 1;

			polls.set(threadId, poll);

			return {
				status: world.planAgent({
					threadId,
					poll,
					tool: (plan) => proposePlan(store, threadId, plan, 15),
				}),
				deleted: false,
			};
		},
	};

	const plans: Ports["plans"] = {
		models: async () => [{ provider: "claude-code", model: "claude-opus-5-5" }],
		catalog: agents.catalog,
		maxTasks: async () => 15,
	};
	const ports: Ports = {
		...enginePorts(
			{
				threads: agents,
				publish: () => {},
				warn: (message) => warns.push(message),
				sourcePath: async () => repo,
				...(sourceHosts ? { sourceHosts } : {}),
				stopSignal: () => new AbortController().signal,
				plans,
			},
			setup,
		),
	};
	// `now` is the clock of the wait limits (ADR 0053): the world's own.
	const machineName = async (hostId: string) =>
		options.machine?.hostId === hostId ? options.machine.name : null;
	// One heavy step at a time on the machine (ADR 0088), shared with the board as in the server.
	const locks = createMachineLocks();
	const loggedPorts: Ports = {
		...ports,
		git: bindGit(spy),
		now: () => world.now,
		...(options.machine
			? {
					machines: { name: machineName },
					locks,
					detached: {
						on: async () => world.detachedOn,
						sleep: abortableSleep,
						pollMs: 10,
						get patienceMs() {
							return world.patienceMs;
						},
					},
				}
			: {}),
	};
	const v = createVersionedEngine({ db, ports: loggedPorts });

	store = v.store;
	const parsed = parseFlowSpec(
		JSON.parse(readFileSync(options.flow ?? V5, "utf8")),
	);

	if ("issues" in parsed) {
		throw new Error(parsed.issues.join("; "));
	}

	addVersion(v, parsed.spec);

	// Project health (ADR 0058) reads the same sources as the machine guard, on the world's clock.
	const health = sourceHosts
		? projectHealth({
				sourceHosts,
				machineOf: (projectId) => v.store.getSettings(projectId).machineId,
				now: () => world.now,
			})
		: undefined;
	// Notifications: the real notifier on a fake clock with a recording sender.
	const pushed: Message[] = [];
	const warn = (message: string) => warns.push(message);
	const boot = () => {
		const notifier = createNotifier({
			db,
			send: async (message) => {
				if (world.failSend) {
					throw new Error("push down");
				}

				calls.push(`notify ${message.title}`);
				pushed.push(message);
			},
			mode: async () => options.notify ?? NotifyMode.Attention,
			now: () => world.now,
			warn,
		});
		const sweep = createSweep({
			threads: agents,
			escalate: (threadId, text) =>
				escalateWaiting(
					{ store: v.store, engine: () => v.engine, warn },
					threadId,
					text,
				),
			// As in the server: a builder seen idle on two sweeps is handed to the idle handler.
			finished: (threadId) => lifecycle.idle(threadId),
			warn,
			every: 1,
		});
		const observer: Observer = pluginObserver({
			notifier,
			sweep,
			warn,
			...(options.rules
				? {
						rules: createRuleApplier({
							store: v.store,
							// The board's ports are set up below, as in the server.
							port: {
								stop: (taskId) => rulePort(boardPorts).stop(taskId),
								run: (taskId, option) =>
									rulePort(boardPorts).run(taskId, option),
							},
							now: () => world.now,
							changed: () => {},
							warn,
						}),
					}
				: {}),
		});

		v.engine.observer = observer;

		if (options.queue) {
			v.engine.queue = {
				config: async () => ({ maxTotal: world.queueTotal }),
				...(health ? { health: (project) => health.of(project) } : {}),
				now: () => world.now,
			};
		}

		if (options.machine) {
			// The watchers read the world's clock, as the effects do.
			v.engine.now = () => world.now;
			v.engine.wake = { now: () => world.now };
			v.engine.machines = {
				online: async () => world.online ?? !world.linkDown,
				name: machineName,
				waitLimitMs: async () => world.machineWaitMs,
			};
		}

		if (options.prWatch) {
			v.engine.prWatch = {
				config: async () => world.prWatch,
				git: (taskId) => world.watchGit?.(taskId) ?? loggedPorts.git,
				now: () => world.now,
			};
		}

		return createProjection(v.engine);
	};
	let pass = boot();

	const lifecycle = lifecycleHandlers({
		store: v.store,
		engine: () => v.engine,
		agents,
		warn,
	});
	const cli = cliSpec({
		...(health ? { health } : {}),
		store: v.store,
		engine: () => v.engine,
		threads: agents,
		readFile: async () => "",
		changed: () => {},
		engineStatus: () => ({ ready: true, message: null }),
		...(sourceHosts
			? {
					machine: {
						sourceHosts,
						sourcePath: async () => repo,
						check: async () => {
							throw new Error("machine check is not simulated");
						},
					},
				}
			: {}),
	});
	const boardPorts: BoardPorts = {
		store: v.store,
		engine: () => v.engine,
		threads: agents,
		git: loggedPorts.git,
		changed: () => {},
		settled: () => {},
		sleep: async () => {},
		warn,
		sourcePath: async () => repo,
		...(sourceHosts ? { sourceHosts } : {}),
		...(health ? { health } : {}),
		queueLimits: async () => ({ maxTotal: world.queueTotal }),
		bbProjects: async () => world.bbProjects,
		now: () => world.now,
		...(options.machine
			? {
					locks,
					hostNames: async () =>
						new Map([
							[options.machine?.hostId ?? "", options.machine?.name ?? ""],
						]),
				}
			: {}),
	};
	const board = boardHandlers(boardPorts);

	// ---- the core's job: run what is waiting ----------------------------------------------------------
	const launches = new Map<string, StoredStep[]>();
	const running = new Set<string>();

	const runOne = async (
		coreTaskId: string,
	): Promise<"done" | "crashed" | "preempted"> => {
		const core = v.fake.tasks.get(coreTaskId);
		const name = core?.effectName;
		const effect = name ? v.engine.flow.effects[name] : undefined;

		if (!core || !name || !effect) {
			return "done";
		}

		const counter = core.counter;
		const launch = `${coreTaskId}:${counter}`;
		const stored = launches.get(launch) ?? [];
		const point =
			world.crash && (world.crash.effect ?? name) === name
				? world.crash.checkpoint
				: undefined;
		const replay = replayContext(
			structuredClone(core.data),
			launch,
			point ? [point] : [],
			stored,
		);

		launches.set(launch, replay.stored);
		await world.beforeEffect?.(name, core.data.taskId);
		world.ran.push(`${name}@${core.stageName}`);

		let result: Awaited<ReturnType<typeof effect.run>>;

		try {
			const message = world.throwIn.get(name)?.shift();

			if (message !== undefined) {
				throw new Error(message);
			}

			result = await effect.run({
				...replay.context,
				task: structuredClone(core) as CoreTask<BoardData>,
			});
		} catch (error) {
			if (String(error).includes("replay stopped")) {
				world.crash = null;
				world.crashes += 1;
				world.down = true;

				return "crashed";
			}

			if (!world.coreFails) {
				throw error;
			}

			// As the core's fail(): the effect is over, the task stays where it is with `lastError`.
			const failed = v.fake.tasks.get(coreTaskId);

			if (failed && failed.counter === counter) {
				failed.effectName = null;
				failed.effectState = null;
				failed.lastError = {
					message: error instanceof Error ? error.message : String(error),
					effectName: name,
				};
			}

			return "done";
		}

		const now = v.fake.tasks.get(coreTaskId);

		// A newer call replaced this effect while it ran: its result is dropped, as the core does.
		if (!now || now.counter !== counter) {
			return "preempted";
		}

		if (result.data) {
			await v.fake.hooks.update(coreTaskId, result.data);
		}

		v.fake.hooks.finish(coreTaskId, result.goto);

		return "done";
	};

	// Runs every waiting effect once, in creation order, until none is left. Returns how many ran.
	const drain = async (): Promise<number> => {
		let count = 0;

		for (let round = 0; round < 80; round += 1) {
			if (world.down) {
				return count;
			}

			const waiting = [...v.fake.tasks.values()].filter(
				(task) =>
					task.effectName &&
					task.effectState === EffectState.Waiting &&
					!running.has(task.id),
			);

			if (waiting.length === 0) {
				return count;
			}

			let progressed = false;
			const one = async (task: (typeof waiting)[number]) => {
				running.add(task.id);

				try {
					const outcome = await runOne(task.id);

					count += 1;
					progressed ||= outcome !== "crashed";
				} finally {
					running.delete(task.id);
				}
			};

			if (world.parallel) {
				await Promise.all(waiting.map(one));
			} else {
				for (const task of waiting) {
					await one(task);
				}
			}

			if (!progressed) {
				return count;
			}
		}

		throw new Error("effects did not settle");
	};

	const snapshot = () =>
		[...v.fake.tasks.values()]
			.map(
				(task) =>
					`${task.id}|${task.stageName}|${task.effectName}|${task.counter}`,
			)
			.join(";");

	// Projection passes and effect runs until nothing moves.
	const settle = async () => {
		for (let round = 0; round < 60; round += 1) {
			if (world.down) {
				return;
			}

			const before = snapshot();

			if (!world.passesOff) {
				await pass();
			}

			await drain();

			if (!world.passesOff) {
				await pass();
			}

			if (snapshot() === before) {
				return;
			}
		}

		throw new Error("world did not settle");
	};

	// ---- lookups -----------------------------------------------------------------------------------
	const taskOf = (key: string): Task => {
		const found = v.store.listTasks().find((task) => task.key === key);

		if (!found) {
			throw new Error(`no task ${key}`);
		}

		return found;
	};
	const coreOf = (key: string) => {
		const link = v.store.getCoreTask(taskOf(key).id);
		const core = link && v.fake.tasks.get(link.coreTaskId);

		if (!core) {
			throw new Error(`no core task for ${key}`);
		}

		return core;
	};
	const dataOf = (key: string): BoardData => coreOf(key).data;
	const stageOf = (key: string) => coreOf(key).stageName;
	const commentsOf = (key: string) =>
		v.store.listComments(taskOf(key).id).map((comment) => ({
			kind: comment.kind,
			author: comment.authorName,
			body: comment.body,
		}));
	const systemOf = (key: string) =>
		commentsOf(key)
			.filter(
				(comment) =>
					comment.author !== "You" && !comment.body.endsWith(" by You"),
			)
			.map((comment) => comment.body);
	const threadsOf = (key: string) => v.store.listTaskThreads(taskOf(key).id);

	// ---- the outside world ------------------------------------------------------------------------
	// What a person's click is: the flow action, or the hard-coded control / board move the effect belongs to.
	const MOVES: Record<string, string> = {
		plan: "todo",
		start: "claiming",
		backlog: "backlog",
		reopen: "todo",
	};
	const BUTTONS = [
		"approve",
		"retry",
		"rebuild",
		"investigate",
		"markMerged",
		"revert",
		"cancel",
		"adopt",
	];
	const click = async (key: string, effect: string, comment?: string) => {
		if (effect === "stop") {
			return board.stop({ key, version: 1 });
		}

		if (effect in MOVES) {
			return board.move({ key, version: 1, to: MOVES[effect] ?? "todo" });
		}

		if (BUTTONS.includes(effect) && comment === undefined) {
			try {
				return await (
					board as unknown as Record<
						string,
						(input: { key: string; version: number }) => Promise<unknown>
					>
				)[effect]?.({ key, version: 1 });
			} catch (error) {
				// A custom stage hides the hard-coded control: the same effect is a flow action there.
				if (!String(error).includes("use Flow actions")) {
					throw error;
				}
			}
		}

		return board.runAction({
			key,
			version: 1,
			effect,
			...(comment === undefined ? {} : { comment }),
		});
	};
	const act = async (key: string, effect: string, comment?: string) => {
		try {
			await click(key, effect, comment);
			await settle();

			return { ok: true as const };
		} catch (error) {
			await settle();

			return { ok: false as const, error: String(error) };
		}
	};
	// The same click twice at once: both are started before either is awaited.
	const actTwice = async (key: string, effect: string, comment?: string) => {
		const run = () =>
			click(key, effect, comment).then(
				() => ({ ok: true as const }),
				(error: unknown) => ({ ok: false as const, error: String(error) }),
			);
		const both = await Promise.all([run(), run()]);

		await settle();

		return both;
	};
	const goal = async (text: string) => {
		const created = await board.planCreate({ tracker: project.id, goal: text });

		await settle();

		return created.key;
	};
	const task = (title: string) => {
		const created = v.addTask(title);

		return created;
	};

	// The builder thread of a task and its worktree.
	const builder = (key: string) => {
		const data = dataOf(key);

		if (!data.threadId || !data.worktreePath) {
			throw new Error(`${key} has no builder yet`);
		}

		return { threadId: data.threadId, worktree: data.worktreePath };
	};
	let commits = 0;
	// The agent commits a file in its worktree (a real commit).
	const agentCommit = (key: string, file = `${key.toLowerCase()}.js`) => {
		const { worktree } = builder(key);

		commits += 1;
		writeFileSync(
			join(worktree, file),
			`exports.id = "${key}"; // ${commits}\n`,
		);
		git(worktree, "add", "-A");
		git(worktree, ...identity, "commit", "-m", `Work on ${key}`);

		return git(worktree, "rev-parse", "HEAD");
	};
	// The agent ends its turn: bb reports the token total and the idle event arrives.
	const agentIdle = async (key: string, tokens?: number) => {
		const { threadId } = builder(key);

		if (tokens !== undefined) {
			fake.tokenTotals.set(threadId, tokens);
		}

		const info = fake.infos.get(threadId);

		if (info) {
			info.status = "idle";
		}

		await lifecycle.idle(threadId);
		await settle();
	};
	const agentActive = async (key: string) => {
		const { threadId } = builder(key);
		const info = fake.infos.get(threadId);

		if (info) {
			info.status = "active";
		}

		await lifecycle.active(threadId);
	};
	const agentAsks = async (key: string, question: string) => {
		const { threadId } = builder(key);
		const result = await cli.run(
			["ask", key, "--question", question, "--json"],
			{
				threadId,
			} satisfies PluginCliContext,
		);

		await settle();

		return result;
	};
	// A reference (imported) thread the user attached to the task.
	const attachReference = (key: string, threadId = "ref-1") => {
		fake.infos.set(threadId, { status: "idle", deleted: false });
		v.store.attachThread({
			taskId: taskOf(key).id,
			threadId,
			presetName: REFERENCE_PRESET,
			title: "imported session",
			liveStatus: LiveStatus.Idle,
		});

		return threadId;
	};
	const referenceTurn = async (
		threadId: string,
		tokens: number,
		kind: "active" | "idle" = "idle",
	) => {
		fake.tokenTotals.set(threadId, tokens);
		const info = fake.infos.get(threadId);

		if (info) {
			info.status = kind;
		}

		await (kind === "idle"
			? lifecycle.idle(threadId)
			: lifecycle.active(threadId));
		await settle();
	};

	// GitHub merges the task's PR: the branch lands on the remote's main, the fake gh says MERGED. The local
	// repository's main stays where it was (nobody pulled).
	const mergePr = (key: string) => {
		const branch = dataOf(key).branch;
		const scratch = mkdtempSync(join(dir, "gh-merge-"));

		git(dir, "clone", "-q", bare, scratch);
		git(scratch, ...identity, "merge", "--no-edit", `origin/${branch}`);
		git(scratch, "push", "-q", "origin", "HEAD:main");
		const sha = git(scratch, "rev-parse", "HEAD");

		gh.update((state) => {
			for (const pr of state.prs) {
				if (pr.head === branch) {
					pr.state = "MERGED";
					pr.mergeSha = sha;
				}
			}
		});

		return sha;
	};
	const closePr = (key: string) => {
		const branch = dataOf(key).branch;

		gh.update((state) => {
			for (const pr of state.prs) {
				if (pr.head === branch) {
					pr.state = "CLOSED";
				}
			}
		});
	};
	const pullMain = () => {
		git(repo, "pull", "-q", "--ff-only", "origin", "main");
	};

	const time = async (ms: number) => {
		world.now += ms;
		await settle();
	};
	const restart = () => {
		world.down = false;
		pass = boot();
	};

	return {
		world,
		dir,
		repo,
		bare,
		gh,
		v,
		fake,
		agents,
		store: v.store,
		project,
		board,
		// The ports the board handlers read, for a test that wires one more service into them.
		boardPorts,
		cli,
		lifecycle,
		calls,
		execCalls,
		warns,
		pushed,
		launches,
		// lookups
		taskOf,
		coreOf,
		dataOf,
		stageOf,
		commentsOf,
		systemOf,
		threadsOf,
		// driving
		pass: () => pass(),
		drain,
		settle,
		time,
		restart,
		act,
		actTwice,
		goal,
		task,
		// the outside world
		builder,
		agentCommit,
		agentIdle,
		agentActive,
		agentAsks,
		attachReference,
		referenceTurn,
		mergePr,
		closePr,
		pullMain,
		// git facts
		pushes: () =>
			execCalls.filter((call) => call.file === "git" && call.args[0] === "push")
				.length,
		ghCalls: () => gh.calls().map((call) => call.args.join(" ")),
		ghCreates: () =>
			gh
				.calls()
				.filter((call) => call.args[0] === "pr" && call.args[1] === "create")
				.length,
		remoteHasBranch: (key: string) =>
			execFileSync("git", ["branch", "--list", dataOf(key).branch ?? ""], {
				cwd: bare,
				encoding: "utf8",
			}).trim() !== "",
		mainHead: () => git(repo, "rev-parse", "main"),
		remoteMain: () => git(bare, "rev-parse", "main"),
		worktreeHas: (key: string, file: string) => {
			const path = dataOf(key).worktreePath;

			return (
				path !== undefined && path !== null && existsSync(join(path, file))
			);
		},
		userComment: (key: string, body: string) =>
			v.store.addComment({
				taskId: taskOf(key).id,
				kind: CommentKind.User,
				authorName: "You",
				body,
			}),
		cleanup: () => {
			process.env.PATH = originalPath;

			if (originalActive === undefined) {
				delete process.env.GAFFER_CHECKS_ACTIVE;
			} else {
				process.env.GAFFER_CHECKS_ACTIVE = originalActive;
			}

			for (const [name, value] of [
				["GIT_AUTHOR_NAME", originalEnv.an],
				["GIT_AUTHOR_EMAIL", originalEnv.ae],
				["GIT_COMMITTER_NAME", originalEnv.cn],
				["GIT_COMMITTER_EMAIL", originalEnv.ce],
			] as const) {
				if (value === undefined) {
					delete process.env[name];
				} else {
					process.env[name] = value;
				}
			}

			v.reset();
			rmSync(dir, { recursive: true, force: true });
		},
	};
};

export type E2e = ReturnType<typeof createE2e>;
