import { describe, expect, it } from "vitest";
import {
	cardModel,
	failedHermes,
	hermesView,
	recordingWrites,
} from "../../test/fixtures/focus.js";
import { HermesAct } from "../hermes/act-types.js";
import { HermesStage } from "../hermes/stages.js";
import { decisionBriefOf } from "./decision-of.js";
import { AskSource, askOf, askSourceOf } from "./focus-ask.js";
import { hermesAsk } from "./focus-hermes-ask.js";
import { runChoice } from "./focus-run.js";

const task = { key: "HRM-11", title: "Рассылка без лимитов" };
const labels = (ask: ReturnType<typeof hermesAsk>) =>
	ask?.choices.map((choice) => choice.label);

describe("a Hermes task on the Focus card", () => {
	it("asks what its Hermes card asks when the message did not reach Hermes, never the stop brief (HRM-11)", () => {
		const base = cardModel("HRM-11");
		const model = {
			...base,
			hermes: failedHermes(),
			decision: decisionBriefOf(base.detail, []),
		};
		const ask = askOf(task, model);

		expect(model.decision.options).toEqual([]);
		expect(askSourceOf(task, model)).toBe(AskSource.Hermes);
		expect(ask?.question).toBe(
			"Сообщение не дошло до Hermes. Что ответить Hermes?",
		);
		expect(labels(ask)).toEqual([
			"Ответить",
			"Перепроверить",
			"Отложить на 12 ч",
			"Не нужно",
			"Сделано",
		]);
		expect(ask?.choices.map((choice) => [choice.text, choice.confirm])).toEqual(
			[
				[true, false],
				[false, false],
				[false, false],
				[false, true],
				[false, true],
			],
		);
		expect(ask?.recommended).toBeNull();
	});

	it("offers Hermes' own decision with its default recommended, then the card's acts", () => {
		const ask = hermesAsk(task, hermesView());

		expect(ask?.question).toBe("Когда запускать бэкап?");
		expect(labels(ask)?.slice(0, 2)).toEqual(["в 03:00", "в 05:00"]);
		expect(labels(ask)).toContain("Перепроверить");
		expect(ask?.recommended).toBe(0);
	});

	it("asks nothing while Hermes works", () => {
		expect(
			hermesAsk(task, { ...hermesView(), stage: HermesStage.Hermes }),
		).toBeNull();
	});

	it("runs each choice through the card's own calls", async () => {
		const model = { ...cardModel("HRM-11"), hermes: failedHermes() };
		const { calls, writes } = recordingWrites();
		const ports = { reads: { task: async () => model.detail }, writes };

		expect(await runChoice(ports, task, model, { index: 0, text: "" })).toMatch(
			/указанием/,
		);
		expect(
			await runChoice(ports, task, model, { index: 0, text: "Запиши файл" }),
		).toBeNull();
		expect(
			await runChoice(ports, task, model, { index: 1, text: "" }),
		).toBeNull();
		expect(await runChoice(ports, task, model, { index: 9, text: "" })).toMatch(
			/больше нет/,
		);
		expect(calls).toEqual([
			{ call: "hermesAnswer", args: [{}, "Запиши файл"] },
			{ call: "hermesAct", args: [HermesAct.Recheck] },
		]);
	});
});
