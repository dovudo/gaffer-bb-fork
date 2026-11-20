import { describe, expect, it } from "vitest";
import { QuestionSource } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { goalLimit, goalQuestionBrief, goalQuestionText } from "./question.js";
import { nearLimit } from "./spend.js";

const asked = (used: number, limit: number) => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const goal = store.createTask({ projectId: project.id, title: "Goal" });
	const question = store.addOwnerQuestion({
		taskId: goal.id,
		question: goalQuestionText(used, limit),
		blocking: true,
		source: QuestionSource.Gaffer,
		brief: goalQuestionBrief(used, limit),
	});

	return { store, goal, question };
};

describe("the goal budget (ADR 0076)", () => {
	it("asks once per limit and raises by half on any answer but stop", () => {
		const { store, goal, question } = asked(12_000, 10_000);

		expect(goalLimit(store.listOwnerQuestions(goal.id), 10_000)).toEqual({
			limit: 10_000,
			asked: true,
			stopped: false,
		});

		store.answerOwnerQuestion(question.id, "Поднять на 50% и продолжить");

		expect(goalLimit(store.listOwnerQuestions(goal.id), 10_000)).toEqual({
			limit: 18_000,
			asked: false,
			stopped: false,
		});
		// A higher setting later wins over the raise.
		expect(goalLimit(store.listOwnerQuestions(goal.id), 20_000).limit).toBe(
			20_000,
		);
	});

	it("stops at the limit it was asked about", () => {
		const { store, goal, question } = asked(12_000, 10_000);

		store.answerOwnerQuestion(question.id, "Остановить оставшиеся задачи");

		expect(goalLimit(store.listOwnerQuestions(goal.id), 10_000)).toEqual({
			limit: 10_000,
			asked: true,
			stopped: true,
		});
	});

	it("words the question with the numbers", () => {
		expect(goalQuestionText(6_400_000, 8_000_000)).toBe(
			"Цель израсходовала 6.4M из 8M токенов. Продолжать?",
		);
		expect(
			goalQuestionBrief(12_000, 10_000).options.map((o) => o.label),
		).toEqual([
			"Поднять на 50% (до 18k) и продолжить",
			"Остановить оставшиеся задачи",
		]);
	});

	it("counts a task as near its budget from 80%", () => {
		expect(nearLimit(6_400_000, 8_000_000)).toBe(true);
		expect(nearLimit(6_399_999, 8_000_000)).toBe(false);
		expect(nearLimit(9_000_000, null)).toBe(false);
	});
});
