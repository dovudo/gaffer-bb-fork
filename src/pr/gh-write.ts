import type { Git } from "../git/index.js";
import type { MergeMethod } from "../settings/index.js";
import { ghFailure } from "./failure.js";
import type { Failed } from "./types.js";

type Done = Failed | { ok: true };

const gh = async (
	git: Git,
	cwd: string,
	args: string[],
	what: string,
	signal: AbortSignal,
): Promise<Done> => {
	const result = await git.exec("gh", args, cwd, signal);

	return result.ok ? { ok: true } : { error: ghFailure(what, result) };
};

// Replaces the body of a pull request (a goal's checklist after a task merged, ADR 0075).
export const editPrBody = (
	git: Git,
	cwd: string,
	number: number,
	body: string,
	signal: AbortSignal,
) =>
	gh(
		git,
		cwd,
		["pr", "edit", String(number), "--body", body],
		"gh pr edit",
		signal,
	);

// Takes a pull request out of draft.
export const markPrReady = (
	git: Git,
	cwd: string,
	number: number,
	signal: AbortSignal,
) => gh(git, cwd, ["pr", "ready", String(number)], "gh pr ready", signal);

// Merges a pull request on GitHub with the project's method; the branch stays (Gaffer never deletes one).
export const mergePr = (
	git: Git,
	cwd: string,
	number: number,
	method: MergeMethod,
	signal: AbortSignal,
) =>
	gh(
		git,
		cwd,
		["pr", "merge", String(number), `--${method}`],
		"gh pr merge",
		signal,
	);
