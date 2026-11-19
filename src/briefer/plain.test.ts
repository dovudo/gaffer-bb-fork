import { describe, expect, it } from "vitest";
import { TPOPS8_AGENT_QUESTION } from "./fixtures-tpops8.js";
import { plainProblems } from "./plain.js";

const KEYS = new Set(["TP-10", "TPOPS-8"]);
const problems = (text: string) => plainProblems("now", text, KEYS);

describe("plain owner text (ADR 0069)", () => {
	it("passes plain Russian", () => {
		expect(
			problems(
				"Агент закончил работу, проверки прошли; осталось решить, принимать ли результат. Gaffer ждёт вас.",
			),
		).toEqual([]);
	});

	it("refuses the agent's own TPOPS-8 question, naming every technical piece", () => {
		const found = plainProblems("question", TPOPS8_AGENT_QUESTION, KEYS);

		expect(found).toEqual(
			expect.arrayContaining([
				expect.stringContaining('"mail_triage" is a snake_case identifier'),
				expect.stringContaining('"rc_import" is a snake_case identifier'),
				expect.stringContaining(
					'"routeClassifiedEmailInternal" is a camelCase identifier',
				),
				expect.stringContaining('"TRA-413" is an outside ticket id'),
			]),
		);
	});

	it.each([
		["a file path", "Агент поменял convex/lib/mailAssistant/triage.ts и ушёл."],
		["a file name", "Агент поменял файл PROGRESS.md и ушёл."],
		["text in backticks", "Агент вызвал `deploy` и ушёл."],
		["a dotted name", "Падает проверка mailAssistant.safety в отчёте."],
		["a commit hash", "Агент сделал правку 9d52057b и ушёл."],
		["a command flag", "Запуск идёт с флагом --cap-usd и падает."],
		["English jargon", "Работа готова, но не сделан merge в основную версию."],
		["Russified jargon", "Работа готова, но её не смержили в основную версию."],
	])("refuses %s", (rule, text) => {
		expect(problems(text).join("\n")).toContain(`is ${rule}`);
	});

	it("names a path once, not each of its parts", () => {
		expect(
			problems("Агент поменял convex/lib/mailAssistant/triage.ts вчера."),
		).toHaveLength(1);
	});

	it("allows a key of this board only with a few words about that task", () => {
		expect(
			problems("Это уже сделано в TP-10 (разбор ошибок в письмах)."),
		).toEqual([]);
		expect(problems("Это уже сделано в TP-10 и влито.")).toEqual([
			expect.stringContaining('"TP-10" needs a few words about that task'),
		]);
	});

	it("refuses English prose and keeps a brand name or two", () => {
		expect(problems("Письма из Gmail разбирает OpenRouter.")).toEqual([]);
		expect(problems("The task waits for your decision on the router.")).toEqual(
			expect.arrayContaining([
				"now: write it in Russian",
				expect.stringContaining("English words"),
			]),
		);
	});
});
