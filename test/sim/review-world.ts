import { vi } from "vitest";
import type { BoardPorts } from "../../src/board/types.js";
import type { Clock } from "../../src/effects/ai-review-wait.js";
import type { Ports } from "../../src/effects/index.js";
import { stopTaskThreads, taskSettings } from "../../src/effects/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { lifecycleHandlers } from "../../src/lifecycle/index.js";
import { type FlowSpec, KANBAN_SPEC } from "../../src/spec/index.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeContext } from "../fakes/context.js";
import { fakeGit } from "../fakes/git.js";
import { fakePorts } from "../fakes/ports.js";
import { createVersionedEngine } from "../fakes/versioned-engine.js";
import { addVersion, idleTaskIn, liveCore } from "../fakes/versioned-tasks.js";

export const PRESETS = [
	// The project's own preset, and the ones stages name.
	["haiku-demo", "claude-code", "claude-haiku-5-5"],
	["sonnet-build", "claude-code", "claude-sonnet-5-5"],
	["opus-plan", "claude-code", "claude-opus-5-5"],
] as const;

// KANBAN with the build stage on Sonnet and investigate on Opus.
export const simSpec = (buildPreset = "sonnet-build"): FlowSpec => {
	const spec = structuredClone(KANBAN_SPEC);
	const build = spec.effects.build;
	const investigate = spec.effects.investigate;

	if (build) {
		build.params = { ...build.params, preset: buildPreset };
	}

	if (investigate) {
		investigate.params = { ...investigate.params, preset: "opus-plan" };
	}

	return spec;
};

export type Script = { becomes?: string; output?: string };

// One task in the board flow over the fake core, the real store and registered effects, fake bb threads.
export const createWorld = async (
	options: { budget?: number | null; stage?: string; spec?: FlowSpec } = {},
) => {
	const comments: { body: string; author: string | undefined }[] = [];
	const fake = fakeThreads();
	const git = fakeGit({
		numstat: vi.fn(async () => [{ path: "src/a.ts", added: 1, deleted: 0 }]),
	});
	let held: ReturnType<typeof createVersionedEngine> | undefined;
	const storeOf = () => {
		if (!held) {
			throw new Error("engine not ready");
		}

		return held.store;
	};
	const ports: Partial<Ports> = {
		agents: fake.threads,
		git,
		comment: (_taskId, body, author) => comments.push({ body, author }),
		settings: (taskId) => taskSettings(storeOf())(taskId),
		threads: stopTaskThreads({
			agents: fake.threads,
			get store() {
				return storeOf();
			},
		}),
	};
	const test = createVersionedEngine({ ports });
	held = test;
	const { store, engine } = test;

	for (const [name, providerId, modelId] of PRESETS) {
		store.savePreset({
			name,
			providerId,
			modelId,
			reasoningLevel: "low",
			permissionMode: "auto",
			environmentKind: "unmanaged",
			instructions: "",
		});
	}

	test.db
		.prepare("UPDATE projects SET bb_project_id = ? WHERE id = ?")
		.run("bb-project-1", test.project.id);
	store.updateSettings(test.project.id, {
		presetName: "haiku-demo",
		worktreeRoot: "/wt",
		repoPath: "/repo",
		...(options.budget === undefined ? {} : { tokenBudget: options.budget }),
	});
	addVersion(test, options.spec ?? simSpec());

	const { task, coreTaskId } = await idleTaskIn(
		test,
		options.stage ?? "building",
	);
	const core = liveCore(test, coreTaskId);
	core.data = {
		...core.data,
		worktreePath: "/wt/ABC-1",
		branch: "abc-1",
	} satisfies Partial<BoardData> as BoardData;

	const warnings: string[] = [];
	const handlers = lifecycleHandlers({
		store,
		engine: () => engine,
		agents: fake.threads,
		warn: (message) => warnings.push(message),
	});

	// Runs the effect the core has waiting, as the core does: its data change and goto are applied.
	const settle = async () => {
		const name = core.effectName;

		if (!name) {
			return null;
		}

		const effect = globalThis.gafferBbFlow?.definition.effects[name];

		if (!effect) {
			throw new Error(`effect ${name} is not registered`);
		}

		const context = fakeContext(core.data);
		const result = await effect.run({
			...context,
			task: {
				...context.task,
				id: coreTaskId,
				stageName: core.stageName,
				effectName: name,
			},
		});

		if (result.data) {
			core.data = result.data(core.data);
		}

		test.fake.hooks.finish(coreTaskId, result.goto);

		return { name, goto: result.goto };
	};

	// A bb thread event: the thread's token total, then the status event.
	const turn = async (
		threadId: string,
		total: number | null,
		event: "idle" | "failed" = "idle",
	) => {
		if (total !== null) {
			fake.tokenTotals.set(threadId, total);
		}

		const info = fake.infos.get(threadId);

		if (info) {
			info.status = event === "idle" ? "idle" : "error";
		}

		await handlers[event](threadId);
	};

	return {
		...test,
		...fake,
		effectPorts: fakePorts({ store, ...ports }),
		task,
		coreTaskId,
		core,
		comments,
		git,
		handlers,
		warnings,
		settle,
		turn,
		boardPorts: { store } as unknown as BoardPorts,
		sync: () => ({ stage: core.stageName, effect: core.effectName }),
	};
};

export type World = Awaited<ReturnType<typeof createWorld>>;

// Time that moves only when the review sleeps; a scripted thread settles on each sleep.
export const reviewClock = (
	world: Pick<World, "infos" | "outputs" | "spawned">,
	scripts: Script[],
): Clock => {
	let time = 0;
	const settle = () => {
		let index = 0;

		world.spawned.forEach((input, position) => {
			if (!input.title.startsWith("AI review")) {
				return;
			}

			const script = scripts[index] ?? {};
			const id = `thread-${position + 1}`;
			const info = world.infos.get(id);

			index += 1;

			if (info && script.becomes !== "active") {
				info.status = script.becomes ?? "idle";
			}

			world.outputs.set(
				id,
				script.output ?? "SUMMARY: ok\nNo blocking issues.\nVERDICT: PASS",
			);
		});
	};

	return {
		now: () => time,
		sleep: async (ms) => {
			time += ms;
			settle();
		},
	};
};
