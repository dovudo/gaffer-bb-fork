import { describe, expect, it } from "vitest";
import { Column } from "../board/ui.js";
import { deleteCopy, revertCopy, stopCopy } from "./danger-copy.js";
import { STOP_CHOICES } from "./stop-choices.js";

describe("the confirmations of stop, delete and revert", () => {
	it("says what a stop loses and where the task goes, with the choice as the button", () => {
		const [stop, , cancel] = STOP_CHOICES;

		expect(stop && stopCopy(stop, Column.Building)).toEqual({
			sentence:
				"The running build stops and its uncommitted work is lost. The branch is kept. The task waits in To start until you start it again.",
			confirm: "Stop agent",
			dismiss: "Cancel",
			destructive: false,
		});
		expect(cancel && stopCopy(cancel, Column.Review).dismiss).toBe("Keep task");
	});

	it("offers Delete anyway after a refusal and names the reverted range", () => {
		expect(deleteCopy(true).confirm).toBe("Delete anyway");
		expect(deleteCopy(false).confirm).toBe("Delete task");
		expect(
			revertCopy({ base: "a".repeat(40), tip: "b".repeat(40) }).sentence,
		).toBe(
			`A revert commit for ${"a".repeat(12)}..${"b".repeat(12)} is pushed to the base branch.`,
		);
	});
});
