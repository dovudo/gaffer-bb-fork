import { describe, expect, it } from "vitest";
import { createTestBoard } from "../../test/fakes/board.js";
import { draftOf } from "../contract/fixtures.js";
import { recordEvaluation } from "../contract/index.js";

import { contractViewSchema, taskContractContract } from "./contract-task.js";

describe("contractGet and contractSave", () => {
	it("round trips a contract, reads null without one, and the view matches the schema", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");

		expect(await board.handlers.contractGet({ key: task.key })).toBeNull();

		const saved = await board.handlers.contractSave({
			key: task.key,
			contract: draftOf(),
		});
		const read = await board.handlers.contractGet({ key: task.key });

		expect(contractViewSchema.parse(saved)).toEqual(saved);
		expect(read).toEqual(saved);
		expect(read?.criteria.map((item) => item.status)).toEqual([
			"pending",
			"pending",
		]);
		expect(read?.approvedAt).not.toBeNull();
		expect(board.published.map((item) => item.channel)).toEqual([
			"gaffer-changed",
		]);
	});

	it("refuses an invalid contract with every problem and stores nothing", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");

		await expect(
			board.handlers.contractSave({
				key: task.key,
				contract: { goal: "", criteria: [] },
			}),
		).rejects.toThrow(
			"Gaffer: invalid contract: goal: goal must not be empty; criteria: at least one criterion is required",
		);
		expect(await board.handlers.contractGet({ key: task.key })).toBeNull();
	});

	it("does not accept a status or evidence in its input at all", () => {
		const input = taskContractContract.contractSave.input;
		const [first] = draftOf().criteria;
		const ok = { key: "ABC-1", contract: draftOf() };

		expect(input.safeParse(ok).success).toBe(true);
		expect(
			input.safeParse({
				...ok,
				contract: {
					...draftOf(),
					criteria: [{ ...first, status: "passed", evidence: "x" }],
				},
			}).success,
		).toBe(false);
		expect(input.safeParse({ ...ok, status: "passed" }).success).toBe(false);
	});

	it("saving again keeps what the evaluator wrote on criteria that did not change", async () => {
		const board = createTestBoard();
		const task = board.addTask("t");

		await board.handlers.contractSave({ key: task.key, contract: draftOf() });
		recordEvaluation(board.store, task.id, [
			{ id: "c1", status: "passed", evidence: "seen" },
		]);

		const again = await board.handlers.contractSave({
			key: task.key,
			contract: { ...draftOf(), goal: "Reworded goal" },
		});

		expect(again.goal).toBe("Reworded goal");
		expect(again.criteria[0]).toMatchObject({
			status: "passed",
			evidence: "seen",
		});
	});
});
