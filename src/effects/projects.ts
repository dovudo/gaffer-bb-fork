import type { Store } from "../store/index.js";
import type { Projects } from "./ports.js";

// `sourcePath` asks bb for the default source path of a bb project.
export const storeProjects = (
	store: Pick<Store, "getTaskById" | "getProject">,
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>,
	// The host ids of the sources of a bb project; without it the machine guard is off.
	sourceHosts?: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>,
): Projects => {
	const projectOf = (taskId: string) => {
		const task = store.getTaskById(taskId);

		if (!task) {
			throw new Error(`task ${taskId} not found`);
		}

		const project = store.getProject(task.projectId);

		if (!project) {
			throw new Error(`project of task ${taskId} not found`);
		}

		return { task, project };
	};

	return {
		locate: async (taskId, signal) => {
			const { task, project } = projectOf(taskId);
			const { bbProjectId, prefix } = project;

			return {
				key: task.key,
				prefix,
				repoPath: bbProjectId ? await sourcePath(bbProjectId, signal) : null,
			};
		},
		...(sourceHosts
			? {
					sourceHosts: async (taskId: string, signal: AbortSignal) => {
						const { project } = projectOf(taskId);
						const { bbProjectId, prefix } = project;

						return {
							prefix,
							bbProjectId,
							hostIds: bbProjectId
								? await sourceHosts(bbProjectId, signal)
								: [],
						};
					},
				}
			: {}),
	};
};
