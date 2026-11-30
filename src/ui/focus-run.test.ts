import { describe, expect, it } from "vitest";
import { cardModel, recordingWrites } from "../../test/fixtures/focus.js";
import { decisionBrief } from "./decision-brief.js";
import { action, SOL_PARKED } from "./decision-fixtures.js";
import { REASON_NOT_RECORDED } from "./decision-stop-why.js";
import { askOf } from "./focus-ask.js";
import { runInstruct } from "./focus-instruct.js";
import { runChoice } from "./focus-run.js";

const review = { accept: "approve", back: "rework", plan: false, marks: null };
const reviewRow = { key: "TP-1", title: "t", review };
const plainRow = { key: "TP-2", title: "t" };

const parked = (
	actions = SOL_PARKED,
	reason: string | null = "verify failed after 3 attempts: lint",
) =>
	decisionBrief({
		parked: true,
		reason,
		actions,
		questions: [],
		comments: [],
		conflict: false,
	});

describe("runChoice", () => {
	it("answers a Review task through its stage's accept and send-back", async () => {
		const model = cardModel("TP-1");
		const { calls, writes } = recordingWrites();
		const ports = { reads: { task: async () => model.detail }, writes };

		expect(
			await runChoice(ports, reviewRow, model, { index: 0, text: "" }),
		).toBeNull();
		expect(
			await runChoice(ports, reviewRow, model, {
				index: 1,
				text: "Добавь тест",
			}),
		).toBeNull();
		expect(calls).toEqual([
			{ call: "effect", args: ["approve", undefined] },
			{ call: "effect", args: ["rework", "Добавь тест"] },
		]);
	});

	it("runs a stop's option as the decision card does, and passes a refusal on", async () => {
		const model = cardModel("TP-2", { decision: parked() });
		const ask = askOf(plainRow, model);
		const { calls, writes } = recordingWrites("effect");
		const said = await runChoice(
			{ reads: { task: async () => model.detail }, writes },
			plainRow,
			model,
			{
				index: 0,
				text: "",
			},
		);

		expect(ask?.choices[0]?.label).toBe(model.decision?.options[0]?.label);
		expect(said).toBe("refused");
		expect(calls).toEqual([
			{ call: "effect", args: [model.decision?.options[0]?.id, undefined] },
		]);
	});
});

describe("runInstruct", () => {
	it("sends a Review task back with the words, else comments", async () => {
		const { calls, writes } = recordingWrites();

		await runInstruct(writes, reviewRow, cardModel("TP-1"), "Поправь");
		await runInstruct(writes, plainRow, cardModel("TP-2"), "Сюда");

		expect(calls).toEqual([
			{ call: "effect", args: ["rework", "Поправь"] },
			{ call: "comment", args: ["Сюда"] },
		]);
	});
});

describe("a stop without a recorded reason", () => {
	it("says so in Russian", () => {
		const brief = parked([action("rebuild", { builtIn: true })], null);

		expect(brief.happened).toEqual([REASON_NOT_RECORDED]);
		expect(brief.question).toBe("Gaffer остановил задачу. Запустить её снова?");
		expect(brief.options.map((option) => option.id)).toEqual(["rebuild"]);
	});
});
