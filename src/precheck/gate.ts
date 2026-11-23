import type { Contract } from "../contract/index.js";
import type { BoardData, PreCheck } from "../flow/index.js";
import { contractCaveats, unprovenMusts } from "./criteria.js";
import { marksOf } from "./marks.js";
import { type Applies, ReviewMark } from "./types.js";

// What the check before Review reads at the evaluator's `done` (ADR 0083): the task's data, the commit the evaluator
// judged, the contract as it recorded it, its drift, the flow's marks, open blocking questions and an open gate.
export type GateInput = {
	data: BoardData;
	judged: string | null;
	contract: Contract;
	majorDrift: boolean;
	driftNote: string | null;
	minorDrift: boolean;
	applies: Applies;
	blocking: number;
	// Why the owner has a step of their own (a gate, ADR 0056); null when none.
	ownerStep: string | null;
};

export type Gate =
	| { passed: true; record: PreCheck }
	| { passed: false; reason: string };

const short = (sha: string | null | undefined) =>
	sha ? sha.slice(0, 7) : "без коммита";

const evaluatorReason = (input: GateInput): string => {
	const reviewed = input.data.review?.reviewedSha;
	const unproven = unprovenMusts(input.contract);

	if (reviewed && input.judged !== null && input.judged !== reviewed) {
		return `evaluator смотрел ${short(input.judged)}, а проверки — ${short(reviewed)}`;
	}

	return `evaluator — нет доказательства по критериям ${unproven.join(", ")}`;
};

// The reasons the task may not enter Review, in the card's order; empty when it may.
const reasonsOf = (input: GateInput): string[] => {
	const marks = marksOf({
		data: { ...input.data, judgedDone: { sha: input.judged } },
		applies: input.applies,
		contract: input.contract,
		blocking: input.blocking,
	});
	const sha = short(input.data.review?.reviewedSha);
	const failed = (mark: ReviewMark) => mark === ReviewMark.Failed;

	return [
		...(failed(marks.checks)
			? [
					input.data.review
						? `проверки не зелёные на ${sha}`
						: "нет результата проверок",
				]
			: []),
		...(failed(marks.ai) ? [`AI review не пройден для ${sha}`] : []),
		...(failed(marks.evaluator) ? [evaluatorReason(input)] : []),
		...(input.majorDrift
			? [`evaluator — дрейф: ${input.driftNote ?? "работа вне задачи"}`]
			: []),
		...(failed(marks.questions) ? ["открыт блокирующий вопрос"] : []),
	];
};

// The check before Review (ADR 0083). Passed: the commit and the caveats the card shows; else one reason line.
export const preReview = (input: GateInput): Gate => {
	const reasons = reasonsOf(input);

	if (reasons.length > 0) {
		return { passed: false, reason: reasons.join("; ") };
	}

	return {
		passed: true,
		record: {
			sha: input.data.review?.reviewedSha ?? input.judged,
			caveats: [
				...(input.ownerStep ? [`нужен ваш шаг: ${input.ownerStep}`] : []),
				...contractCaveats(input.contract),
				...(input.minorDrift
					? [`мелкий дрейф: ${input.driftNote ?? "см. комментарий evaluator"}`]
					: []),
			],
		},
	};
};

// The notice on the card and the comment of a return (ADR 0083).
export const returnText = (reason: string, round: number, maxRounds: number) =>
	`Не прошла проверку перед Review: ${reason}. Возвращена в работу, круг ${round}/${maxRounds}`;

// The stop when the rounds are used up: the task goes to the owner (Needs you).
export const exhaustedText = (reason: string, maxRounds: number) =>
	`Не прошла проверку перед Review: ${reason}. Круги исчерпаны (${maxRounds}/${maxRounds})`;
