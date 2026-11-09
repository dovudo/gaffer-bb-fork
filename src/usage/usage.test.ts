import { describe, expect, it } from "vitest";
import { REFERENCE_PRESET } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import {
	budgetReason,
	limitOf,
	overBudget,
	recordTokens,
	taskTokens,
} from "./index.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "GAF", name: "x" });
	const task = store.createTask({ projectId: project.id, title: "a" });
	const attach = (threadId: string, presetName: string) =>
		store.attachThread({ taskId: task.id, threadId, presetName, title: "t" });

	return { store, task, attach };
};

describe("usage", () => {
	it("sums the task's Gaffer-launched threads and skips reference threads", () => {
		const { store, task, attach } = setup();

		attach("a", "builder");
		attach("b", "ai-review");
		attach("c", REFERENCE_PRESET);
		store.recordThreadTokens("a", 100);
		store.recordThreadTokens("b", 50);
		store.recordThreadTokens("c", 9999);

		expect(taskTokens(store, task.id)).toBe(150);
	});

	it("records bb's running total once, ignoring unknown, reference and unreported threads", async () => {
		const { store, attach } = setup();
		let total: number | null = 70;
		const agents = { tokens: async () => total };

		attach("a", "builder");
		attach("r", REFERENCE_PRESET);

		expect(await recordTokens({ agents, store }, "a")).toBe(true);
		expect(await recordTokens({ agents, store }, "a")).toBe(false);
		expect(await recordTokens({ agents, store }, "r")).toBe(false);
		expect(await recordTokens({ agents, store }, "zzz")).toBe(false);
		total = null;
		expect(await recordTokens({ agents, store }, "a")).toBe(false);
		total = Number.NaN;
		expect(await recordTokens({ agents, store }, "a")).toBe(false);
		expect(store.getThread("a")?.tokens).toBe(70);
		expect(store.getThread("r")?.tokens).toBeNull();
	});

	it("a bb error while reading counts as no report", async () => {
		const { store, attach } = setup();

		attach("a", "builder");

		expect(
			await recordTokens(
				{
					agents: {
						tokens: async () => {
							throw new Error("down");
						},
					},
					store,
				},
				"a",
			),
		).toBe(false);
	});

	it("the task's limit beats the project's; over means strictly more; no limit is never over", () => {
		expect(limitOf(500, 100)).toBe(500);
		expect(limitOf(null, 100)).toBe(100);
		expect(limitOf(undefined, null)).toBeNull();
		expect(overBudget(100, 100)).toBe(false);
		expect(overBudget(101, 100)).toBe(true);
		expect(overBudget(10 ** 12, null)).toBe(false);
		expect(budgetReason(1200, 1000)).toBe(
			"Превышен бюджет токенов: 1200 из 1000",
		);
	});
});
