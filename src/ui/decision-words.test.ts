import { describe, expect, it } from "vitest";
import { action, OPS_CHECK } from "./decision-fixtures.js";
import { clipLine, firstSentences, happenedOf } from "./decision-happened.js";
import { actionConsequence, actionLabel } from "./decision-words.js";

describe("actionConsequence", () => {
	it("says what the flow's block does", () => {
		expect(OPS_CHECK.map(actionConsequence)).toEqual([
			"задача закрывается как готовая",
			"агент получает ваш текст и начинает новый раунд работы",
			"агент останавливается, задача ждёт в «К запуску», пока вы не нажмёте Start",
			"агент останавливается, задача уходит в бэклог; ничего не запускается, вернётесь позже",
			"задача отменяется, агент останавливается",
		]);
	});

	it("trusts the target over the name, and falls back to the action's own label", () => {
		expect(actionConsequence(action("accept", { target: "review" }))).toBe(
			"задача переходит в стадию «review»",
		);
		expect(actionConsequence(action("ship", { label: "Ship it" }))).toBe(
			"Ship it",
		);
		expect(actionLabel(action("ship", { label: "Ship it" }))).toBe("Ship it");
		expect(actionLabel(action("accept"))).toBe("Принять результат");
	});
});

describe("happenedOf", () => {
	it("takes the newest agent comment that is not a question echo, two sentences at most", () => {
		expect(
			happenedOf([
				{ actor: "agent", body: "**Готово.** Тесты зелёные. Ветка запушена." },
				{ actor: "agent", body: "Agent question: можно ли удалить?" },
				{ actor: "human", body: "ок" },
			]),
		).toEqual(["Готово.", "Тесты зелёные."]);
		expect(happenedOf([{ actor: "gaffer", body: "stage check" }])).toEqual([]);
	});

	it("clips a long line", () => {
		expect(clipLine("a".repeat(300))).toHaveLength(180);
		expect(firstSentences("- one\n- two\n- three")).toEqual(["one", "two"]);
	});
});
