import { describe, expect, it } from "vitest";
import { openStore } from "../store/test-db.js";
import { PLANNER_PRESET, proposePlan } from "./propose.js";
import { newRecord, readRecord, updateRecord } from "./record.js";
import { PlanStatus } from "./types.js";

const good = {
	summary: "s",
	tasks: [
		{
			ref: "a",
			title: "A",
			description: "do a",
			acceptance: ["a works"],
			dependsOn: [],
			flow: "код",
			touches: "unknown",
		},
	],
};

const setup = (goal = "goal") => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const epic = store.createTask({ projectId: project.id, title: "goal" });

	store.savePlanData(epic.id, JSON.stringify(newRecord(goal, "")));
	store.attachThread({
		taskId: epic.id,
		threadId: "thr-1",
		presetName: PLANNER_PRESET,
		title: "plan",
	});
	updateRecord(store, epic.id, (record) => ({ ...record, threadId: "thr-1" }));

	return { store, epic };
};

describe("proposePlan", () => {
	it("stores a valid plan as the draft", () => {
		const { store, epic } = setup();
		const result = proposePlan(store, "thr-1", good, 15);

		expect(result.ok).toBe(true);
		expect(readRecord(store, epic.id)?.draft?.tasks).toHaveLength(1);
	});

	it("keeps the last good draft when a later plan is refused", () => {
		const { store, epic } = setup();

		proposePlan(store, "thr-1", good, 15);
		const bad = proposePlan(store, "thr-1", { summary: "x" }, 15);

		expect(bad.ok).toBe(false);
		expect(readRecord(store, epic.id)?.draft?.summary).toBe("s");
	});

	it("refuses a thread that is not a planner, one the goal does not wait on, and a finished round", () => {
		const { store, epic } = setup();

		store.attachThread({
			taskId: epic.id,
			threadId: "thr-other",
			presetName: "haiku",
			title: "builder",
		});
		expect(proposePlan(store, "thr-unknown", good, 15).ok).toBe(false);
		expect(proposePlan(store, "thr-other", good, 15).ok).toBe(false);

		store.attachThread({
			taskId: epic.id,
			threadId: "thr-old",
			presetName: PLANNER_PRESET,
			title: "old round",
		});
		expect(proposePlan(store, "thr-old", good, 15).ok).toBe(false);

		updateRecord(store, epic.id, (record) => ({
			...record,
			status: PlanStatus.Review,
		}));
		const late = proposePlan(store, "thr-1", good, 15);

		expect(!late.ok && late.error).toContain("already over");
		expect(readRecord(store, epic.id)?.draft).toBeNull();
	});

	it("accepts a thin plan for an evaluation goal and attaches a hint, once the draft is stored", () => {
		const { store, epic } = setup("Build a benchmark for the reply module");
		const result = proposePlan(store, "thr-1", good, 15);

		expect(result.ok && result.hint).toMatch(/^Consider: /);
		expect(readRecord(store, epic.id)?.draft?.tasks).toHaveLength(1);
	});

	it("has no hint for a plain goal or a complete evaluation plan", () => {
		const plain = setup("Ship the importer");
		const full = setup("Build a benchmark for the reply module");
		const complete = {
			...good,
			summary: "Freeze a hold-out, run the baseline, replay recorded answers",
		};

		expect(proposePlan(plain.store, "thr-1", good, 15)).toMatchObject({
			ok: true,
			hint: null,
		});
		expect(proposePlan(full.store, "thr-1", complete, 15)).toMatchObject({
			ok: true,
			hint: null,
		});
	});
});
