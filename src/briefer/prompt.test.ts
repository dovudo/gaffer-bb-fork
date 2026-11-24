import { describe, expect, it } from "vitest";
import { action } from "../ui/decision-fixtures.js";
import { briefActionOf, factsOf } from "./facts.js";
import { TP6_FACTS } from "./fixtures-tp6.js";
import { TPOPS8_FACTS } from "./fixtures-tpops8.js";
import { buildBriefPrompt } from "./prompt.js";
import { waitedText } from "./prompt-facts.js";

describe("the briefer's prompt (ADR 0069)", () => {
	it("gives the rules: read-only checks, the usual stall reasons, owner text apart from the agent's", () => {
		const prompt = buildBriefPrompt(TPOPS8_FACTS);

		for (const rule of [
			"Do not trust a report on its word",
			"Change nothing",
			"asks again about something the owner already answered",
			"done but not merged",
			"not this task's",
			"the agent can decide it itself",
			"set `stale`",
			"Russian in every owner-facing field",
			"no ticket ids of other trackers",
			"Call gaffer_brief once",
		]) {
			expect(prompt).toContain(rule);
		}
	});

	it("gives the facts: actions with what they do, open questions, comments, the worker and the wait", () => {
		const prompt = buildBriefPrompt(TPOPS8_FACTS);

		expect(prompt).toContain(
			"- rework (takes text): Доработать по моему тексту — агент получает ваш текст и начинает новый раунд работы",
		);
		expect(prompt).toContain(
			"- accept (no text): Принять результат — задача закрывается как готовая",
		);
		expect(prompt).toContain("also answers the open question #6");
		expect(prompt).toContain("- #6 (does not block) Куда встраивать T5");
		expect(prompt).toContain(
			"### You · 2026-11-15T21:39:08.635Z\nпроверить актуальность этой задачи!",
		);
		expect(prompt).toContain("bb thread messages thr_2z7vx369qg --limit 20");
		expect(prompt).toContain("It has waited 3 d 14 h");
		expect(prompt).toContain("The task has no contract");
	});

	it("gives a parked task's stop reason and its contract with the status of each criterion", () => {
		const prompt = buildBriefPrompt(TP6_FACTS);

		expect(prompt).toContain(
			"Gaffer parked the task for a person. The stop reason: AI review did not run",
		);
		expect(prompt).toContain("- c1 [passed] npm run test:convex");
		expect(prompt).toContain(
			"You are in /home/dov/gaffer-worktrees/tp/TP-6, the task's working directory (branch gaffer/tp-6)",
		);
	});

	it("says how long a task has waited", () => {
		expect(waitedText(0, 30 * 60_000)).toBe("under an hour");
		expect(waitedText(0, 5 * 3_600_000)).toBe("5 h");
		expect(waitedText(0, 50 * 3_600_000)).toBe("2 d 2 h");
	});
});

describe("factsOf", () => {
	it("keeps the newest comments, trims long texts and the worker's tail", () => {
		const comments = Array.from({ length: 20 }, (_, index) => ({
			authorName: "agent",
			body: `${index} ${"x".repeat(2000)}`,
			createdAt: index,
		}));
		const facts = factsOf({
			...TPOPS8_FACTS,
			actions: [],
			comments,
			description: "d".repeat(9000),
			workerTail: `start ${"y".repeat(9000)} end`,
		});

		expect(facts.comments).toHaveLength(12);
		expect(facts.comments[0]?.body.startsWith("8 ")).toBe(true);
		expect(facts.comments[0]?.body.length).toBe(900);
		expect(facts.description.length).toBe(4000);
		expect(facts.workerTail?.endsWith(" end")).toBe(true);
		expect(facts.workerTail?.length).toBe(3000);
	});
});

describe("briefActionOf", () => {
	it("tells the briefer the built-in rework takes text, so the option carries the change request", () => {
		const rework = action("rework", { builtIn: true });

		expect(briefActionOf(rework).takesText).toBe(true);
		expect(briefActionOf(action("rebuild", { builtIn: true })).takesText).toBe(
			false,
		);
		expect(
			briefActionOf(action("answer", { needsComment: true })).takesText,
		).toBe(true);
	});
});
