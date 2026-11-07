import { boardHandlers } from "../../src/board/handlers.js";
import type { BoardPorts } from "../../src/board/types.js";
import { ensureCoreTask } from "../../src/engine/index.js";
import type { BoardData } from "../../src/flow/index.js";
import { fakeThreads } from "../../src/threads/index.js";
import { createTestEngine } from "./engine.js";
import { fakeGit } from "./git.js";
import { fakeSourcePath } from "./source-path.js";

// Board handlers over an in-memory store, the fake core and fake threads and git.
export const createTestBoard = () => {
	const base = createTestEngine();
	const threads = fakeThreads();
	const git = fakeGit();
	const warnings: string[] = [];
	const state = { up: true };
	const settles = { count: 0 };
	const sleeps: number[] = [];
	const source = fakeSourcePath();
	const ports: BoardPorts = {
		store: base.store,
		engine: () => (state.up ? base.engine : null),
		threads: threads.threads,
		git,
		changed: () =>
			base.published.push({ channel: "gaffer-changed", payload: {} }),
		settled: () => {
			settles.count += 1;
		},
		sleep: async (ms) => {
			sleeps.push(ms);
		},
		warn: (message) => warnings.push(message),
		sourcePath: source.sourcePath,
	};
	const projectId = base.store.listProjects()[0]?.id ?? "";

	// A task whose core task is in `stage`, with `data` merged into its board data.
	const taskIn = async (
		title: string,
		stage: string,
		data: Partial<BoardData> = {},
	) => {
		const task = base.addTask(title);
		const coreId = await ensureCoreTask(base.engine, task.id);
		base.fake.enter(coreId, stage);
		const core = base.fake.tasks.get(coreId);

		if (core) {
			core.data = { ...core.data, ...data };
		}

		return task;
	};

	return {
		...base,
		ports,
		handlers: boardHandlers(ports),
		threads,
		git,
		warnings,
		settles,
		sleeps,
		state,
		source,
		projectId,
		taskIn,
	};
};
