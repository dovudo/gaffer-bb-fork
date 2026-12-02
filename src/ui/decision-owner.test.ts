import { describe, expect, it } from "vitest";
import { TP6_BRIEF } from "../briefer/fixtures-tp6.js";
import { TPOPS8_BRIEF } from "../briefer/fixtures-tpops8.js";
import { brief } from "../briefer/schema.js";
import { BriefState } from "../store/brief-state.js";
import { KANBAN_PARKED, KANBAN_REVIEW, TPG2, TPG4 } from "./accept-fixtures.js";
import { commentNeeded } from "./comment-needed.js";
import { decisionBrief } from "./decision-brief.js";
import {
	action,
	OPS_CHECK,
	SOL_PARKED,
	TP7,
	TPOPS8,
} from "./decision-fixtures.js";
import {
	failedBrief,
	ownerSubmission,
	preparingBrief,
	readyBrief,
	stageOptions,
	waitedRu,
} from "./decision-owner.js";
import { SubmitCall } from "./decision-submit.js";

const tpops8 = brief.parse(TPOPS8_BRIEF);
const tp6 = brief.parse(TP6_BRIEF);
const view = (state: BriefState) => ({
	state,
	since: 1,
	brief: state === BriefState.Ready ? tpops8 : null,
});

describe("the briefer's decision card (ADR 0069)", () => {
	it("shows a ready brief, and says one is being made while it is queued or running", () => {
		expect(readyBrief(view(BriefState.Ready))).toBe(tpops8);
		expect(readyBrief(view(BriefState.Running))).toBeNull();
		expect(readyBrief(null)).toBeNull();
		expect(preparingBrief(view(BriefState.Queued))).toBe(true);
		expect(preparingBrief(view(BriefState.Running))).toBe(true);
		expect(preparingBrief(view(BriefState.Failed))).toBe(false);
	});

	it("says why a brief failed, and nothing for one that did not", () => {
		expect(
			failedBrief({
				...view(BriefState.Failed),
				error: "no briefer model is available",
			}),
		).toBe("Разбор не получился: no briefer model is available");
		expect(failedBrief(view(BriefState.Failed))).toBe(
			"Разбор не получился: причина не записана",
		);
		expect(failedBrief(view(BriefState.Ready))).toBeNull();
		expect(failedBrief(null)).toBeNull();
	});

	it("answers TPOPS-8's open question with the option's message, then starts the round with it", () => {
		const fallback = decisionBrief(TPOPS8);
		const option = tpops8.options[0];

		expect(
			option &&
				ownerSubmission(
					fallback,
					OPS_CHECK,
					option,
					"Встраивай в report_import.",
				),
		).toEqual({
			call: SubmitCall.Answer,
			questionId: 6,
			text: "Встраивай в report_import.",
			next: {
				effect: "rework",
				comment: "Ответ на вопрос #6: Встраивай в report_import.",
			},
		});
	});

	it("runs an action that takes no text without one", () => {
		const fallback = decisionBrief(TPOPS8);
		const later = tpops8.options[2];

		expect(later && ownerSubmission(fallback, OPS_CHECK, later, "")).toEqual({
			call: SubmitCall.Effect,
			effect: "backlog",
		});
	});

	it("gives a parked task's agent the message through its answer action, and retries without text", () => {
		const fallback = decisionBrief(TP7);
		const [answer, retry] = tp6.options;

		expect(
			answer &&
				ownerSubmission(fallback, SOL_PARKED, answer, "Исправь находки."),
		).toEqual({
			call: SubmitCall.Effect,
			effect: "answer",
			comment: "Исправь находки.",
		});
		expect(retry && ownerSubmission(fallback, SOL_PARKED, retry, "")).toEqual({
			call: SubmitCall.Effect,
			effect: "aiRetry",
		});
	});
});

describe("an option that needs text never goes without it", () => {
	// No owner question is open: the option runs its own action.
	const fallback = { ...decisionBrief(TPOPS8), answer: null };

	it("sends the built-in rework (TPG-2) the option's own words when the brief left its message empty", () => {
		const rework = TPG2.options[0];

		expect(
			rework && ownerSubmission(fallback, KANBAN_REVIEW, rework, ""),
		).toEqual({
			call: SubmitCall.Effect,
			effect: "rework",
			comment:
				"Доработать недостающие проверки: Вы пишете агенту, что добавить: тесты сбоев отправки и итоговой проверки получателей; стенд всё равно недоступен.",
		});
	});

	it("sends the brief's message when there is one, and nothing with an action that takes no text", () => {
		const rework = TPG2.options[0];
		const investigate = TPG4.options[0];

		expect(
			rework &&
				ownerSubmission(fallback, KANBAN_REVIEW, rework, "  Добавь тесты.  "),
		).toMatchObject({ comment: "Добавь тесты." });
		expect(
			investigate && ownerSubmission(fallback, KANBAN_PARKED, investigate, ""),
		).toEqual({ call: SubmitCall.Effect, effect: "investigate" });
	});

	it("knows which actions take text: a spec change request and the built-in rework", () => {
		expect(commentNeeded(action("rework", { builtIn: true }))).toBe(true);
		expect(commentNeeded(action("answer", { needsComment: true }))).toBe(true);
		expect(commentNeeded(action("rework"))).toBe(false);
		expect(commentNeeded(action("investigate", { builtIn: true }))).toBe(false);
	});
});

describe("the card's small words", () => {
	it("says the wait in Russian", () => {
		const hour = 3_600_000;

		expect(waitedRu(0, 30_000)).toBe("только что");
		expect(waitedRu(0, 12 * 60_000)).toBe("12 мин");
		expect(waitedRu(0, 5 * hour)).toBe("5 ч");
		expect(waitedRu(0, 75 * hour)).toBe("3 д");
	});

	it("lists every stage action, and a closing one takes a second press", () => {
		const options = stageOptions(OPS_CHECK);

		expect(options.map((option) => option.id)).toEqual([
			"accept",
			"rework",
			"stop",
			"backlog",
			"cancel",
		]);
		expect(options.find((option) => option.id === "cancel")?.confirm).toBe(
			true,
		);
	});
});
