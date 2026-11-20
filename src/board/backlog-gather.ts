import type { Gathered } from "../backlog-review/index.js";
import { ThreadsMode } from "../settings/index.js";
import { taskLink } from "../sync/index.js";
import type { BoardPorts } from "./types.js";

const SOURCE_TIMEOUT_MS = 30_000;
const DAY_MS = 24 * 60 * 60_000;
const DESCRIPTION_LINES = 8;
const DESCRIPTION_CHARS = 800;

const firstLines = (text: string) =>
	text
		.split("\n")
		.slice(0, DESCRIPTION_LINES)
		.join("\n")
		.slice(0, DESCRIPTION_CHARS);

// What the backlog review of a project is told and where it runs (ADR 0079): each task's key, title, the first
// lines of its description, age, labels and Linear state; the project's repository, read the way the briefer does.
export const gatherBacklog = async (
	ports: BoardPorts,
	projectId: string,
	taskIds: string[],
): Promise<Gathered | { error: string }> => {
	const { store } = ports;
	const project = store.getProject(projectId);

	if (!project?.bbProjectId) {
		return {
			error: `project ${project?.prefix ?? projectId} is not linked to a bb project`,
		};
	}

	const settings = store.settingsConfigured(project.id)
		? store.getSettings(project.id)
		: null;
	const directory =
		settings?.repoPath ??
		(await ports
			.sourcePath(project.bbProjectId, AbortSignal.timeout(SOURCE_TIMEOUT_MS))
			.catch(() => null));

	if (!directory) {
		return {
			error: "the project has no repository path or linked bb source to read",
		};
	}

	const now = ports.now?.() ?? Date.now();
	const items = taskIds.flatMap((taskId) => {
		const task = store.getTaskById(taskId);
		const link = task && taskLink(store.syncItemOfTask(task.id));

		return task
			? [
					{
						taskId: task.id,
						key: task.key,
						title: task.title,
						description: firstLines(task.description),
						ageDays: Math.floor((now - Date.parse(task.createdAt)) / DAY_MS),
						labels: store.listTaskLabels(task.id),
						linear: link
							? { identifier: link.identifier, stateName: link.stateName }
							: null,
					},
				]
			: [];
	});

	return {
		project: { id: project.id, prefix: project.prefix, name: project.name },
		place: {
			bbProjectId: project.bbProjectId,
			directory,
			machineId: settings?.machineId ?? null,
			hidden: (settings?.threads ?? ThreadsMode.Tidy) === ThreadsMode.Tidy,
		},
		items,
	};
};
