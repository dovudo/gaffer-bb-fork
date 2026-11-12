import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
	EVAL_DESIGN,
	EVAL_MOVES,
	evalDesignSection,
	involvesEvaluation,
} from "./eval-design.js";

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

describe("involvesEvaluation", () => {
	it.each([
		"Audit and extend the benchmark for the reply module",
		"Add an eval for the email classifier",
		"Build test cases for the importer's extraction accuracy",
		"Keep a hold-out set and a held out sample",
		"Create a dataset of labelled invoices",
		"Raise the accuracy of the router",
		"Add a regression gate for the prompt",
		"Measure false positives of the spam classifier",
		"Compare answers with an LLM-as-judge and a rubric",
		"Evaluate the model answers on ground truth",
		"Сделать бенчмарк для модуля ответов",
		"Новый прогон по кейсам из тикета",
		"Нужна оценка качества классификатора",
		"Метрики качества и отложенная выборка",
		"Собрать датасет и разметку",
		"Регрессионный гейт для промпта",
		"ЕЁ точность на эталонных данных",
	])("is true for %s", (text) => {
		expect(involvesEvaluation(text)).toBe(true);
	});

	it.each([
		"Add retry with backoff to the HTTP client and unit tests",
		"Fix the regression in the date parser",
		"Rename the config option and update the README",
		"Rotate the database credentials and restart the workers",
		"Deploy the service to staging and check the logs",
		"Upgrade Node to 24 and fix the build",
		"Добавить кнопку выхода в шапку",
		"Перенести базу на новый сервер и перезапустить воркеры",
		"Оценка трудозатрат на миграцию",
		"Add metrics to Prometheus for the queue length",
		"",
	])("is false for %s", (text) => {
		expect(involvesEvaluation(text)).toBe(false);
	});
});

describe("the checklist", () => {
	it("is a compact text of 400 to 600 words with the ten moves in order", () => {
		expect(words(EVAL_DESIGN)).toBeGreaterThanOrEqual(400);
		expect(words(EVAL_DESIGN)).toBeLessThanOrEqual(600);
		expect(EVAL_MOVES.map((move) => move.name)).toEqual([
			"Case matrix",
			"Hold-out",
			"Per-item scoring",
			"Judge for taste only",
			"Record once, replay offline",
			"Cost caps and isolation",
			"Ownership and authority",
			"Evidence discipline",
			"Honest scope",
			"Earlier work",
		]);

		const positions = EVAL_MOVES.map((move) => EVAL_DESIGN.indexOf(move.name));

		expect(positions.every((index) => index >= 0)).toBe(true);
		expect(positions).toEqual([...positions].sort((a, b) => a - b));
	});

	it("gives each move a trigger, and says when to apply and when to skip", () => {
		expect(EVAL_DESIGN).toContain("Skip it for plain code or ops tasks");
		expect(EVAL_DESIGN).toContain("benchmarks, evaluation, regression gates");

		for (const move of EVAL_MOVES) {
			expect(EVAL_DESIGN).toContain(`${move.name} (applies when ${move.when})`);
		}
	});

	it("keeps the zero-tolerance, hold-out, replay, baseline and deferred-scope ideas", () => {
		for (const phrase of [
			"zero-tolerance",
			"a quarter",
			"freeze it in a commit",
			"replay them offline",
			"BEFORE the fix",
			"blind test on real data",
			"someone else's entity",
			"prompt injection",
			"continue, restart or discard",
		]) {
			expect(EVAL_DESIGN).toContain(phrase);
		}
	});
});

describe("evalDesignSection", () => {
	it("is empty for a text that is not about evaluation and the titled block otherwise", () => {
		expect(evalDesignSection("Fix the login redirect")).toBe("");
		expect(evalDesignSection("Build a benchmark")).toBe(
			`## How to design the checking of anything that has to be evaluated\n\n${EVAL_DESIGN}`,
		);
	});
});

describe("the intake skill", () => {
	const skill = readFileSync("skills/gaffer-intake/SKILL.md", "utf8");
	const start = skill.indexOf("## Tasks that must be evaluated");
	const section = skill.slice(
		start,
		skill.indexOf("## Where the work will run"),
	);

	it("has the section, placed before the brief, with a bundled defaults question", () => {
		expect(start).toBeGreaterThan(0);
		expect(start).toBeLessThan(skill.indexOf("## The brief"));
		expect(section).toContain("PROPOSE them as options");
		expect(section).toContain("Use these defaults for the evaluation design?");
		expect(section).toContain("within the 8-question budget");

		for (const topic of [
			"the budget cap",
			"the hold-out share",
			"zero-tolerance",
			"what is forbidden",
			"earlier attempt",
		]) {
			expect(section).toContain(topic);
		}
	});

	it("names every move of the checklist", () => {
		for (const move of EVAL_MOVES) {
			expect(section.toLowerCase()).toContain(move.name.toLowerCase());
		}
	});

	it("keeps the existing rules: the question budget, the order and the secrets rule", () => {
		expect(skill).toContain("Ask at most 8 questions in total");
		expect(skill).toContain("**One question at a time**");
		expect(skill).toContain("**Never request** passwords");
		expect(skill).toContain("**Run a pre-mortem before you propose.**");
	});
});
