import { describe, expect, it } from "vitest";
import { anchorBlock } from "./anchor.js";
import { contractOf, draftOf } from "./fixtures.js";
import { mergeDraft } from "./save.js";
import { contract } from "./schema.js";
import { CriterionStatus, Priority } from "./types.js";
import { validateContract, validateDraft } from "./validate.js";
import { contractText } from "./view.js";

const withWant = () => {
	const base = draftOf();

	return {
		...base,
		criteria: base.criteria.map((item, index) =>
			index === 1 ? { ...item, priority: Priority.Want } : item,
		),
	};
};

describe("criterion priority", () => {
	it("defaults to must in a draft and in a contract stored before priorities existed", () => {
		const bare = {
			goal: "g",
			criteria: [{ text: "t", check: { kind: "owner", how: "ask" } }],
		};
		const drafted = validateDraft(bare);

		expect(drafted.ok && drafted.value.criteria[0]?.priority).toBe("must");

		const stored = contract.parse({
			goal: "g",
			gates: [],
			assumptions: [],
			outOfScope: [],
			runbook: null,
			criteria: [
				{
					id: "c1",
					text: "t",
					check: { kind: "owner", how: "ask" },
					status: "passed",
					evidence: "seen",
				},
			],
		});

		expect(stored.criteria[0]?.priority).toBe("must");
		expect(validateContract(stored).ok).toBe(true);
	});

	it("refuses an unknown priority", () => {
		const input = draftOf();
		const checked = validateDraft({
			...input,
			criteria: [{ ...input.criteria[0], priority: "nice" }],
		});

		expect(checked.ok).toBe(false);
	});

	it("needs at least one must", () => {
		const input = withWant();
		const checked = validateDraft({
			...input,
			criteria: input.criteria.map((item) => ({
				...item,
				priority: Priority.Want,
			})),
		});

		expect(checked).toEqual({
			ok: false,
			errors: [expect.stringContaining("at least one criterion must have")],
		});
		expect(validateDraft(withWant()).ok).toBe(true);
	});

	it("is kept through an owner edit and a priority change keeps status and evidence", () => {
		const before = {
			...contractOf(),
			criteria: contractOf().criteria.map((item) => ({
				...item,
				status: CriterionStatus.Passed,
				evidence: "seen",
			})),
		};
		const checked = validateDraft(withWant());

		if (!checked.ok) {
			throw new Error("fixture");
		}

		const merged = mergeDraft(before, checked.value);

		expect(merged.criteria.map((item) => item.priority)).toEqual([
			"must",
			"want",
		]);
		expect(merged.criteria.map((item) => item.status)).toEqual([
			"passed",
			"passed",
		]);
	});

	it("marks wants in the anchor and the text view, and only wants", () => {
		const wanted = {
			...contractOf(),
			criteria: contractOf().criteria.map((item, index) => ({
				...item,
				priority: index === 1 ? Priority.Want : Priority.Must,
			})),
		};
		const anchor = anchorBlock(wanted);

		expect(anchor).toContain(
			"c2 [pending] The report renders without errors (want) (check:",
		);
		expect(anchor).not.toContain(
			"c1 [pending] The report job is scheduled for 09:00 (want)",
		);
		expect(anchor).toContain("Criteria marked (want) are nice to have");
		expect(
			contractText("ABC-1", {
				contract: wanted,
				approvedAt: null,
				updatedAt: "now",
			}),
		).toContain("c2 The report renders without errors (want)");
	});

	it("leaves the anchor as it was when there are no wants", () => {
		const anchor = anchorBlock(contractOf());

		expect(anchor).not.toContain("(want)");
		expect(anchor).toContain(
			"- c1 [pending] The report job is scheduled for 09:00 (check: inspect: read the scheduler config)",
		);
	});
});
