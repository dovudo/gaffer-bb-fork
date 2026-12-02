import { describe, expect, it } from "vitest";
import { decisionBrief } from "./decision-brief.js";
import { TPOPS8, TPOPS8_QUESTION } from "./decision-fixtures.js";
import { briefQuestionId, showsDecisionCard } from "./decision-shown.js";
import {
	answerNote,
	SubmitCall,
	submission,
	submitLabel,
} from "./decision-submit.js";
import { LaneId } from "./lane-table.js";

const question = decisionBrief(TPOPS8);
const result = decisionBrief({ ...TPOPS8, questions: [] });

describe("submission", () => {
	it("answers the question and starts the next round with the answer when it only waits", () => {
		expect(submission(question, null, " в report_import ")).toEqual({
			call: SubmitCall.Answer,
			questionId: 6,
			text: "в report_import",
			next: {
				effect: "rework",
				comment: "Ответ на вопрос #6: в report_import",
			},
		});
		expect(submitLabel(question, null)).toBe("Ответить и продолжить");
		expect(briefQuestionId(question)).toBe(6);
		expect(briefQuestionId(result)).toBeNull();
	});

	it("sends nothing without an option or text", () => {
		expect(submission(question, null, "  ")).toBeNull();
	});

	it("runs a picked stage action, with the text only when it needs one", () => {
		expect(submission(result, "accept", "ignored")).toEqual({
			call: SubmitCall.Effect,
			effect: "accept",
		});
		expect(submitLabel(result, "accept")).toBe("Принять результат");
		expect(submission(result, null, "добавь тест")).toEqual({
			call: SubmitCall.Effect,
			effect: "rework",
			comment: "добавь тест",
		});
	});
});

describe("submission of an agent's option", () => {
	const brief = decisionBrief({
		...TPOPS8,
		questions: [
			{
				...TPOPS8_QUESTION,
				options: [
					{ label: "report_import", consequence: "a" },
					{ label: "router", consequence: "b" },
				],
				recommended: 1,
			},
		],
	});

	it("answers with the option's label, and the text as its explanation", () => {
		expect(submission(brief, "choice-1", "")).toMatchObject({
			call: SubmitCall.Answer,
			text: "Выбран вариант: router",
		});
		expect(submission(brief, "choice-0", " и тест ")).toMatchObject({
			text: "Выбран вариант: report_import\nи тест",
			next: {
				effect: "rework",
				comment: "Ответ на вопрос #6: Выбран вариант: report_import\nи тест",
			},
		});
		expect(submitLabel(brief, "choice-0")).toBe("Ответить и продолжить");
	});
});

describe("showsDecisionCard", () => {
	it("shows for the Needs you lane and for a parked task before the layout loads", () => {
		expect(showsDecisionCard({ stage: "check" }, LaneId.NeedsYou)).toBe(true);
		expect(showsDecisionCard({ stage: "needs_human" }, undefined)).toBe(true);
		expect(showsDecisionCard({ stage: "building" }, LaneId.Working)).toBe(
			false,
		);
	});
});

describe("answerNote", () => {
	it("says where the answer went, and that a round started", () => {
		expect(answerNote("next_round", true)).toMatch(/новый раунд/);
		expect(answerNote("next_round", false)).toMatch(/следующего раунда/);
		expect(answerNote("resumed", false)).toMatch(/продолжается/);
		expect(answerNote("live", false)).toMatch(/тред/);
	});
});
