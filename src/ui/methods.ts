import { isWant, Priority } from "../contract/index.js";
import { Icom, icomPresent } from "../intake/icom.js";
import type { Brief } from "../intake/types.js";
import { editCriterion } from "./intake.js";

// The MUST / WANT toggle of a criterion in the brief editor (ADR 0062).
export const togglePriority = (brief: Brief, index: number): Brief => {
	const current = brief.contract.criteria[index];

	return current
		? editCriterion(brief, index, {
				priority: isWant(current) ? Priority.Must : Priority.Want,
			})
		: brief;
};

export const priorityLabel = (item: { priority: Priority }): string =>
	isWant(item) ? "Want" : "Must";

export type IcomGroup = {
	part: Icom;
	title: string;
	hint: string;
	// False: the brief does not cover this part yet.
	present: boolean;
	items: string[];
};

const HINT: Record<Icom, string> = {
	[Icom.Inputs]: "What exists and is given",
	[Icom.Controls]: "Constraints: boundaries, gates, assumptions",
	[Icom.Outputs]: "Deliverables: what must be true when done",
	[Icom.Mechanisms]: "Who or what does the work, and how it is verified",
};

// The brief card's four IDEF0 groups, built from the fields the brief already has.
export const icomGroups = (brief: Brief): IcomGroup[] => {
	const { contract } = brief;
	const present = icomPresent(brief);
	const runbook = contract.runbook?.trim();
	const items: Record<Icom, string[]> = {
		[Icom.Inputs]: brief.description.trim() ? [brief.description.trim()] : [],
		[Icom.Controls]: [
			...contract.outOfScope.map((line) => `Out of scope: ${line}`),
			...contract.gates.map((gate) => `Gate (${gate.kind}): ${gate.note}`),
			...contract.assumptions.map((line) => `Assumption: ${line}`),
		],
		[Icom.Outputs]: contract.criteria.map(
			(item) => `${item.id} ${item.text}${isWant(item) ? " (want)" : ""}`,
		),
		[Icom.Mechanisms]: [
			...(runbook ? [`Runbook: ${runbook}`] : []),
			...contract.criteria.map(
				(item) =>
					`${item.id} is checked by ${item.check.kind}: ${item.check.how}`,
			),
		],
	};

	return Object.values(Icom).map((part) => ({
		part,
		title: part,
		hint: HINT[part],
		present: present[part],
		items: items[part],
	}));
};

// One line per risk: the reason and what handles it.
export const riskLines = (brief: Brief): string[] =>
	brief.risks.map((item) => `${item.risk} (handled by ${item.handledBy})`);
