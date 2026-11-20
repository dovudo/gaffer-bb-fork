import { describe, expect, it } from "vitest";
import { GLOBAL_SCOPE } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { MAX_WRONG } from "./types.js";
import { markWrong } from "./wrong.js";
import { WrongChoice } from "./wrong-choice.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const task = store.createTask({ projectId: project.id, title: "t" });
	const rule = store.addRule({
		scope: GLOBAL_SCOPE,
		text: "Порт всегда 8080.",
		prefer: "",
		sourceTask: null,
		sourceAt: null,
		at: 1,
	});
	const use = (at: number) =>
		store.recordRuleUse({
			ruleId: rule.id,
			taskId: task.id,
			counter: at,
			stage: "needs_human",
			reason: null,
			optionLabel: "Ответить",
			action: "answer",
			at,
		});

	return { store, task, rule, use };
};

describe("«Это было неверно» (ADR 0077)", () => {
	it("narrows or turns the rule off as asked", () => {
		const { store, rule, use } = setup();

		markWrong(
			store,
			{
				useId: use(1).id,
				choice: WrongChoice.Narrow,
				text: " Порт 8080, кроме тестов. ",
			},
			5,
		);
		expect(store.getRule(rule.id)).toMatchObject({
			text: "Порт 8080, кроме тестов.",
			enabled: true,
			wrong: 1,
		});

		const second = setup();

		markWrong(
			second.store,
			{ useId: second.use(1).id, choice: WrongChoice.Disable },
			5,
		);
		expect(second.store.getRule(second.rule.id)?.enabled).toBe(false);
	});

	it(`turns a rule off after ${MAX_WRONG} wrong decisions and says it once`, () => {
		const { store, task, rule, use } = setup();
		const first = use(1);

		expect(
			markWrong(store, { useId: first.id, choice: WrongChoice.Mark }, 5)
				.autoDisabled,
		).toBe(false);
		// The same decision marked again does not count twice.
		expect(
			markWrong(store, { useId: first.id, choice: WrongChoice.Mark }, 6)
				.autoDisabled,
		).toBe(false);
		expect(store.getRule(rule.id)?.enabled).toBe(true);

		const done = markWrong(
			store,
			{ useId: use(2).id, choice: WrongChoice.Mark },
			7,
		);

		expect(done.autoDisabled).toBe(true);
		expect(done.rule).toMatchObject({ enabled: false, wrong: 2 });
		expect(store.listComments(task.id).map((item) => item.body)).toEqual([
			`Gaffer: правило №${rule.id} отключено: оно ошиблось 2 раза.`,
		]);
	});
});
