import type { createSweep } from "../autonomy/index.js";
import type { Observer } from "../engine/index.js";
import type { Notifier } from "../notify/index.js";

type Deps = {
	notifier: Notifier;
	sweep: ReturnType<typeof createSweep>;
	warn: (message: string) => void;
};

// What the plugin does around the projection pass (ADR 0045): announce tasks that wait for a person and
// look for builder threads that wait for an answer. Both follow the roles of the stage under the task's own
// pin, so a flow with other stage names (ops: working, check) gets the same care. Each part fails on its own, never the pass.
export const pluginObserver = ({ notifier, sweep, warn }: Deps): Observer => ({
	task: (task, core, roles, quiet) => {
		notifier.task({
			taskId: task.id,
			key: task.key,
			title: task.title,
			stage: core.stageName,
			attention: roles.attention,
			reason: core.data.reason ?? null,
			selfHealing: quiet,
		});

		if (roles.builder && core.data.threadId) {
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
