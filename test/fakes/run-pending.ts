import type { Result } from "gaffer";
import type { BoardData } from "../../src/flow/index.js";
import { replayContext } from "./replay-context.js";
import type { VersionedEngine } from "./types.js";
import { liveCore } from "./versioned-tasks.js";

// Runs the effect the fake core left running on `coreTaskId` from the engine's flow, under launch
// `<coreTaskId>:<counter>`, then applies its result as the core would: update `data`, finish `goto`.
export const runPending = async (
	versioned: VersionedEngine,
	coreTaskId: string,
): Promise<Result<BoardData>> => {
	const task = structuredClone(liveCore(versioned, coreTaskId));
	const effect =
		task.effectName === null
			? undefined
			: versioned.engine.flow.effects[task.effectName];

	if (!effect) {
		throw new Error(`core task ${coreTaskId} has no running effect`);
	}

	const launch = `${coreTaskId}:${task.counter}`;
	const { context } = replayContext(task.data, launch, [], []);
	const result = await effect.run({ ...context, task });
	const { data, goto } = result;

	if (data) {
		await versioned.fake.hooks.update(coreTaskId, data);
	}

	versioned.fake.hooks.finish(coreTaskId, goto);

	return result;
};
