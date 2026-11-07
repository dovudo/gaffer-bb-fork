import type { Settings } from "../settings/index.js";
import type { Ports } from "./ports.js";
import { messageOf, type Run } from "./say.js";
import type { CwdFound, CwdRead } from "./types.js";

type Named = { key: string; prefix: string };

const noRepo = (prefix: string) =>
	`project ${prefix} has no repository: set a source path on its linked bb project or run bb gaffer-bb settings set --project ${prefix} --repo-path <path>`;

const fromStore = (ports: Ports, taskId: string): Named | undefined => {
	const task = ports.store.getTaskById(taskId);
	const project = task && ports.store.getProject(task.projectId);

	return task && project
		? { key: task.key, prefix: project.prefix }
		: undefined;
};

const place = (run: Run, root: string, named: Named): CwdFound => {
	const worktree = run.task.data.worktreePath ?? null;

	return { root, cwd: worktree ?? root, worktree, ...named };
};

const resolve = async (
	ports: Ports,
	run: Run,
	settings: Settings,
	signal: AbortSignal,
): Promise<CwdRead> => {
	const { taskId, repoPath } = run.task.data;

	if (repoPath !== undefined) {
		const named = fromStore(ports, taskId);

		return named
			? place(run, repoPath, named)
			: { error: `task ${taskId} not found` };
	}

	const {
		key,
		prefix,
		repoPath: located,
	} = await ports.projects.locate(taskId, signal);
	const root = located ?? settings.repoPath;

	return root ? place(run, root, { key, prefix }) : { error: noRepo(prefix) };
};

// Root and key as claim finds them (ADR 0035); errors are returned unless the step is aborted.
export const customCwd = (
	ports: Ports,
	run: Run,
	settings: Settings,
): Promise<CwdRead> =>
	run.step("custom cwd", async (signal): Promise<CwdRead> => {
		try {
			return await resolve(ports, run, settings, signal);
		} catch (error) {
			if (signal.aborted) {
				throw error;
			}

			return { error: messageOf(error) };
		}
	});
