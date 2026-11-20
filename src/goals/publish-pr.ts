import type { Git } from "../git/index.js";
import {
	createPr,
	editPrBody,
	type Failed,
	type PrStatus,
	viewStatus,
} from "../pr/index.js";

type Text = { base: string; branch: string; title: string; body: string };

// The goal's one pull request after a push (ADR 0075): the known one, else an open one of the branch, else a new
// draft. The body is rewritten on an open one. A known one that is closed or merged is left alone: the watch
// reports it, and no second pull request is opened behind the owner's back.
export const ensureGoalPr = async (
	git: Git,
	cwd: string,
	known: { number: number } | null,
	text: Text,
	signal: AbortSignal,
): Promise<{ status: PrStatus; opened: boolean } | Failed> => {
	const found = await viewStatus(
		git,
		cwd,
		known ? String(known.number) : text.branch,
		signal,
	);

	if (found && "error" in found) {
		return found;
	}

	if (found && (found.state === "OPEN" || known)) {
		if (found.state !== "OPEN") {
			return { status: found, opened: false };
		}

		const edited = await editPrBody(git, cwd, found.number, text.body, signal);

		return "error" in edited ? edited : { status: found, opened: false };
	}

	const created = await createPr(
		git,
		cwd,
		{ ...text, head: text.branch, draft: true },
		signal,
	);

	if ("error" in created) {
		return created;
	}

	const status = await viewStatus(git, cwd, String(created.number), signal);

	if (status === null) {
		return { error: `gh pr view found no PR #${created.number}` };
	}

	return "error" in status ? status : { status, opened: true };
};
