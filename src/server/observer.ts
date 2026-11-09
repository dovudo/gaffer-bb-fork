import type { createSweep } from "../autonomy/index.js";
import type { Observer } from "../engine/index.js";
import { StageName } from "../flow/index.js";
import type { Notifier } from "../notify/index.js";

type Deps = {
	notifier: Notifier;
	sweep: ReturnType<typeof createSweep>;
	warn: (message: string) => void;
};

// What the plugin does around the projection pass (ADR 0042): announce tasks that wait for a person and
// look for builder threads that wait for an answer. Each part fails on its own, never the pass.
export const pluginObserver = ({ notifier, sweep, warn }: Deps): Observer => ({
	task: (task, core) => {
		notifier.task({
			taskId: task.id,
			key: task.key,
			title: task.title,
			stage: core.stageName,
			reason: core.data.reason ?? null,
		});

		if (core.stageName === StageName.Building && core.data.threadId) {
			sweep.building(core.data.threadId);
		}
	},
	pass: async () => {
		for (const [name, run] of [
			["notify", notifier.pass],
			["sweep", sweep.pass],
		] as const) {
			try {
				await run();
			} catch (error) {
				warn(`${name}: ${String(error)}`);
			}
		}
	},
});
