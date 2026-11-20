import type { Git } from "../git/index.js";
import { ghFailure, tailOf } from "./failure.js";
import {
	type PrStatus,
	STATUS_FIELDS,
	statusOf,
	statusView,
} from "./status.js";
import type { Failed } from "./types.js";

// The pull request of a branch, number or url with its checks, draft flag and mergeability: null when there is
// none, Failed when gh could not tell. Read only.
export const viewStatus = async (
	git: Git,
	cwd: string,
	ref: string,
	signal: AbortSignal,
): Promise<PrStatus | null | Failed> => {
	const result = await git.exec(
		"gh",
		["pr", "view", ref, "--json", STATUS_FIELDS],
		cwd,
		signal,
	);

	if (!result.ok) {
		return /no pull requests? found/i.test(result.output)
			? null
			: { error: ghFailure("gh pr view", result) };
	}

	try {
		return statusOf(statusView.parse(JSON.parse(result.stdout)));
	} catch {
		return {
			error: `gh pr view returned an unintelligible answer: ${tailOf(result.stdout)}`,
		};
	}
};
