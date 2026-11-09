import type { BoardData } from "../flow/index.js";
import type { Settings } from "../settings/index.js";
import type { Preset, Project, Task } from "../store/index.js";
import type { Ports } from "./ports.js";

export type SpawnTarget = {
	task: Task;
	project: Project;
	preset: Preset;
	bbProjectId: string;
	worktreePath: string;
};

// What an agent needs to be spawned for a task, or the reason it cannot be.
// `stagePreset` (a block's `preset` param) wins over the project's preset.
export const spawnTarget = (
	ports: Ports,
	data: BoardData,
	settings: Settings,
	stagePreset?: string,
): SpawnTarget | { error: string } => {
	const { store } = ports;
	const task = store.getTaskById(data.taskId);
	const project = task && store.getProject(task.projectId);
	const presetName = stagePreset ?? settings.presetName;

	if (!task || !project || !data.worktreePath) {
		return { error: "the task has no project or worktree" };
	}

	if (!presetName) {
		return {
			error: `no preset set for project ${project.prefix}: run bb gaffer-bb settings set --project ${project.prefix} --preset <name>`,
		};
	}

	const preset = store.getPreset(presetName);

	if (!preset) {
		return { error: `preset "${presetName}" not found` };
	}

	if (!project.bbProjectId) {
		return { error: `project ${project.name} is not linked to a bb project` };
	}

	return {
		task,
		project,
		preset,
		bbProjectId: project.bbProjectId,
		worktreePath: data.worktreePath,
	};
};
