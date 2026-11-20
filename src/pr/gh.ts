import { z } from "zod";
import type { Git } from "../git/index.js";
import { ghFailure, pushFailure, tailOf } from "./failure.js";
import type { Failed, Pr, PrInput } from "./types.js";

const FIELDS = "url,number,state,mergeCommit,baseRefName";

const view = z.object({
	url: z.string().min(1),
	number: z.number().int(),
	state: z.enum(["OPEN", "CLOSED", "MERGED"]),
	mergeCommit: z.object({ oid: z.string() }).nullish(),
	baseRefName: z.string().nullish(),
});

// The gh program, the remote and gh's login all work on the project's machine, before anything is pushed:
// a read-only `gh pr view` shows a missing login or an unreachable API without a half-done delivery.
export const preflight = async (
	git: Git,
	cwd: string,
	remote: string,
	branch: string,
	signal: AbortSignal,
): Promise<Failed | { ok: true }> => {
	const version = await git.exec("gh", ["--version"], cwd, signal);

	if (!version.ok) {
		return { error: ghFailure("gh --version", version) };
	}

	const url = await git.exec("git", ["remote", "get-url", remote], cwd, signal);

	if (!url.ok) {
		return {
			error: `the project repository has no remote "${remote}": add it (git remote add ${remote} <url>) or set another one with settings set --remote`,
		};
	}

	const found = await findPr(git, cwd, branch, signal);

	return found && "error" in found ? found : { ok: true };
};

export const pushBranch = async (
	git: Git,
	cwd: string,
	remote: string,
	branch: string,
	signal: AbortSignal,
): Promise<Failed | { ok: true }> => {
	const result = await git.exec(
		"git",
		["push", "-u", remote, branch],
		cwd,
		signal,
	);

	return result.ok ? { ok: true } : { error: pushFailure(remote, result) };
};

// The pull request of a branch or url: null when there is none, Failed when gh could not tell.
export const findPr = async (
	git: Git,
	cwd: string,
	ref: string,
	signal: AbortSignal,
): Promise<Pr | null | Failed> => {
	const result = await git.exec(
		"gh",
		["pr", "view", ref, "--json", FIELDS],
		cwd,
		signal,
	);

	if (!result.ok) {
		return /no pull requests? found/i.test(result.output)
			? null
			: { error: ghFailure("gh pr view", result) };
	}

	try {
		const parsed = view.parse(JSON.parse(result.stdout));

		return {
			url: parsed.url,
			number: parsed.number,
			state: parsed.state,
			mergeSha: parsed.mergeCommit?.oid ?? null,
			base: parsed.baseRefName ?? null,
		};
	} catch {
		return {
			error: `gh pr view returned an unintelligible answer: ${tailOf(result.stdout)}`,
		};
	}
};

// Creates the pull request and reads it back. An "already exists" refusal (a race, or a replay after
// a crash inside gh) reuses the existing one instead of failing.
export const createPr = async (
	git: Git,
	cwd: string,
	input: PrInput,
	signal: AbortSignal,
): Promise<Pr | Failed> => {
	const result = await git.exec(
		"gh",
		[
			"pr",
			"create",
			"--base",
			input.base,
			"--head",
			input.head,
			"--title",
			input.title,
			"--body",
			input.body,
			...(input.draft ? ["--draft"] : []),
		],
		cwd,
		signal,
	);

	if (!result.ok && !/already exists/i.test(result.output)) {
		return { error: ghFailure("gh pr create", result) };
	}

	const found = await findPr(git, cwd, input.head, signal);

	return (
		found ?? {
			error:
				"gh pr create reported success, but no PR was found for the branch",
		}
	);
};
