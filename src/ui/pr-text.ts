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

// The card's chip text: `PR #12 · open`.
export const prChipText = (pr: { number: number; state: string | null }) =>
	`PR #${pr.number} · ${prStateText(pr.state)}`;

// What a person is asked to do for a stage; empty when the stage has no special caption.
export const stageCaption = (stage: string) =>
	stage === "pr_open" ? "PR waits for a check" : "";
