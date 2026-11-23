import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import {
	CheckKind,
	type Contract,
	CriterionStatus,
	Priority,
} from "../contract/index.js";
import type { AiVerdict, BoardData } from "../flow/index.js";
import { marksOf } from "./marks.js";
import { type Marks, ReviewMark } from "./types.js";

const SHA = "abc123";
const green = {
	reviewedSha: SHA,
	commits: [],
	diffStat: "",
	verify: [{ name: "test", ok: true, output: "" }],
};
const code: BoardData = {
	taskId: "t1",
	branch: "gaffer/t1",
	review: green,
	aiVerdict: { sha: SHA, verdict: "passed" },
	judgedDone: { sha: SHA },
};
const proven = (): Contract => ({
	...contractOf(),
	criteria: contractOf().criteria.map((item) => ({
		...item,
		status: CriterionStatus.Passed,
		evidence: `seen ${item.id}`,
	})),
});
const sol = { ai: true, evaluator: true };

describe("marksOf", () => {
	it("passes a code task whose checks, AI review and evaluator agree on one commit", () => {
		expect(
			marksOf({ data: code, applies: sol, contract: proven(), blocking: 0 }),
		).toEqual({
			sha: SHA,
			checks: ReviewMark.Passed,
			ai: ReviewMark.Passed,
			evaluator: ReviewMark.Passed,
			questions: ReviewMark.Passed,
			passed: 2,
			total: 2,
			blocking: 0,
			caveats: [],
			shown: ["прогон команды: c2", "осмотр: c1"],
			unchecked: null,
			steps: 0,
		});
	});

	it("shows marks a flow does not have as not run: kanban has only the checks", () => {
		const marks = marksOf({
			data: { taskId: "t1", branch: "b", review: green },
			applies: { ai: false, evaluator: false },
			contract: undefined,
			blocking: 0,
		});

		expect([marks.checks, marks.ai, marks.evaluator]).toEqual([
			ReviewMark.Passed,
			ReviewMark.NotRun,
			ReviewMark.NotRun,
		]);
	});

	it("shows checks and AI review as not run for a task without git (ops)", () => {
		const marks = marksOf({
			data: { taskId: "t1", noGit: true, judgedDone: { sha: null } },
			applies: { ai: false, evaluator: true },
			contract: proven(),
			blocking: 0,
		});

		expect([marks.checks, marks.ai, marks.evaluator, marks.sha]).toEqual([
			ReviewMark.NotRun,
			ReviewMark.NotRun,
			ReviewMark.Passed,
			null,
		]);
	});

	const checks = (marks: Marks) => marks.checks;
	const ai = (marks: Marks) => marks.ai;
	const evaluator = (marks: Marks) => marks.evaluator;
	const red = [{ name: "t", ok: false, output: "" }];

	const unjudged = (): BoardData => {
		const { judgedDone: _done, ...rest } = code;

		return rest;
	};
	const old: AiVerdict = { sha: "old", verdict: "passed" };

	it.each([
		["a red check", { ...code, review: { ...green, verify: red } }, checks],
		["no check result", { ...code, review: null }, checks],
		["an AI review of another commit", { ...code, aiVerdict: old }, ai],
		["no AI review", { ...code, aiVerdict: null }, ai],
		[
			"an evaluator verdict of another commit",
			{ ...code, judgedDone: { sha: "old" } },
			evaluator,
		],
		["no evaluator verdict", unjudged(), evaluator],
	])("fails on %s", (_name, data: BoardData, pick) => {
		const marks = marksOf({
			data,
			applies: sol,
			contract: proven(),
			blocking: 0,
		});

		expect(pick(marks)).toBe(ReviewMark.Failed);
	});

	it("fails the evaluator when a must it judges has no evidence", () => {
		const contract = proven();
		const [first] = contract.criteria;

		if (first) {
			first.evidence = " ";
		}

		expect(
			marksOf({ data: code, applies: sol, contract, blocking: 0 }).evaluator,
		).toBe(ReviewMark.Failed);
	});

	it("fails the questions mark on an open blocking question", () => {
		expect(
			marksOf({ data: code, applies: sol, contract: proven(), blocking: 1 })
				.questions,
		).toBe(ReviewMark.Failed);
	});

	it("turns an owner check and an unmet want into caveats, not failures", () => {
		const contract = proven();
		contract.criteria.push(
			{
				id: "c3",
				text: "The owner likes the wording",
				priority: Priority.Must,
				check: { kind: CheckKind.Owner, how: "read it" },
				status: CriterionStatus.Pending,
				evidence: null,
			},
			{
				id: "c4",
				text: "A chart",
				priority: Priority.Want,
				check: { kind: CheckKind.Inspect, how: "look" },
				status: CriterionStatus.Failed,
				evidence: null,
			},
		);

		const marks = marksOf({ data: code, applies: sol, contract, blocking: 0 });

		expect(marks.evaluator).toBe(ReviewMark.Passed);
		expect(marks.caveats).toEqual([
			"ждут вашей проверки: c3",
			"не выполнены желательные: c4",
		]);
		expect([marks.passed, marks.total]).toEqual([2, 3]);
	});

	it("takes the hand-check steps and what was not checked from the evaluator's done, else from the contract", () => {
		const given = marksOf({
			data: {
				...code,
				preCheck: {
					sha: SHA,
					caveats: [],
					howToCheck: [
						{ step: "open /inbox", expected: "the mail is there" },
						{ step: "open /log", expected: "no error" },
					],
					unchecked: ["the live send"],
				},
			},
			applies: sol,
			contract: proven(),
			blocking: 0,
		});

		expect([given.steps, given.unchecked]).toEqual([2, ["the live send"]]);

		const contract = contractOf();
		const fallback = marksOf({
			data: code,
			applies: sol,
			contract,
			blocking: 0,
		});

		// Two pending musts: the packet lists them as steps; nothing was shown yet.
		expect([fallback.steps, fallback.unchecked, fallback.shown]).toEqual([
			2,
			null,
			[],
		]);
	});
});
