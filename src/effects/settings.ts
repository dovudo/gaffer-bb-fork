import { goalBaseOf } from "../goals/index.js";
import { Delivery } from "../settings/index.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";
import type { SettingsRead, SettingsStore, TaskSettings } from "./types.js";

const notSet = (prefix: string) =>
	`settings of project ${prefix} are not set: run bb gaffer-bb settings set --project ${prefix} --preset <name> --verify name=run (or --reset to accept the defaults: no preset, no checks)`;

// The `Ports.settings` getter: throws `task <id> not found`, the not-configured
// setup hint, or the store's invalid-settings error. A task of a goal with a branch sees the goal's branch as
// its base (ADR 0075): it starts from it, rebases onto it and merges into it locally.
export const taskSettings =
	(store: SettingsStore) =>
	(taskId: string): TaskSettings => {
		const task = store.getTaskById(taskId);
		const project = task && store.getProject(task.projectId);

		if (!project) {
			throw new Error(`task ${taskId} not found`);
		}

		if (!store.settingsConfigured(project.id)) {
			throw new Error(notSet(project.prefix));
		}

		const settings = store.getSettings(project.id);
		const goal = goalBaseOf(store, taskId);

		return goal
			? {
					...settings,
					base: goal.branch,
					delivery: Delivery.Merge,
					goal: {
						...goal,
						project: {
							base: settings.base,
							delivery: settings.delivery,
							remote: settings.remote,
						},
					},
				}
			: settings;
	};

// One durable `settings` step per launch, so replays reuse the snapshot. Errors of the
// getter come back as `{ error }`; errors of the step itself (cancellation, replay
// mismatch) propagate.
export const readSettings = (ports: Ports, run: Run): Promise<SettingsRead> =>
	run.step("settings", async (): Promise<SettingsRead> => {
		try {
			return { settings: ports.settings(run.task.data.taskId) };
		} catch (error) {
			return { error: messageOf(error) };
		}
	});
