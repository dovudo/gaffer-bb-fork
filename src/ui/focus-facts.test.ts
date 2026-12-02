import { describe, expect, it } from "vitest";
import { doneFacts, type FactsInput, MAX_FACTS } from "./focus-facts.js";
import { goalLine, nowOf } from "./focus-now.js";

const none: FactsInput = {
	done: [],
	happened: [],
	verified: "",
	checks: [],
	criteria: null,
	commits: [],
	pr: null,
};

describe("doneFacts", () => {
	it("lists the packet's lines, checks, criteria, the newest commits and the PR", () => {
		const facts = doneFacts({
			...none,
			done: ["Добавлена проверка дублей."],
			happened: ["Не показывается при пакете."],
			checks: [
				{ name: "lint", ok: true },
				{ name: "test", ok: false },
			],
			criteria: { passed: 2, total: 3 },
			commits: ["aaa111 first", "bbb222 second", "ccc333 third"],
			pr: { number: 544, state: "OPEN" },
		});

		expect(facts).toEqual([
			"Добавлена проверка дублей.",
			"Проверки: 1 из 2 прошли; упали: test",
			"Критерии: 2 из 3 выполнены",
			"Коммит bbb222 second",
			"Коммит ccc333 third",
		]);
		expect(facts).toHaveLength(MAX_FACTS);
	});

	it("falls back to the agent's newest result and says what the briefer checked", () => {
		expect(
			doneFacts({
				...none,
				happened: ["Агент обновил конфиг."],
				verified: "сервис отвечает 200",
				pr: { number: 7, state: null },
			}),
		).toEqual([
			"Агент обновил конфиг.",
			"Проверено: сервис отвечает 200",
			"PR #7",
		]);
	});

	it("is empty when nothing was recorded", () => {
		expect(doneFacts(none)).toEqual([]);
	});
});

describe("goalLine and nowOf", () => {
	const task = { title: "Заголовок", description: "Первая фраза. Вторая." };

	it("prefers the brief's goal, then the first sentence, then the title", () => {
		expect(goalLine(task, "Цель брифа")).toBe("Цель брифа");
		expect(goalLine(task, null)).toBe("Первая фраза.");
		expect(goalLine({ ...task, description: "" }, null)).toBe("Заголовок");
	});

	it("says the brief's now, else the failed step, the Review result or the card's lines", () => {
		const base = {
			briefNow: null,
			effectError: null,
			review: false,
			happened: [],
		};

		expect(nowOf({ ...base, briefNow: "Ждёт ответа." })).toBe("Ждёт ответа.");
		expect(
			nowOf({
				...base,
				effectError: { effect: "verify", message: "boom. more" },
			}),
		).toBe("Шаг «verify» упал с ошибкой. boom.");
		expect(nowOf({ ...base, review: true })).toMatch(/^Работа закончена/);
		expect(nowOf({ ...base, happened: ["Сбой.", "Повтор."] })).toBe(
			"Сбой. Повтор.",
		);
		expect(nowOf(base)).toBe("Задача ждёт твоего решения.");
	});
});
