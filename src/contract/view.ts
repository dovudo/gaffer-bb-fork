import { isWant, WANT_MARK } from "./priority.js";
import type { Stored } from "./record.js";
import { type Contract, CriterionStatus } from "./types.js";

const MARK: Record<CriterionStatus, string> = {
	[CriterionStatus.Pending]: "[ ]",
	[CriterionStatus.Passed]: "[x]",
	[CriterionStatus.Failed]: "[!]",
};

export const statusMark = (status: CriterionStatus) => MARK[status];

// "2 of 3 passed" for a header line; the same words in the CLI and the detail panel.
export const progressLine = (value: Contract): string => {
	const passed = value.criteria.filter(
		(item) => item.status === CriterionStatus.Passed,
	).length;
	const failed = value.criteria.filter(
		(item) => item.status === CriterionStatus.Failed,
	).length;

	return `${passed} of ${value.criteria.length} passed${failed > 0 ? `, ${failed} failed` : ""}`;
};

// What `contract show` prints.
export const contractText = (key: string, stored: Stored): string => {
	const value = stored.contract;
	const lines = [
		`${key} contract: ${progressLine(value)}`,
		"",
		`Goal: ${value.goal}`,
		"",
		"Criteria:",
		...value.criteria.flatMap((item) => [
			`  ${statusMark(item.status)} ${item.id} ${item.text}${isWant(item) ? WANT_MARK : ""}`,
			`      check (${item.check.kind}): ${item.check.how}`,
			...(item.evidence ? [`      evidence: ${item.evidence}`] : []),
		]),
	];

	const lists: [string, string[]][] = [
		["Gates", value.gates.map((item) => `${item.kind}: ${item.note}`)],
		["Out of scope", value.outOfScope],
		["Assumptions", value.assumptions],
	];

	for (const [title, items] of lists) {
		if (items.length > 0) {
			lines.push("", `${title}:`, ...items.map((item) => `  - ${item}`));
		}
	}

	if (value.runbook) {
		lines.push("", `Runbook: ${value.runbook}`);
	}

	return lines.join("\n");
};
