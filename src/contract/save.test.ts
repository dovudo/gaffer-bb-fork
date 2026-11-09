import { describe, expect, it } from "vitest";
import { recordEvaluation } from "./evaluate.js";
import { draftOf } from "./fixtures.js";
import { readContract, readStored } from "./record.js";
import { saveDraft } from "./save.js";
import { CheckKind, CriterionStatus } from "./types.js";
import { contractWorld } from "./world.js";

const judged = (
	taskId: string,
	store: ReturnType<typeof contractWorld>["store"],
) =>
	recordEvaluation(store, taskId, [
		{ id: "c1", status: "passed", evidence: "cron: 0 9 * * *" },
		{ id: "c2", status: "failed", evidence: "exit 1" },
	]);

describe("saveDraft", () => {
	it("round trips: what is saved is what is read, all pending, approved", () => {
		const { store, task } = contractWorld();
		const { id } = task();
		const saved = saveDraft(store, id, draftOf());

		expect(saved.ok).toBe(true);

		const stored = readStored(store, id);

		expect(stored?.approvedAt).not.toBeNull();
		expect(stored?.contract.goal).toBe(draftOf().goal);
		expect(
			stored?.contract.criteria.map((item) => [
				item.id,
				item.status,
				item.evidence,
			]),
		).toEqual([
			["c1", "pending", null],
			["c2", "pending", null],
		]);
	});

	it("stores nothing when the draft has problems and lists them all", () => {
		const { store, task } = contractWorld();
		const { id } = task();
		const saved = saveDraft(store, id, {
			...draftOf(),
			goal: "",
			criteria: [],
		});

		expect(saved).toEqual({
			ok: false,
			errors: [
				"goal: goal must not be empty",
				"criteria: at least one criterion is required",
			],
		});
		expect(readContract(store, id)).toBeUndefined();
	});

	it("keeps status and evidence of criteria that did not change and resets edited ones", () => {
		const { store, task } = contractWorld();
		const { id } = task();

		saveDraft(store, id, draftOf());
		judged(id, store);

		const [first, second] = draftOf().criteria;

		if (!first || !second) {
			throw new Error("fixture");
		}

		const edit = {
			...draftOf(),
			goal: "A new goal wording",
			criteria: [first, { ...second, text: "The report renders in 5 seconds" }],
		};

		saveDraft(store, id, edit);

		const after = readContract(store, id);

		expect(after?.goal).toBe("A new goal wording");
		expect(
			after?.criteria.map((item) => [item.id, item.status, item.evidence]),
		).toEqual([
			["c1", CriterionStatus.Passed, "cron: 0 9 * * *"],
			["c2", CriterionStatus.Pending, null],
		]);
	});

	it("resets a criterion whose check changed, and a new one starts pending", () => {
		const { store, task } = contractWorld();
		const { id } = task();

		saveDraft(store, id, draftOf());
		judged(id, store);

		const [first, second] = draftOf().criteria;

		if (!first || !second) {
			throw new Error("fixture");
		}

		const edit = {
			...draftOf(),
			criteria: [
				{ ...first, check: { ...first.check, how: "read the crontab too" } },
				second,
				{ id: "c3", text: "New", check: { kind: CheckKind.Owner, how: "ask" } },
			],
		};
		saveDraft(store, id, edit);

		expect(
			readContract(store, id)?.criteria.map((item) => [item.id, item.status]),
		).toEqual([
			["c1", "pending"],
			["c2", "failed"],
			["c3", "pending"],
		]);
	});

	it("refuses status and evidence in what an owner saves, and leaves the stored ones alone", () => {
		const { store, task } = contractWorld();
		const { id } = task();

		saveDraft(store, id, draftOf());
		judged(id, store);

		const sneaky = {
			...draftOf(),
			criteria: draftOf().criteria.map((item) => ({
				...item,
				status: "passed",
				evidence: "made up",
			})),
		};

		const saved = saveDraft(store, id, sneaky);

		expect(saved.ok).toBe(false);
		expect(
			readContract(store, id)?.criteria.map((item) => [
				item.status,
				item.evidence,
			]),
		).toEqual([
			["passed", "cron: 0 9 * * *"],
			["failed", "exit 1"],
		]);
	});
});
