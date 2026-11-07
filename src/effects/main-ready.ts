import type { Ports } from "./ports.js";

// Why the main checkout cannot take a merge or a revert onto `branch`, or null when it can.
export const mainBlocker = async (
	ports: Ports,
	branch: string,
	repoPath: string,
	signal: AbortSignal,
) => {
	if ((await ports.git.branchOf(repoPath, signal)) !== branch) {
		return `main checkout is not on ${branch}`;
	}

	return (await ports.git.isClean(repoPath, signal))
		? null
		: "main checkout is dirty";
};
