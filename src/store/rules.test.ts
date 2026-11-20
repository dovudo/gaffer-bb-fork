import { describe, expect, it } from "vitest";
import { GLOBAL_SCOPE } from "./rules.js";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const other = store.createProject({ prefix: "OT", name: "OT" });
	const task = store.createTask({ projectId: project.id, title: "task" });
	const rule = (scope: string, text: string) =>
		store.addRule({
			scope,
			text,
			prefer: "answer",
			sourceTask: "TP-1",
			sourceAt: 5,
			at: 10,
		});

	return { store, project, other, task, rule };
};

const use = (ruleId: number, taskId: string, at: number) => ({
	ruleId,
	taskId,
	counter: 3,
	stage: "needs_human",
	reason: "asks about the port",
	optionLabel: "Ответить",
	action: "answer",
	at,
});

describe("owner rules", () => {
	it("keeps a rule with where it came from, edits, turns off and removes it", () => {
		const { store, rule } = setup();
		const added = rule(GLOBAL_SCOPE, "Порт всегда 8080.");

		expect(added).toMatchObject({
			scope: GLOBAL_SCOPE,
			text: "Порт всегда 8080.",
			prefer: "answer",
			sourceTask: "TP-1",
			sourceAt: 5,
			enabled: true,
			uses: 0,
			wrong: 0,
			lastUsedAt: null,
		});

		expect(store.editRule(added.id, "Порт 8080, кроме тестов.", 11)).toBe(true);
		expect(store.setRuleEnabled(added.id, false, 12)).toBe(true);
		expect(store.getRule(added.id)).toMatchObject({
			text: "Порт 8080, кроме тестов.",
			enabled: false,
			updatedAt: 12,
		});
		expect(store.removeRule(added.id)).toBe(true);
		expect(store.listRules()).toEqual([]);
		expect(store.editRule(added.id, "x", 13)).toBe(false);
	});

	it("gives a project its enabled global and own rules, not another project's", () => {
		const { store, project, other, rule } = setup();
		const global = rule(GLOBAL_SCOPE, "global");
		const own = rule(project.id, "own");
		rule(other.id, "other");
		const off = rule(project.id, "off");
		store.setRuleEnabled(off.id, false, 11);

		expect(store.rulesFor(project.id).map((item) => item.id)).toEqual([
			global.id,
			own.id,
		]);
	});

	it("counts each decision on its rule and each wrong mark once", () => {
		const { store, task, rule } = setup();
		const added = rule(GLOBAL_SCOPE, "rule");
		const first = store.recordRuleUse(use(added.id, task.id, 20));
		const second = store.recordRuleUse(use(added.id, task.id, 30));

		expect(store.getRule(added.id)).toMatchObject({ uses: 2, lastUsedAt: 30 });
		expect(store.lastRuleUse(task.id)?.id).toBe(second.id);
		expect(store.ruleUsesSince(25).map((item) => item.id)).toEqual([second.id]);

		expect(store.markRuleUseWrong(first.id, 40)).toBe(true);
		expect(store.markRuleUseWrong(first.id, 41)).toBe(false);
		expect(store.getRule(added.id)?.wrong).toBe(1);
		expect(store.getRuleUse(first.id)?.wrong).toBe(true);
	});

	it("keeps the rule outcome of a ready brief and moves it only from the expected one", () => {
		const { store, task } = setup();

		store.queueBrief(task.id, 3);
		store.startBrief(task.id, 3, 1);
		store.setBriefThread(task.id, 3, "thr", "model");
		store.finishBrief("thr", "{}", null, "pending");

		expect(store.getBrief(task.id)?.ruleOutcome).toBe("pending");
		expect(store.setRuleOutcome(task.id, 3, "other", "applied")).toBe(false);
		expect(store.setRuleOutcome(task.id, 3, "pending", "applied")).toBe(true);
		expect(store.getBrief(task.id)?.ruleOutcome).toBe("applied");

		store.queueBrief(task.id, 4);
		expect(store.getBrief(task.id)?.ruleOutcome).toBeNull();
	});
});
