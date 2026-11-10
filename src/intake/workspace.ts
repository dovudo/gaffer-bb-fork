import {
	baseRefOf,
	cloneForPlanner,
	fetchBase,
	plannerDirOf,
	quoted,
	removePlannerDir,
	verifyClone,
} from "../effects/index.js";
import type { Git } from "../git/index.js";
import type { Settings } from "../settings/index.js";
import type { Workspace } from "./types.js";

// Where the interviewer will work, decided before anything is made so a failed start can still clean up.
// A repository project gets a private clone of its base; one without a repository has nothing to clone, so
// the interviewer reads the project's own working directory.
export const workspaceFor = (
	id: string,
	settings: Settings,
	repoPath: string | null,
): Workspace => {
	const root = settings.worktreeRoot.replace(/\/+$/, "");

	return repoPath
		? { root, directory: plannerDirOf(root, id), clone: true }
		: { root, directory: root, clone: false };
};

// The clone has no remote, no hooks and shares nothing with the repository, and is verified before the model
// starts: a model that ignores "read only" or obeys hostile text in the repository cannot touch the project's
// refs, hooks or config.
export const prepareWorkspace = async (
	git: Git,
	workspace: Workspace,
	input: { settings: Settings; repoPath: string | null },
	signal: AbortSignal,
): Promise<void> => {
	const { repoPath, settings } = input;

	if (!workspace.clone || !repoPath) {
		const made = await git.run(
			`mkdir -p ${quoted(workspace.root)}`,
			"/",
			signal,
		);

		if (!made.ok) {
			throw new Error(made.output.trim() || "mkdir failed");
		}

		return;
	}

	const ports = { git };

	await fetchBase(ports, repoPath, settings, signal);

	const sha = await git.revParse(baseRefOf(settings), repoPath, signal);
	const clone = {
		repoPath,
		root: workspace.root,
		directory: workspace.directory,
		sha,
	};

	await cloneForPlanner(ports, clone, signal);
	await verifyClone(ports, clone, signal);
};

// Deletes the clone; a project's own directory is never touched.
export const removeWorkspace = async (
	git: Git,
	workspace: Workspace,
	signal: AbortSignal,
): Promise<void> => {
	if (workspace.clone) {
		await removePlannerDir(
			{ git },
			workspace.root,
			workspace.directory,
			signal,
		);
	}
};
