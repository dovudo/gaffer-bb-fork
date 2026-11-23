import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { type Contract, CriterionStatus } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import {
	exhaustedText,
	type GateInput,
	preReview,
	returnText,
} from "./gate.js";

const SHA = "abc1234567";
const proven = (): Contract => ({
	...contractOf(),
	criteria: contractOf().criteria.map((item) => ({
		...item,
		status: CriterionStatus.Passed,
		evidence: "seen",
	})),
});
const data: BoardData = {
	taskId: "t1",
	branch: "b",
	review: {
		reviewedSha: SHA,
		commits: [],
		diffStat: "",
		verify: [{ name: "test", ok: true, output: "" }],
	},
	aiVerdict: { sha: SHA, verdict: "passed" },
};
const input = (over: Partial<GateInput> = {}): GateInput => ({
	data,
	judged: SHA,
	contract: proven(),
	majorDrift: false,
	minorDrift: false,
	driftNote: null,
	applies: { ai: true, evaluator: true },
	blocking: 0,
	ownerStep: null,
	...over,
});

describe("preReview", () => {
	it("passes a clean result and keeps its commit", () => {
		expect(preReview(input())).toEqual({
			passed: true,
			record: { sha: SHA, caveats: [] },
		});
	});

	it("turns minor drift and the owner's own step into caveats", () => {
		expect(
			preReview(
				input({ minorDrift: true, driftNote: "a.txt", ownerStep: "deploy" }),
			),
		).toEqual({
			passed: true,
			record: {
				sha: SHA,
				caveats: ["нужен ваш шаг: deploy", "мелкий дрейф: a.txt"],
			},
		});
	});

	it("fails on major drift, a must without evidence and an open blocking question, all named", () => {
		const contract = proven();
		const [first] = contract.criteria;

		if (first) {
			first.evidence = null;
		}

		expect(
			preReview(
				input({ contract, majorDrift: true, driftNote: "x.sh", blocking: 1 }),
			),
		).toEqual({
			passed: false,
			reason:
				"evaluator — нет доказательства по критериям c1; evaluator — дрейф: x.sh; открыт блокирующий вопрос",
		});
	});

	it("passes a task without git whose flow has no checks or AI review (ops)", () => {
		expect(
			preReview(
				input({
					data: { taskId: "t1", noGit: true },
					judged: null,
					applies: { ai: false, evaluator: true },
				}),
			).passed,
		).toBe(true);
	});

	it("words the notice and the stop", () => {
		expect(returnText("x", 2, 6)).toBe(
			"Не прошла проверку перед Review: x. Возвращена в работу, круг 2/6",
		);
		expect(exhaustedText("x", 6)).toBe(
			"Не прошла проверку перед Review: x. Круги исчерпаны (6/6)",
		);
	});
});
