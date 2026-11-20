import { describe, expect, it } from "vitest";
import {
	GLOBAL_SCOPE,
	RuleOutcomeKind,
	ruleOutcomeOf,
	ruleOutcomeText,
} from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { createRuleApplier } from "./apply.js";
import { briefWith, STOP } from "./fixtures.js";
import type { RuleStop } from "./types.js";

const setup = (option: number, refusal: string | null = null) => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const task = store.createTask({ projectId: project.id, title: "t" });
	const rule = store.addRule({
		scope: GLOBAL_SCOPE,
		text: "Порт всегда 8080.",
		prefer: "answer",
		sourceTask: null,
		sourceAt: null,
		at: 1,
	});
	const ran: string[] = [];
	const state: { stop: RuleStop } = { stop: STOP };
	const applier = createRuleApplier({
		store,
		port: {
			stop: async () => state.stop,
			run: async (_taskId, picked) => {
				ran.push(picked.action);

				return refusal;
			},
		},
		now: () => 50,
		changed: () => {},
		warn: () => {},
	});
	const brief = (counter: number) => {
		store.queueBrief(task.id, counter);
		store.startBrief(task.id, counter, 1);
		store.setBriefThread(task.id, counter, `thr-${counter}`, "model");
		store.finishBrief(
			`thr-${counter}`,
			JSON.stringify(briefWith(option, rule.id)),
			null,
			ruleOutcomeText({
				ruleId: rule.id,
				kind: RuleOutcomeKind.Pending,
				reason: null,
			}),
		);
	};
	const outcome = () =>
		ruleOutcomeOf(store.getBrief(task.id)?.ruleOutcome ?? null)?.kind;

	return { store, task, rule, ran, state, applier, brief, outcome };
};

describe("the rule runner (ADR 0077)", () => {
	it("runs the option, counts it on the rule and says so once", async () => {
		const { store, task, rule, ran, applier, brief, outcome } = setup(0);

		brief(3);
		await applier.pass();
		await applier.pass();

		expect(ran).toEqual(["answer"]);
		expect(outcome()).toBe(RuleOutcomeKind.Applied);
		expect(store.getRule(rule.id)).toMatchObject({ uses: 1, lastUsedAt: 50 });
		expect(store.listComments(task.id).map((item) => item.body)).toEqual([
			`Gaffer: решил сам по правилу №${rule.id} «Порт всегда 8080.»: Ответить: 8080`,
		]);
	});

	it("leaves a hard-list option to the owner", async () => {
		const { ran, applier, brief, outcome } = setup(1);

		brief(3);
		await applier.pass();

		expect(ran).toEqual([]);
		expect(outcome()).toBe(RuleOutcomeKind.Hard);
	});

	it("stops the second application on the same stop of the task", async () => {
		const { ran, applier, brief, outcome, state } = setup(0);

		brief(3);
		await applier.pass();
		state.stop = { ...STOP, counter: 5 };
		brief(5);
		await applier.pass();

		expect(ran).toEqual(["answer"]);
		expect(outcome()).toBe(RuleOutcomeKind.Loop);
	});

	it("waits for a stop that moved on or is busy, and records a refusal", async () => {
		const moved = setup(0);

		moved.state.stop = { ...STOP, counter: 4 };
		moved.brief(3);
		await moved.applier.pass();
		expect(moved.outcome()).toBe(RuleOutcomeKind.Pending);

		const refused = setup(0, "the stage moved on");

		refused.brief(3);
		await refused.applier.pass();
		expect(refused.outcome()).toBe(RuleOutcomeKind.Failed);
		expect(refused.store.getRule(refused.rule.id)?.uses).toBe(0);
	});
});
