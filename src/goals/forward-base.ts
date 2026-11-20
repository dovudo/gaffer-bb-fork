import type { Git } from "../git/index.js";
import type { Settings } from "../settings/index.js";

// After a goal's pull request merged on GitHub: the project's base in the server's repository catches up with
// the remote, by fast-forward only (never a force). Returns what happened, in words, for the goal's comment.
export const forwardBase = async (
	git: Git,
	repoPath: string,
	settings: Pick<Settings, "base" | "remote">,
	signal: AbortSignal,
): Promise<string> => {
	const { base, remote } = settings;

	if ((await git.branchOf(repoPath, signal)) !== base) {
		const fetched = await git.exec(
			"git",
			["fetch", remote, `${base}:${base}`],
			repoPath,
			signal,
		);

		return fetched.ok
			? `${base} fast-forwarded to ${remote}/${base}`
			: `${base} was not fast-forwarded: ${fetched.output.trim().slice(-200)}`;
	}

	const fetched = await git.exec(
		"git",
		["fetch", remote, base],
		repoPath,
		signal,
	);

	if (!fetched.ok) {
		return `could not fetch ${remote}/${base}: ${fetched.output.trim().slice(-200)}`;
	}

	if (!(await git.isClean(repoPath, signal))) {
		return `${base} was not fast-forwarded: the main checkout has uncommitted changes`;
	}

	const forward = await git.fastForward(repoPath, "FETCH_HEAD", signal);

	return forward.ok
		? `${base} fast-forwarded to ${remote}/${base}`
		: `${base} was not fast-forwarded: ${forward.output.trim().slice(-200)}`;
};
