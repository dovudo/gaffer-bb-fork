import { describe, expect, it } from "vitest";
import {
	MAX_RULE_TEXT,
	ruleComment,
	ruleNote,
	ruleProposal,
	scopeLabel,
} from "./rule-text.js";

describe("the owner's rules in words (ADR 0077)", () => {
	it("proposes the briefer's rule, else one from the question and the option", () => {
		expect(
			ruleProposal(" Флаки-тест — повторить. ", "Повторить?", "Повторить"),
		).toBe("Флаки-тест — повторить.");
		expect(ruleProposal(null, "Какой порт выбрать?", "Ответить: 8080")).toBe(
			"Когда задача спрашивает «Какой порт выбрать», выбирать «Ответить: 8080».",
		);
		expect(ruleProposal("x".repeat(400), "q", "l")).toHaveLength(MAX_RULE_TEXT);
	});

	it("says why Gaffer asks after all, and nothing when the rule decided or is pending", () => {
		expect(ruleNote({ ruleId: 3, kind: "hard", reason: null })).toBe(
			"Правило №3 подходит, но такое Gaffer всегда спрашивает.",
		);
		expect(ruleNote({ ruleId: 3, kind: "loop", reason: null })).toBe(
			"Правило №3 уже применялось и не помогло.",
		);
		expect(ruleNote({ ruleId: 3, kind: "failed", reason: "stage moved" })).toBe(
			"Правило №3 не сработало: stage moved.",
		);
		expect(ruleNote({ ruleId: 3, kind: "applied", reason: null })).toBeNull();
		expect(ruleNote(null)).toBeNull();
	});

	it("names the rule in the comment and the scope in the picker", () => {
		expect(ruleComment(2, "Порт 8080.", "Ответить")).toBe(
			"Gaffer: решил сам по правилу №2 «Порт 8080.»: Ответить",
		);
		expect(scopeLabel(null)).toBe("Все проекты");
		expect(scopeLabel("Почта")).toBe("Только Почта");
	});
});
