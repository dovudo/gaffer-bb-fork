import type { Task } from "gaffer";
import type { Core } from "../../src/core/index.js";
import type { Engine } from "../../src/engine/index.js";
import type { BoardData } from "../../src/flow/index.js";

const LOCKED = "gaffer: another core is already running on this database";

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// A killed worker's Postgres session may still hold the core lock for a moment.
export const startWithLockRetry = async (core: Core, databaseUrl: string) => {
	for (let attempt = 1; ; attempt += 1) {
		try {
			return await core.startCore({
				databaseUrl,
				appName: "gaffer-bb-test",
				recoverEveryMs: null,
			});
		} catch (error) {
			if (
				attempt >= 50 ||
				!(error instanceof Error) ||
				error.message !== LOCKED
			) {
				throw error;
			}

			await pause(200);
		}
	}
};

// Polls every 100 ms, up to 60 s, until the task has no running effect and `done` holds
// (vi.waitFor is not available outside vitest).
export const settleCore = async (
	engine: Engine,
	coreTaskId: string,
	done: (task: Task<BoardData>) => boolean,
) => {
	for (let waited = 0; waited < 60_000; waited += 100) {
		const task = await engine.core.getTask(coreTaskId);

		if (task && task.effectName === null && done(task)) {
			return task;
		}

		await pause(100);
	}

	throw new Error(`core task ${coreTaskId} did not settle`);
};
