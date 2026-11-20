import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { FollowUpState, type HermesItem } from "../hermes/types.js";
import { cardQuestion } from "./card-question.js";
import { HERMES_FALLBACK, hermesLine } from "./hermes-line.js";

const waiting = (): HermesItem => {
	const item = recordedReview().items[0];

	if (!item) {
		throw new Error("fixture has no item");
	}

	return item;
};

describe("a Hermes card's line on the board", () => {
	it("is the first decision's question", () => {
		expect(hermesLine(waiting())).toBe("Когда запускать бэкап?");
	});

	it("is cleaned of file names and code when it fails the plain check", () => {
		const item = waiting();
		const decisions = item.decisions.map((decision) => ({
			...decision,
			question: "TRA-534: оставить проверку в src/route/summary.ts:12?",
		}));

		expect(hermesLine({ ...item, decisions })).toBe(
			"TRA-534: оставить проверку?",
		);
	});

	it("is the recommendation's first sentence without a decision", () => {
		expect(hermesLine({ ...waiting(), decisions: [] })).toBe(
			"Включить расписание на 03:00.",
		);
		expect(
			hermesLine({ ...waiting(), decisions: [], recommendation: " " }),
		).toBe(HERMES_FALLBACK);
	});

	it("names Hermes' question back with the start of its reply", () => {
		const item = waiting();
		const asks = {
			...item,
			followUp: {
				...item.followUp,
				state: FollowUpState.Asks,
				reply: "Какой сервер:\n старый или новый?",
			},
		};

		expect(hermesLine(asks)).toBe(
			"Hermes спрашивает: Какой сервер: старый или новый?",
		);
		expect(
			hermesLine({ ...asks, followUp: { ...asks.followUp, reply: null } }),
		).toBe("Hermes спрашивает");
	});

	it("replaces the stop line of a parked Hermes task, clipped", () => {
		const row = {
			stage: "needs_human",
			actions: [],
			hermes: { line: `Hermes спрашивает: ${"очень ".repeat(30)}` },
		};

		expect(cardQuestion(row).startsWith("❓ Hermes спрашивает: очень")).toBe(
			true,
		);
		expect(cardQuestion(row).length).toBeLessThanOrEqual(102);
		expect(
			cardQuestion({ ...row, hermes: { line: "Когда запускать бэкап?" } }),
		).toBe("❓ Когда запускать бэкап?");
		expect(cardQuestion({ ...row, stage: "checking" })).toBe(
			"❓ Принять результат?",
		);
	});
});
