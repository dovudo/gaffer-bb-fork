import { rpcContract } from "../board/index.js";
import type { WriteResult } from "../board/ui.js";
import type { EffectHandlers, FocusTask } from "./focus-types.js";

type Run = (
	handlers: EffectHandlers,
	task: FocusTask,
	comment: string,
) => Promise<string | null>;

export const said = (result: WriteResult) =>
	result.ok ? null : result.conflict.message;
const versioned = (task: FocusTask) =>
	rpcContract.retry.input.parse({ key: task.key, version: task.version });
const keyed = (task: FocusTask) => ({ key: task.key });

// The built-in actions by their own handlers, as the page's stageEffect runs them over RPC (app/detail/banner).
export const BUILT_IN: Readonly<Record<string, Run>> = {
	approve: async (handlers, task) => {
		const done = await handlers.approve(keyed(task));

		return done.paused
			? "Gaffer на паузе: слияние начнётся, когда он продолжит."
			: null;
	},
	rework: async (handlers, task, comment) => {
		await handlers.requestChanges(
			rpcContract.requestChanges.input.parse({ key: task.key, comment }),
		);

		return null;
	},
	rebuild: async (handlers, task) =>
		said(await handlers.rebuild(versioned(task))),
	retry: async (handlers, task) => said(await handlers.retry(versioned(task))),
	cancel: async (handlers, task) =>
		said(await handlers.cancel(versioned(task))),
	adopt: async (handlers, task) => {
		await handlers.adopt(keyed(task));

		return null;
	},
	investigate: async (handlers, task) => {
		await handlers.investigate(keyed(task));

		return null;
	},
	markMerged: async (handlers, task) =>
		said(await handlers.markMerged({ ...versioned(task), force: false })),
	stop: async (handlers, task) =>
		said(await handlers.stop({ ...versioned(task), to: "todo" })),
	backlog: async (handlers, task) =>
		said(await handlers.stop({ ...versioned(task), to: "backlog" })),
};
