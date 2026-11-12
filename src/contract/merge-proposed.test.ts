import { describe, expect, it } from "vitest";
import { contractOf, draftOf } from "./fixtures.js";
import { mergeProposed } from "./merge-proposed.js";
import { saveDraft } from "./save.js";
import { CheckKind, CriterionStatus, GateKind, Priority } from "./types.js";

const passed = () => {
	const base = contractOf();

	return {
		...base,
		criteria: base.criteria.map((item) => ({
			...item,
			status: CriterionStatus.Passed,
			evidence: "seen",
		})),
	};
};

describe("mergeProposed", () => {
	it("without a contract the proposal is the contract", () => {
		expect(mergeProposed(undefined, draftOf())).toEqual(draftOf());
	});

	it("keeps what the contract has and adds a new criterion with a free id", () => {
		const merged = mergeProposed(passed(), {
			...draftOf(),
			criteria: [
				...draftOf().criteria,
				{
					id: "c1",
					text: "The deploy check passes",
					priority: Priority.Want,
					check: { kind: CheckKind.Command, how: "npm run deploy:check" },
				},
			],
		});

		expect(merged.criteria.map((item) => item.id)).toEqual(["c1", "c2", "c3"]);
		expect(merged.criteria[2]).toMatchObject({
			text: "The deploy check passes",
			priority: Priority.Want,
		});
	});

	it("does not add a criterion that says the same, whatever the case or spacing", () => {
		const merged = mergeProposed(passed(), {
			...draftOf(),
			criteria: [
				{
					id: "x1",
					text: "  the report job is scheduled for 09:00 ",
					priority: Priority.Must,
					check: { kind: CheckKind.Inspect, how: "elsewhere" },
				},
			],
		});

		expect(merged.criteria).toHaveLength(2);
	});

	it("adds to the lists and never replaces the goal or the runbook", () => {
		const merged = mergeProposed(
			{ ...passed(), runbook: "own runbook" },
			{
				...draftOf(),
				goal: "another goal",
				runbook: "another runbook",
				gates: [{ kind: GateKind.Delete, note: "drop the old table" }],
				assumptions: ["Timezone is UTC", "A new assumption"],
			},
		);

		expect(merged.goal).toBe(passed().goal);
		expect(merged.runbook).toBe("own runbook");
		expect(merged.gates.map((gate) => gate.kind)).toEqual(["send", "delete"]);
		expect(merged.assumptions).toEqual(["Timezone is UTC", "A new assumption"]);
	});

	it("saved with saveDraft, the criteria it had keep their status and the new one is pending", async () => {
		const { openStore } = await import("../store/test-db.js");
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Demo" });
		const task = store.createTask({ projectId: project.id, title: "t" });

		store.addContractData(task.id, JSON.stringify(passed()));

		const saved = saveDraft(
			store,
			task.id,
			mergeProposed(passed(), {
				...draftOf(),
				criteria: [
					...draftOf().criteria,
					{
						id: "c9",
						text: "Brand new",
						priority: Priority.Must,
						check: { kind: CheckKind.Owner, how: "ask" },
					},
				],
			}),
		);

		expect(
			saved.ok && saved.contract.criteria.map((item) => item.status),
		).toEqual([
			CriterionStatus.Passed,
			CriterionStatus.Passed,
			CriterionStatus.Pending,
		]);
	});
});
