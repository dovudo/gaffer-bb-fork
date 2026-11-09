import type { Failed, Pr } from "../pr/index.js";
import { createPr, findPr } from "../pr/index.js";
import type { Ports } from "./ports.js";

export type Published = { pr: Pr; created: boolean; reopened: boolean };

type Input = {
	cwd: string;
	base: string;
	branch: string;
	title: string;
	body: string;
};

// Finds the branch's pull request first and creates one only when none is open, so a replay after a
// crash inside `gh pr create`, a second approval after a rework, and a double click all end on one PR.
export const publish = async (
	ports: Ports,
	input: Input,
	signal: AbortSignal,
): Promise<Published | Failed> => {
	const { git } = ports;
	const found = await findPr(git, input.cwd, input.branch, signal);

	if (found && "error" in found) {
		return found;
	}

	if (found?.state === "OPEN") {
		return { pr: found, created: false, reopened: false };
	}

	if (found?.state === "MERGED") {
		return {
			error: `PR #${found.number} of this branch is already merged (${found.url}); mark the task merged or start a new branch`,
		};
	}

	const made = await createPr(
		git,
		input.cwd,
		{
			base: input.base,
			head: input.branch,
			title: input.title,
			body: input.body,
		},
		signal,
	);

	return "error" in made
		? made
		: { pr: made, created: true, reopened: found !== null };
};
