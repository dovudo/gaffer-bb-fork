import type { Brief } from "../intake/types.js";
import { riskLines } from "./methods.js";

// The brief laid out for reading, not editing: what the owner has to read before approving comes first (the goal,
// the conditions of done, what the pipeline will not do), the context behind it is folded away.
export type ReviewCriterion = {
	id: string;
	text: string;
	how: string;
	kind: string;
	want: boolean;
	added: boolean;
};

export type BriefReview = {
	goal: string;
	criteria: ReviewCriterion[];
	musts: number;
	// Criteria the interviewer added on its own, marked in the list.
	addedCount: number;
	wants: number;
	gates: { kind: string; note: string }[];
	outOfScope: string[];
	// Folded away by default: the description, assumptions, risks and the runbook.
	more: { label: string; lines: string[] }[];
};

const KIND_WORD: Record<string, string> = {
	command: "a command",
	inspect: "an inspection",
	owner: "you",
};

export const howCheckedWord = (kind: string) => KIND_WORD[kind] ?? kind;

export const reviewOf = (brief: Brief): BriefReview => {
	const { contract } = brief;
	const criteria = contract.criteria.map((item) => ({
		id: item.id,
		text: item.text,
		how: item.check.how,
		kind: item.check.kind,
		want: item.priority === "want",
		added: brief.proposedCriteria.includes(item.id),
	}));
	const more = [
		{
			label: "Context",
			lines: brief.description.trim() ? [brief.description.trim()] : [],
		},
		{ label: "Assumptions", lines: contract.assumptions },
		{ label: "Risks the interviewer considered", lines: riskLines(brief) },
		{
			label: "Runbook",
			lines: contract.runbook?.trim() ? [contract.runbook.trim()] : [],
		},
	].filter((section) => section.lines.length > 0);

	return {
		goal: contract.goal,
		criteria,
		musts: criteria.filter((item) => !item.want).length,
		addedCount: criteria.filter((item) => item.added).length,
		wants: criteria.filter((item) => item.want).length,
		gates: contract.gates.map((item) => ({ kind: item.kind, note: item.note })),
		outOfScope: contract.outOfScope,
		more,
	};
};
