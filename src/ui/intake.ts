import {
	CheckKind,
	type Draft,
	GateKind,
	Priority,
} from "../contract/index.js";
import { type Brief, IntakeStatus } from "../intake/types.js";
import type { IntakeView } from "../intake/view.js";

const TITLE_CHARS = 80;

// "Skip interview": a backlog task with no contract. The title is the first line of what the person wrote
// (cut at 80 characters); the description is the whole text whenever the title is not all of it.
export const skipTaskDraft = (text: string) => {
	const lines = text.trim().split("\n");
	const first = (lines[0] ?? "").trim();
	const title =
		first.length > TITLE_CHARS ? `${first.slice(0, TITLE_CHARS - 1)}…` : first;
	const whole = text.trim();

	return { title, description: whole === title ? "" : whole };
};

// What the window shows for a session: the start form (no session), the model starting, a start that failed,
// the interview, the brief to review, or the end.
export enum Step {
	Form = "form",
	Starting = "starting",
	Failed = "failed",
	Interview = "interview",
	Review = "review",
	Done = "done",
	Gone = "gone",
}

export const stepOf = (view: IntakeView | null): Step => {
	if (view === null) {
		return Step.Form;
	}

	switch (view.status) {
		case IntakeStatus.Failed:
			return Step.Failed;
		case IntakeStatus.Proposed:
			return Step.Review;
		case IntakeStatus.Approved:
			return Step.Done;
		case IntakeStatus.Discarded:
			return Step.Gone;
		default:
			return view.threadId === null ? Step.Starting : Step.Interview;
	}
};

// The model asks at most 8 questions by the skill's rule; the card shows how far along it is.
export const MAX_QUESTIONS = 8;

// One option or a line per row in a textarea; blank lines are dropped.
export const linesOf = (text: string): string[] =>
	text
		.split("\n")
		.map((line) => line.trim())
		.filter((line) => line !== "");

export const nextCriterionId = (brief: Brief): string => {
	const taken = new Set(brief.contract.criteria.map((item) => item.id));
	let number = brief.contract.criteria.length + 1;

	while (taken.has(`c${number}`)) {
		number += 1;
	}

	return `c${number}`;
};

type Criterion = Draft["criteria"][number];

const withContract = (brief: Brief, patch: Partial<Draft>): Brief => ({
	...brief,
	contract: { ...brief.contract, ...patch },
});

export const addCriterion = (brief: Brief): Brief =>
	withContract(brief, {
		criteria: [
			...brief.contract.criteria,
			{
				id: nextCriterionId(brief),
				text: "",
				priority: Priority.Must,
				check: { kind: CheckKind.Inspect, how: "" },
			},
		],
	});

export const editCriterion = (
	brief: Brief,
	index: number,
	patch: Partial<Criterion>,
): Brief =>
	withContract(brief, {
		criteria: brief.contract.criteria.map((item, at) =>
			at === index ? { ...item, ...patch } : item,
		),
	});

// A removed criterion is no longer "proposed by the model".
export const removeCriterion = (brief: Brief, index: number): Brief => {
	const gone = brief.contract.criteria[index]?.id;

	return {
		...withContract(brief, {
			criteria: brief.contract.criteria.filter((_, at) => at !== index),
		}),
		proposedCriteria: brief.proposedCriteria.filter((id) => id !== gone),
	};
};

export const addGate = (brief: Brief): Brief =>
	withContract(brief, {
		gates: [...brief.contract.gates, { kind: GateKind.Deploy, note: "" }],
	});

export const editGate = (
	brief: Brief,
	index: number,
	patch: Partial<Draft["gates"][number]>,
): Brief =>
	withContract(brief, {
		gates: brief.contract.gates.map((item, at) =>
			at === index ? { ...item, ...patch } : item,
		),
	});

export const removeGate = (brief: Brief, index: number): Brief =>
	withContract(brief, {
		gates: brief.contract.gates.filter((_, at) => at !== index),
	});

// How many criteria the model added on its own and the person has not removed.
export const proposedCount = (brief: Brief): number =>
	brief.contract.criteria.filter((item) =>
		brief.proposedCriteria.includes(item.id),
	).length;
