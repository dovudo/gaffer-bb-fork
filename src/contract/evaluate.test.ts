import { describe, expect, it } from "vitest";
import { applyEvaluation, recordEvaluation } from "./evaluate.js";
import { contractOf, draftOf } from "./fixtures.js";
import { readContract } from "./record.js";
import { saveDraft } from "./save.js";
import { CriterionStatus } from "./types.js";
import { contractWorld } from "./world.js";

describe("applyEvaluation", () => {
	it("sets status and evidence of the judged criteria and leaves the rest", () => {
		const applied = applyEvaluation(contractOf(), [
			{ id: "c2", status: "passed", evidence: "exit 0" },
		]);

		expect(applied.ok).toBe(true);
		expect(
			applied.ok &&
				applied.contract.criteria.map((item) => [
					item.id,
					item.status,
					item.evidence,
				]),
		).toEqual([
			["c1", CriterionStatus.Pending, null],
			["c2", CriterionStatus.Passed, "exit 0"],
		]);
	});

	it("lists every problem and applies nothing: unknown id, repeat, passed or failed without evidence", () => {
		const applied = applyEvaluation(contractOf(), [
			{ id: "c1", status: "passed", evidence: "  " },
			{ id: "c1", status: "failed", evidence: null },
			{ id: "c9", status: "pending", evidence: null },
		]);

		expect(applied).toEqual({
			ok: false,
			errors: [
				"c1: passed needs evidence",
				"c1: judged more than once",
				"c1: failed needs evidence",
				"c9: there is no such criterion",
			],
		});
	});

	it("refuses results that are not the right shape", () => {
		const applied = applyEvaluation(contractOf(), [
			{ id: "c1", status: "done", evidence: "x" },
		]);

		expect(applied.ok).toBe(false);
	});
});

describe("recordEvaluation", () => {
	it("stores the verdict of the evaluator on the task's contract", () => {
		const { store, task } = contractWorld();
		const { id } = task();

		saveDraft(store, id, draftOf());
		const recorded = recordEvaluation(store, id, [
			{ id: "c1", status: "failed", evidence: "no schedule found" },
		]);

		expect(recorded.ok).toBe(true);
		expect(readContract(store, id)?.criteria[0]).toMatchObject({
			status: "failed",
			evidence: "no schedule found",
		});
	});

	it("has nothing to record on a task without a contract, and stores nothing on a bad verdict", () => {
		const { store, task } = contractWorld();
		const { id } = task();

		expect(recordEvaluation(store, id, [])).toEqual({
			ok: false,
			errors: ["the task has no contract"],
		});

		saveDraft(store, id, draftOf());
		recordEvaluation(store, id, [{ id: "c1", status: "passed", evidence: "" }]);

		expect(readContract(store, id)?.criteria[0]?.status).toBe("pending");
	});
});
