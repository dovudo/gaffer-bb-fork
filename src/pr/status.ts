import { z } from "zod";
import { ChecksState } from "./checks-state.js";

// The last `gh pr view` of a pull request, as Gaffer keeps it (pr_statuses.data, ADR 0075).
export const prStatus = z.object({
	number: z.number().int(),
	url: z.string(),
	state: z.enum(["OPEN", "CLOSED", "MERGED"]),
	draft: z.boolean(),
	// GitHub's MERGEABLE, CONFLICTING or UNKNOWN (still computing).
	mergeable: z.string(),
	checks: z.enum(ChecksState),
	// Names of the checks that failed.
	failing: z.array(z.string()),
	mergeSha: z.string().nullable(),
});

export type PrStatus = z.infer<typeof prStatus>;

// One entry of statusCheckRollup: a CheckRun (status, conclusion, name) or a StatusContext (state, context).
const rollupItem = z.object({
	name: z.string().nullish(),
	context: z.string().nullish(),
	status: z.string().nullish(),
	conclusion: z.string().nullish(),
	state: z.string().nullish(),
});

export const STATUS_FIELDS =
	"number,url,state,isDraft,mergeable,statusCheckRollup,mergeCommit";

export const statusView = z.object({
	number: z.number().int(),
	url: z.string().min(1),
	state: z.enum(["OPEN", "CLOSED", "MERGED"]),
	isDraft: z.boolean().nullish(),
	mergeable: z.string().nullish(),
	statusCheckRollup: z.array(rollupItem).nullish(),
	mergeCommit: z.object({ oid: z.string() }).nullish(),
});

const FAILED = new Set([
	"FAILURE",
	"TIMED_OUT",
	"CANCELLED",
	"ACTION_REQUIRED",
	"STARTUP_FAILURE",
	"ERROR",
]);
const WAITING = new Set(["PENDING", "EXPECTED", "QUEUED", "IN_PROGRESS"]);

type Item = z.infer<typeof rollupItem>;

const outcomeOf = (item: Item): "failed" | "waiting" | "passed" => {
	const word = (item.conclusion || item.state || "").toUpperCase();

	if (FAILED.has(word)) {
		return "failed";
	}

	if (
		WAITING.has(word) ||
		(item.status !== undefined &&
			item.status !== null &&
			item.status.toUpperCase() !== "COMPLETED" &&
			!item.state)
	) {
		return "waiting";
	}

	return "passed";
};

// The rollup in one word, and the names of the failed checks.
export const checksOf = (
	items: readonly Item[],
): { checks: ChecksState; failing: string[] } => {
	const outcomes = items.map((item) => ({
		name: item.name || item.context || "check",
		outcome: outcomeOf(item),
	}));
	const failing = outcomes
		.filter((item) => item.outcome === "failed")
		.map((item) => item.name);

	if (failing.length > 0) {
		return { checks: ChecksState.Failing, failing };
	}

	if (outcomes.some((item) => item.outcome === "waiting")) {
		return { checks: ChecksState.Pending, failing };
	}

	return {
		checks: outcomes.length > 0 ? ChecksState.Passing : ChecksState.None,
		failing,
	};
};

export const statusOf = (view: z.infer<typeof statusView>): PrStatus => ({
	number: view.number,
	url: view.url,
	state: view.state,
	draft: view.isDraft === true,
	mergeable: view.mergeable || "UNKNOWN",
	...checksOf(view.statusCheckRollup ?? []),
	mergeSha: view.mergeCommit?.oid ?? null,
});
