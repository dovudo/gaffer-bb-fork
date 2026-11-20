import { afterEach, describe, expect, it, vi } from "vitest";
import { newRecord, writeRecord } from "../../src/plan/index.js";
import { GOAL_OVER } from "../../src/queue/text.js";
import { type QueueWorld, queueWorld } from "./queue-world.js";

// The goal token budget (ADR 0076) over the whole engine: a goal over it holds its tasks that have not started
// and asks the owner once; the answer raises the budget or stops the rest.
vi.setConfig({ testTimeout: 60_000 });

let current: QueueWorld | undefined;

afterEach(() => current?.w.cleanup());

const setup = async () => {
	const x = await queueWorld({ settings: { goalTokenBudget: 1000 } });
	current = x;
	const { store, project } = x.w;
	const goal = store.createTask({ projectId: project.id, title: "Goal" });

	writeRecord(store, goal.id, newRecord("a goal", ""));

	const child = (title: string) =>
		store.createTask({
			projectId: project.id,
			title,
			parentTaskId: goal.id,
		});
	const spent = child("spent");
	const next = child("next");

	store.attachThread({
		taskId: spent.id,
		threadId: "spent-thread",
		presetName: "builder",
		title: "build",
	});

	const spend = (tokens: number) =>
		store.recordThreadTokens("spent-thread", tokens);
	const questions = () => store.listOwnerQuestions(goal.id);
	// The goal's own board row, with every field.
	const goalRow = async () => {
		const rows = await x.w.board.board({ trackerId: project.id });

		return rows.find((row) => row.key === goal.key);
	};

	return { x, store, goal, spent, next, spend, questions, goalRow };
};

describe("a goal over its token budget (ADR 0076)", () => {
	it("holds its unstarted tasks, asks once, and goes on after «raise by 50%»", async () => {
		const { x, store, next, spend, questions, goalRow } = await setup();

		spend(1200);
		store.setAutostart(next.id, true);
		await x.w.settle();
		await x.w.settle();

		expect(x.w.stageOf(next.key)).toBe("backlog");
		expect(questions()).toHaveLength(1);
		expect(questions()[0]).toMatchObject({
			question: "Цель израсходовала 1.2k из 1k токенов. Продолжать?",
			blocking: true,
			answer: null,
		});
		expect((await goalRow())?.attention).toBe(true);
		expect((await goalRow())?.goalSpend).toEqual({
			total: 1200,
			nearLimit: 0,
			budget: 1000,
		});

		const asked = questions()[0];

		store.answerOwnerQuestion(
			asked?.id ?? 0,
			asked?.brief?.options[0]?.label ?? "",
		);
		await x.w.settle();
		await x.w.settle();

		expect(x.w.stageOf(next.key)).toBe("working");
		expect(questions()).toHaveLength(1);
		expect((await goalRow())?.goalSpend?.budget).toBe(1800);
	});

	it("keeps a task dragged into the queue waiting, with the reason", async () => {
		const { x, next, spend } = await setup();

		spend(1200);
		await x.w.settle();
		await x.drag(next.key);

		expect(x.w.stageOf(next.key)).toBe("todo");
		expect((await x.row(next.key)).queue?.reason).toBe(GOAL_OVER);
	});

	it("«stop the remaining tasks» holds them until a person presses Start", async () => {
		const { x, store, next, spend, questions } = await setup();

		spend(1200);
		await x.drag(next.key);

		const asked = questions()[0];

		store.answerOwnerQuestion(asked?.id ?? 0, "Остановить оставшиеся задачи");
		await x.w.settle();
		await x.w.settle();

		expect(x.w.stageOf(next.key)).toBe("todo");
		expect(x.w.systemOf(next.key).join("\n")).toContain(
			"задача остановлена до «Старт»",
		);
		expect(questions()).toHaveLength(1);
	});

	it("does nothing under the budget or without one", async () => {
		const { x, store, next, spend, questions } = await setup();

		spend(900);
		store.setAutostart(next.id, true);
		await x.w.settle();

		expect(x.w.stageOf(next.key)).toBe("working");
		expect(questions()).toEqual([]);
	});
});
