// How a pull request's gh state reads on a card and in the detail (ADR 0042).
export const prStateText = (state: string | null) => {
	switch (state) {
		case "OPEN":
			return "open";
		case "MERGED":
			return "merged";
		case "CLOSED":
			return "closed unmerged";
		default:
			return "status not checked";
	}
};

const CHECKS: Record<string, string | null> = {
	pending: "checks running",
	passing: "checks passing",
	failing: "checks failing",
	none: null,
};

// The card's chip text: `PR #12 · open`; an open pull request that was checked (ADR 0075) says draft or
// ready, GitHub's checks and a conflict instead: `PR #12 · draft · checks passing · conflicts with base`.
export const prChipText = (pr: {
	number: number;
	state: string | null;
	checks?: string | undefined;
	draft?: boolean | undefined;
	mergeable?: string | undefined;
}) =>
	pr.draft === undefined
		? `PR #${pr.number} · ${prStateText(pr.state)}`
		: [
				`PR #${pr.number}`,
				pr.draft ? "draft" : "ready",
				CHECKS[pr.checks ?? "none"] ?? null,
				pr.mergeable === "CONFLICTING" ? "conflicts with base" : null,
			]
				.filter((part) => part !== null)
				.join(" · ");

// What a person is asked to do for a stage; empty when the stage has no special caption.
export const stageCaption = (stage: string) =>
	stage === "pr_open" ? "PR waits for a check" : "";
