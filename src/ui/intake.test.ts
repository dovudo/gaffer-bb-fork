import { describe, expect, it } from "vitest";
import { CheckKind } from "../contract/index.js";
import { briefInput } from "../intake/fixtures.js";
import { IntakeStatus } from "../intake/types.js";
import { validateBrief } from "../intake/validate.js";
import type { IntakeView } from "../intake/view.js";
import {
	addCriterion,
	addGate,
	editCriterion,
	editGate,
	linesOf,
	proposedCount,
	removeCriterion,
	removeGate,
	Step,
	skipTaskDraft,
	stepOf,
} from "./intake.js";

const brief = () => {
	const checked = validateBrief(briefInput());

	if (!checked.ok) {
		throw new Error(checked.errors.join());
	}

	return checked.value;
};

const view = (patch: Partial<IntakeView>): IntakeView => ({
	id: "int_1",
	tracker: "p",
	threadId: "thr_1",
	status: IntakeStatus.Interviewing,
	error: null,
	text: "x",
	question: null,
	waiting: false,
	brief: null,
	asked: 0,
	taskKey: null,
	model: null,
	preset: null,
	threadStatus: null,
	...patch,
});

describe("skipTaskDraft", () => {
	it("takes the first line as the title and keeps the whole text as the description", () => {
		expect(skipTaskDraft("Fix login\nIt fails on Safari")).toEqual({
			title: "Fix login",
			description: "Fix login\nIt fails on Safari",
		});
	});

	it("leaves the description empty for a one-line task", () => {
		expect(skipTaskDraft("  Fix login  ")).toEqual({
			title: "Fix login",
			description: "",
		});
	});

	it("cuts a long first line at 80 characters and keeps it all in the description", () => {
		const long = "a".repeat(120);
		const draft = skipTaskDraft(long);

		expect(draft.title).toHaveLength(80);
		expect(draft.title.endsWith("…")).toBe(true);
		expect(draft.description).toBe(long);
	});
});

describe("stepOf", () => {
	it("maps a session to what the window shows", () => {
		expect(stepOf(null)).toBe(Step.Form);
		expect(stepOf(view({ threadId: null }))).toBe(Step.Starting);
		expect(stepOf(view({}))).toBe(Step.Interview);
		expect(stepOf(view({ status: IntakeStatus.Failed }))).toBe(Step.Failed);
		expect(stepOf(view({ status: IntakeStatus.Proposed }))).toBe(Step.Review);
		expect(stepOf(view({ status: IntakeStatus.Approved }))).toBe(Step.Done);
		expect(stepOf(view({ status: IntakeStatus.Discarded }))).toBe(Step.Gone);
	});
});

describe("brief editing", () => {
	it("splits a textarea into lines and drops blanks", () => {
		expect(linesOf(" a \n\n b\n  ")).toEqual(["a", "b"]);
	});

	it("adds a criterion with the next free id; the brief stays valid once it is filled", () => {
		const added = addCriterion(brief());

		expect(added.contract.criteria.map((item) => item.id)).toEqual([
			"c1",
			"c2",
			"c3",
		]);
		expect(validateBrief(added).ok).toBe(false);

		const filled = editCriterion(added, 2, {
			text: "Rollback works",
			check: { kind: CheckKind.Command, how: "run it" },
		});

		expect(validateBrief(filled).ok).toBe(true);
	});

	it("forgets that a removed criterion was proposed, and a new one is the person's own", () => {
		const removed = removeCriterion(brief(), 1);

		expect(removed.proposedCriteria).toEqual([]);
		expect(proposedCount(brief())).toBe(1);
		expect(proposedCount(removed)).toBe(0);
		expect(
			addCriterion(removed).contract.criteria.map((item) => item.id),
		).toEqual(["c1", "c2"]);
		expect(proposedCount(addCriterion(removed))).toBe(0);
	});

	it("edits and removes gates", () => {
		const added = addGate(brief());

		expect(added.contract.gates).toHaveLength(2);
		expect(
			editGate(added, 1, { note: "deploy to prod" }).contract.gates[1]?.note,
		).toBe("deploy to prod");
		expect(removeGate(added, 0).contract.gates).toHaveLength(1);
	});
});
