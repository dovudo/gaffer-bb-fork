import type { AcceptCounts } from "../../src/ui/index.js";
import { Phase } from "./types.js";

// Counting down while seconds are left, applying while busy, done once a run has a summary, else asking.
export const phaseOf = (
	left: number | null,
	busy: boolean,
	summary: AcceptCounts | null,
) => {
	if (left !== null) {
		return Phase.Wait;
	}

	if (busy) {
		return Phase.Run;
	}

	return summary ? Phase.Done : Phase.Ask;
};
