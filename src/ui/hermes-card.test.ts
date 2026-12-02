import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { HermesStage } from "../hermes/stages.js";
import { FollowUpState, type HermesItem } from "../hermes/types.js";
import type { HermesCardView } from "../hermes/view.js";
import {
	choiceAnswer,
	defaultPicks,
	firstSentence,
	hermesFull,
	hermesOwner,
	renderMessage,
} from "./hermes-card.js";
import { HermesMode, hermesMode, hermesTitle } from "./hermes-mode.js";

const viewOf = (item: HermesItem | undefined): HermesCardView => {
	if (!item) {
		throw new Error("fixture has no item");
	}

	return {
		...item,
		stage: HermesStage.Owner,
		missing: false,
		error: null,
	};
};

const waiting = () => viewOf(recordedReview().items[0]);

describe("a Hermes card as the decision card", () => {
	it("maps the review's fields onto the briefer's card", () => {
		const owner = hermesOwner(waiting());

		expect(owner).toMatchObject({
			goal: "Ночные бэкапы ExampleProject идут на новый сервер.",
			now: "Включить расписание на 03:00. Включить расписание и удалить старые копии.",
			question: "Когда запускать бэкап?",
			recommended: 0,
			verified: "Hermes проверил: rsync копирует тестовую папку за 4 минуты.",
		});
		expect(owner.options.map((item) => item.label)).toEqual([
			"в 03:00",
			"в 05:00",
		]);
		expect(owner.details).toContain("Сделано: Скрипт rsync написан");
		expect(owner.details).toContain("Сессия Hermes 20261118_101500_a1b2c3");
	});

	it("shows a technical question and options cleaned, Hermes' own words in the details", () => {
		const view = waiting();
		const [first] = view.decisions;
		const technical = {
			...view,
			decisions: first
				? [
						{
							...first,
							question:
								"TRA-534: что делать с заменённой проверкой в routeSummary.test.ts:49-50?",
							options: ["Вернуть `expect(total)`", "в 05:00"],
						},
					]
				: [],
		};
		const owner = hermesOwner(technical);

		expect(owner.question).toBe("TRA-534: что делать с заменённой проверкой?");
		expect(owner.options.map((item) => item.label)).toEqual([
			"Вернуть",
			"в 05:00",
		]);
		expect(owner.details).toContain(
			"Вопрос Hermes как есть: TRA-534: что делать с заменённой проверкой в routeSummary.test.ts:49-50?",
		);
		expect(owner.details).toContain(
			"Варианты Hermes как есть: Вернуть `expect(total)`",
		);
	});

	it("offers the message itself when the card has no decision", () => {
		const view = { ...waiting(), decisions: [] };
		const owner = hermesOwner(view);

		expect(owner.question).toBe("Отправить Hermes предложенное сообщение?");
		expect(owner.options).toHaveLength(1);
		expect(hermesOwner({ ...view, nextMessage: "" }).options).toEqual([]);
	});

	it("fills the message from the picks and sends picks unless it was edited", () => {
		const view = waiting();
		const picks = { ...defaultPicks(view), d1: 1 };

		expect(defaultPicks(view)).toEqual({ d1: 0, d2: 1 });
		expect(renderMessage(view, picks)).toBe(
			"Включай расписание: в 05:00. Старые копии: держать неделю.",
		);
		expect(choiceAnswer(view, picks, renderMessage(view, picks))).toEqual({
			choices: { d1: 1, d2: 1 },
			text: null,
		});
		expect(choiceAnswer(view, picks, "Сделай иначе")).toEqual({
			choices: {},
			text: "Сделай иначе",
		});
	});

	it("bounds what happened to one short paragraph", () => {
		expect(firstSentence("Одно. Два.")).toBe("Одно.");
		expect(firstSentence("Без точки")).toBe("Без точки");
		expect(
			hermesOwner({ ...waiting(), remaining: "x".repeat(500) }).now,
		).toHaveLength(240);
	});
});

describe("what the card asks", () => {
	it("follows the stage and the follow-up", () => {
		const view = waiting();
		const followUp = (state: FollowUpState) => ({
			...view,
			followUp: { ...view.followUp, state },
		});

		expect(hermesMode(view)).toBe(HermesMode.Choose);
		expect(hermesMode(followUp(FollowUpState.Asks))).toBe(HermesMode.Write);
		expect(hermesTitle(followUp(FollowUpState.Asks))).toBe("Hermes спрашивает");
		expect(hermesTitle(followUp(FollowUpState.Failed))).toBe(
			"Сообщение не дошло до Hermes",
		);
		expect(hermesMode({ ...view, stage: HermesStage.Hermes })).toBe(
			HermesMode.Wait,
		);
		expect(hermesMode({ ...view, stage: HermesStage.Check })).toBe(
			HermesMode.Check,
		);
		expect(hermesMode({ ...view, stage: HermesStage.Done })).toBe(
			HermesMode.Closed,
		);
		expect(hermesTitle({ ...view, stage: HermesStage.Later })).toBe(
			"Hermes: отложено",
		);
	});
});

describe("hermesFull", () => {
	it("gives the card's cut texts whole, in the card's order", () => {
		const long = "Включить расписание на 03:00 и удалить старые копии ".repeat(
			8,
		);
		const view = waiting();
		const first = view.decisions[0];

		if (!first) {
			throw new Error("fixture has no decision");
		}

		const cut = {
			...view,
			remaining: long,
			decisions: [{ ...first, options: [long, "Нет"] }],
		};
		const owner = hermesOwner(cut);
		const full = hermesFull(cut);

		expect(owner.now.endsWith("…")).toBe(true);
		expect(full.now.endsWith("…")).toBe(false);
		expect(full.now.startsWith(owner.now.slice(0, -1))).toBe(true);
		expect(full.labels).toHaveLength(owner.options.length);
		expect(owner.options[0]?.label.endsWith("…")).toBe(true);
		expect(full.labels[0]?.length).toBeGreaterThan(60);
	});
});
