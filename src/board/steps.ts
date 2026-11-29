import { taskBaseOf } from "../goals/index.js";
import { requireTaskByKey } from "./detail.js";
import type { TaskSteps } from "./schema-stubs.js";
import type { BoardPorts } from "./types.js";

const gafferStep = (phase: string) => ({
	phase,
	provider: "gaffer",
	model: null,
	acceptsExtras: false,
	skills: [],
});

// The pipeline of the task's project: Gaffer's own work around one agent step from
// the preset. Throws `task <KEY> not found`; an invalid-settings error passes through.
export const stepsOf = (ports: BoardPorts, key: string): TaskSteps => {
	const { store } = ports;
	const task = requireTaskByKey(ports, key);
	const settings = store.getSettings(task.projectId);
	// The task's own preset wins over the project's (ADR 0092).
	const presetName = store.taskPresetOverride(task.id) ?? settings.presetName;
	const preset = presetName === null ? undefined : store.getPreset(presetName);

	return [
		gafferStep("claim: worktree"),
		{
			phase: "build",
			provider:
				presetName === null
					? "no preset set"
					: (preset?.providerId ?? `preset ${presetName} missing`),
			model: preset?.modelId ?? null,
			acceptsExtras: false,
			skills: [],
		},
		...settings.verify.map((command) =>
			gafferStep(`verify ${command.name}: ${command.run}`),
		),
		gafferStep(
			`merge: rebase + ff ${taskBaseOf(store, task.id, settings.base)}`,
		),
	];
};
