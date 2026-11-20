import type { Task } from "gaffer";
import { type BoardData, FLOW_NAME } from "../flow/index.js";
import { savePrStatus } from "../goals/index.js";
import { type PrWatchConfig, viewStatus } from "../pr/index.js";
import { CHANGED_CHANNEL, callEffect } from "./call.js";
import { checkActionOf } from "./pr-watch-action.js";
import { parkUnchecked } from "./pr-watch-block.js";
import type { Engine, PrWatch } from "./types.js";

const CHECK_TIMEOUT_MS = 30_000;

// What the self-check remembers between passes. A restart forgets it: each task is then checked one interval
// after the restart, with no burst of calls.
export type PrWatchState = {
	checkedAt: Map<string, number>;
	errors: Map<string, number>;
};

export const prWatchState = (): PrWatchState => ({
	checkedAt: new Map(),
	errors: new Map(),
});

type Waiting = {
	taskId: string;
	key: string;
	core: Task<BoardData>;
	action: string;
	ref: string;
	cwd: string;
};

// Tasks whose pinned stage waits for a PR (it has a `checkPr` action), by the spec and not by the stage name.
const waitingForPr = (engine: Engine, cores: Task<BoardData>[]): Waiting[] =>
	cores.flatMap((core) => {
		const link = engine.store.findByCoreTask(core.id);
		const task = link && engine.store.getTaskById(link.taskId);
		const pinned = engine.versions.pinned.ofTask(core);
		const action = pinned.ok && checkActionOf(pinned.spec, core.stageName);
		const ref = core.data.prUrl ?? core.data.branch;
		const cwd = core.data.repoPath;

		return core.flowName === FLOW_NAME && task && action && ref && cwd
			? [{ taskId: task.id, key: task.key, core, action, ref, cwd }]
			: [];
	});

const fail = async (
	engine: Engine,
	state: PrWatchState,
	item: Waiting,
	config: PrWatchConfig,
	error: string,
) => {
	const count = (state.errors.get(item.taskId) ?? 0) + 1;

	state.errors.set(item.taskId, count);
	engine.onError(
		new Error(
			`pr check ${item.key}: ${error} (${count} of ${config.maxErrors} in a row)`,
		),
	);

	if (
		count >= config.maxErrors &&
		(await parkUnchecked(
			engine,
			item.taskId,
			item.core,
			`cannot check the PR: ${error}`,
		))
	) {
		state.errors.delete(item.taskId);
	}
};

// Asks the project's machine for the PR. An open PR changes nothing, so it is not written anywhere; a merged
// or closed one (or one that is gone) goes through the stage's own check action, fenced on the counter seen.
const checkOne = async (
	engine: Engine,
	watch: PrWatch,
	state: PrWatchState,
	config: PrWatchConfig,
	item: Waiting,
) => {
	try {
		const pr = await viewStatus(
			watch.git(item.taskId),
			item.cwd,
			item.ref,
			AbortSignal.timeout(CHECK_TIMEOUT_MS),
		);

		if (pr && "error" in pr) {
			return await fail(engine, state, item, config, pr.error);
		}

		state.errors.delete(item.taskId);

		// An open PR changes nothing in the task; its checks, draft flag and conflicts are kept for the card (ADR 0075).
		if (pr !== null && pr.state === "OPEN") {
			if (savePrStatus(engine.store, item.taskId, pr, watch.now())) {
				engine.publish(CHANGED_CHANNEL, {});
			}

			return;
		}

		const result = await callEffect(
			engine,
			item.taskId,
			item.action,
			item.core.counter,
		);

		// A click that came first, or a task that already left the stage, is not worth a warning.
		if (
			!result.ok &&
			!result.reason.includes("stale") &&
			!result.reason.includes("is not allowed in")
		) {
			engine.onError(new Error(`pr check ${item.key}: ${result.reason}`));
		}
	} catch (error) {
		await fail(engine, state, item, config, String(error)).catch(
			engine.onError,
		);
	}
};

// One pass of the PR self-check, run by the projection with the core tasks it just read. A task that waits
// for a PR is asked at most every `pollSeconds` (the first time one interval after it is first seen), at most
// `batch` tasks per pass, the longest-unchecked first, so none starves. `pollSeconds` 0 turns it off.
export const watchPrs = async (
	engine: Engine,
	state: PrWatchState,
	cores: Task<BoardData>[],
) => {
	const watch = engine.prWatch;

	if (!watch) {
		return;
	}

	const config = await watch.config();
	const waiting = waitingForPr(engine, cores);
	const ids = new Set(waiting.map((item) => item.taskId));

	for (const map of [state.checkedAt, state.errors]) {
		for (const taskId of map.keys()) {
			if (!ids.has(taskId)) {
				map.delete(taskId);
			}
		}
	}

	if (config.pollSeconds <= 0) {
		return;
	}

	const now = watch.now();

	// A task seen for the first time (it just opened its PR, or the plugin just started) waits one interval.
	for (const item of waiting) {
		if (!state.checkedAt.has(item.taskId)) {
			state.checkedAt.set(item.taskId, now);
		}
	}

	const checkedAt = (item: Waiting) => state.checkedAt.get(item.taskId) ?? now;
	const due = waiting
		.filter(
			(item) =>
				!item.core.effectName &&
				now - checkedAt(item) >= config.pollSeconds * 1000,
		)
		.sort((a, b) => checkedAt(a) - checkedAt(b))
		.slice(0, config.batch);

	for (const item of due) {
		state.checkedAt.set(item.taskId, now);
	}

	await Promise.all(
		due.map((item) => checkOne(engine, watch, state, config, item)),
	);
};
