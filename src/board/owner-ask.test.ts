import { describe, expect, it } from "vitest";
import { recordedReview } from "../../test/fakes/hermes-cli.js";
import { QuestionSource } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { ownerAsk } from "./owner-ask.js";

const BRIEF = {
	goal: "Цель",
	now: "Агент собрал модуль. Тесты зелёные.",
	question: "Встроить разбор?",
	options: [
		{
			label: "Встроить",
			outcome: "Сразу в работу",
			action: "rework",
			message: "",
		},
		{
			label: "Отложить",
			outcome: "Ничего не меняется",
			action: "backlog",
			message: "",
		},
	],
	recommended: 1,
	why: "Почему",
};

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = store.createTask({ projectId: project.id, title: "t" });
	const input = {
		taskId: task.id,
		counter: 3,
		stage: "needs_human",
		reason: "verify failed after 3 attempts: tests",
	};

	return { store, project, task, input, ask: ownerAsk(store) };
};

const ready = (
	store: ReturnType<typeof openStore>,
	taskId: string,
	counter: number,
) => {
	store.queueBrief(taskId, counter);
	store.startBrief(taskId, counter, 1);
	store.armBrief(taskId, counter, '{"actions":[]}', 1);
	store.setBriefThread(taskId, counter, "thr-b", "m");
	store.finishBrief("thr-b", JSON.stringify(BRIEF), null);
};

describe("what the push asks (ADR 0074)", () => {
	it("reads the ready brief of this stop: its question, the recommended label and now", () => {
		const { store, task, input, ask } = setup();

		ready(store, task.id, 3);

		expect(ask(input)).toEqual({
			ask: {
				question: "Встроить разбор?",
				recommended: "Отложить",
				now: "Агент собрал модуль. Тесты зелёные.",
			},
			final: true,
		});
	});

	it("waits while the brief of this stop is queued or not there yet, and words the stop meanwhile", () => {
		const { store, task, input, ask } = setup();

		expect(ask(input)).toEqual({
			ask: {
				question: "Проверки падают — дать агенту ещё раунд?",
				recommended: null,
				now: null,
			},
			final: false,
		});

		store.queueBrief(task.id, 3);
		expect(ask(input).final).toBe(false);
	});

	it("does not take a brief of an earlier stop, and is final once this stop's brief failed", () => {
		const { store, task, input, ask } = setup();

		ready(store, task.id, 2);
		expect(ask(input)).toMatchObject({
			final: false,
			ask: { recommended: null },
		});

		store.queueBrief(task.id, 3);
		store.failBrief(task.id, 3, "timeout");
		expect(ask(input)).toMatchObject({
			final: true,
			ask: { recommended: null },
		});
	});

	it("names the open owner question when there is no brief", () => {
		const { store, task, input, ask } = setup();

		store.addOwnerQuestion({
			taskId: task.id,
			question: "Какую базу взять?",
			blocking: true,
			source: QuestionSource.Builder,
		});

		expect(ask({ ...input, reason: null }).ask.question).toBe(
			"Какую базу взять?",
		);
	});

	it("reads a Hermes card's own line and default, without waiting for a brief", () => {
		const { store, task, input, ask } = setup();
		const item = recordedReview().items.find(
			(each) => each.decisions.length > 0,
		);

		if (!item) {
			throw new Error("the recorded review has a card with a decision");
		}

		store.linkHermes({
			sessionId: item.sessionId,
			taskId: task.id,
			item: JSON.stringify(item),
			now: 1,
		});

		const main = item.decisions[0];

		expect(ask(input)).toMatchObject({
			final: true,
			ask: { recommended: main?.options[main.defaultIndex] },
		});
	});
});
