import { type Described, make, short } from "./describe-make.js";
import { explainStop, plainCycles } from "./explain.js";
import type { RawEvent } from "./types.js";

const runItem = (detail: string | null) => {
	const [, step, runId, threadId] = (detail ?? "").split(" ");
	const title =
		step === "plan"
			? "Plan started"
			: step === "resolve"
				? "Conflict resolution started"
				: "Build started";

	return make(title, "agent", "neutral", null, runId ?? null, threadId ?? null);
};

const revertConflict = (detail: string | null) =>
	`Revert parked: ${(detail ?? "").split("\n")[0]?.slice(0, 80)}`.replace(
		/: $/,
		"",
	);

export const special = (
	raw: RawEvent,
	detail: string | null,
): Described | null => {
	switch (raw.event) {
		case "run":
			return runItem(detail);
		case "spawned":
			return make("Thread started", "gaffer", "neutral", null, null, detail);
		case "verify-started":
			return make("Checks started", "gaffer", "neutral", short(detail));
		case "claim-started":
			return make(
				detail ? "Installing dependencies" : "Preparing the worktree",
				"gaffer",
				"neutral",
				detail || null,
			);
		case "claim-ready":
			return make("Worktree ready", "gaffer", "neutral", short(detail));
		case "triage":
			return make(
				"Triaged",
				"agent",
				detail?.startsWith("failed") ? "warn" : "neutral",
				detail,
			);
		case "needs-human":
			return make(explainStop(detail ?? "").title, "gaffer", "bad", detail);
		case "broken-deps":
			return make(
				"Stopped: dependency problem",
				"gaffer",
				"bad",
				detail && plainCycles(detail),
			);
		case "approval-rejected":
			return make(
				detail?.startsWith("stale:")
					? "Old approval ignored"
					: "Approval ignored: not from you",
				"gaffer",
				"warn",
				detail,
			);
		case "merged":
			return make(
				"Merged into main",
				"gaffer",
				"good",
				short(detail?.split(" ")[0]),
			);
		case "merge-range":
			return make(
				"Merged range recorded",
				"gaffer",
				"neutral",
				detail
					? detail
							.split(" ")
							.map((sha) => sha.slice(0, 12))
							.join("..")
					: null,
			);
		case "revert-conflict":
			return make(revertConflict(detail), "gaffer", "bad", detail);
		case "reverted":
			return make(
				`Reverted by ${(detail ?? "").slice(0, 12)}`.trim(),
				"gaffer",
				"good",
				null,
			);
		default:
			return null;
	}
};
