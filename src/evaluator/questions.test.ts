import { describe, expect, it } from "vitest";
import { draftOf } from "../contract/fixtures.js";
import { addContract, CriterionStatus } from "../contract/index.js";
import type { BoardData } from "../flow/index.js";
import { QuestionSource } from "../store/index.js";
import { openStore } from "../store/test-db.js";
import { decide } from "./decide.js";
import { NOW, reportOf, withOwnerCriterion, withStatus } from "./fixtures.js";
import { type OpenQuestion, openQuestionProblems } from "./questions.js";
import { verdict } from "./schema.js";
import { contextText, submitVerdict } from "./tool.js";
import { EVALUATOR_PRESET } from "./types.js";
import { judge } from "./validate.js";

const FRESH = withStatus(CriterionStatus.Pending, CriterionStatus.Pending);
const start = { round: 1, pivoted: false };

const question = (over: Partial<OpenQuestion> = {}): OpenQuestion => ({
	id: 7,
	question: "Which region should the job run in?",
	blocking: false,
	answer: null,
	...over,
});

const problems = (
	report: unknown,
	open: OpenQuestion[],
	contract = FRESH,
): string[] => {
	const judged = judge(contract, report, start, NOW, open);

	return judged.ok ? [] : judged.errors;
};

const ownerReport = (over: Record<string, unknown> = {}) =>
	reportOf(["passed", "failed"], {
		verdict: "owner",
		question: "Which region should the job run in?",
		next: "make c2 render (c2)",
		blocking: false,
		...over,
	});

describe("the verdict's blocking field", () => {
	it("defaults to true: an owner verdict without it stops the task as before", () => {
		const parsed = verdict.parse(
			reportOf(["passed", "failed"], { verdict: "owner", question: "q" }),
		);

		expect(parsed.blocking).toBe(true);
	});

	it("takes false and refuses a non-boolean", () => {
		expect(verdict.parse(ownerReport()).blocking).toBe(false);
		expect(verdict.safeParse(ownerReport({ blocking: "no" })).success).toBe(
			false,
		);
	});
});

describe("done while the owner owes an answer", () => {
	it("is refused for a blocking question, naming it", () => {
		expect(problems(reportOf(), [question({ blocking: true })])).toEqual([
			expect.stringContaining(
				"done is refused: question #7 to the owner is still unanswered and blocks the task",
			),
		]);
	});

	it("is allowed once the question is answered", () => {
		expect(
			problems(reportOf(), [question({ blocking: true, answer: "eu-west" })]),
		).toEqual([]);
	});

	it("is allowed with an open question that blocks nothing and names no open criterion", () => {
		expect(problems(reportOf(), [question()])).toEqual([]);
		expect(
			problems(reportOf(), [question({ question: "Should c1 be renamed?" })]),
		).toEqual([]);
	});

	it("is refused for a question about a criterion the contract leaves unpassed", () => {
		const contract = withOwnerCriterion(FRESH);
		const base = reportOf();
		const done = {
			...base,
			criteria: [
				...base.criteria,
				{ id: "c3", status: "pending", evidence: null },
			],
		};
		const tied = question({ question: "Is the wording of c3 acceptable?" });

		expect(problems(done, [tied], contract)).toEqual([
			expect.stringContaining(
				"question #7 to the owner is still unanswered and is about c3, which is not passed",
			),
		]);
		expect(problems(done, [{ ...tied, answer: "yes" }], contract)).toEqual([]);
	});

	it("reports the question problem beside the criteria problems", () => {
		expect(
			problems(reportOf(["passed", "failed"]), [question({ blocking: true })]),
		).toHaveLength(2);
	});

	it("openQuestionProblems ignores an id that is only a prefix of another (c1 is not c10)", () => {
		expect(
			openQuestionProblems(FRESH, [question({ question: "about c10 only" })]),
		).toEqual([]);
	});
});

describe("owner with blocking false", () => {
	it("needs next, and next must name a criterion still to do", () => {
		expect(problems(ownerReport({ next: null }), [])).toEqual([
			expect.stringContaining("owner with blocking false needs next"),
		]);
		expect(problems(ownerReport({ next: "tidy things up" }), [])).toEqual([
			expect.stringContaining("next must name the id of a criterion"),
		]);
		expect(problems(ownerReport({ next: "make c2 render (c2)" }), [])).toEqual(
			[],
		);
	});

	it("a round that moved nothing needs the different-approach start, as a continue does", () => {
		const flat = reportOf(["failed", "failed"], {
			verdict: "owner",
			question: "Which region?",
			blocking: false,
			next: "retry c1 and c2",
		});

		expect(problems(flat, [])).toEqual([
			expect.stringContaining("this round moved no criterion"),
			expect.stringContaining("TRIZ template"),
		]);
		expect(
			problems(
				{
					...flat,
					next: "Different approach required: the previous approach did not move c1. Contradiction: more retries hide the failure but slow every run. Ideal final result: the failure shows itself without extra retries. Try: inversion, make the job report its own failure (c1)",
				},
				[],
			),
		).toEqual([]);
	});

	it("still needs the question", () => {
		expect(problems(ownerReport({ question: null }), [])).toEqual([
			expect.stringContaining("owner needs question"),
		]);
	});

	it("a blocking owner verdict needs no next", () => {
		expect(problems(ownerReport({ blocking: true, next: null }), [])).toEqual(
			[],
		);
	});
});

describe("decide: owner", () => {
	const base: BoardData = { taskId: "t1" };
	const run = (report: Record<string, unknown>, round = 1) =>
		decide({
			before: withStatus(CriterionStatus.Passed, CriterionStatus.Failed),
			after: withStatus(CriterionStatus.Passed, CriterionStatus.Failed),
			verdict: verdict.parse(report),
			data: { ...base, evalPivoted: true },
			round,
			maxRounds: 6,
		});

	it("a question that does not block sends the builder back like a continue, and counts the round", () => {
		const decision = run(ownerReport());

		expect(decision.route).toEqual({
			to: "rework",
			next: "make c2 render (c2)",
		});
		expect(decision.data.evalRound).toBe(1);
	});

	it("a blocking question stops the task for the person, the counters unchanged", () => {
		const decision = run(ownerReport({ blocking: true }));

		expect(decision.route).toEqual({
			to: "human",
			reason: "Evaluator needs you: Which region should the job run in?",
		});
		expect(decision.data.evalRound).toBe(0);
	});

	it("keeps the round limit: a non-blocking question in the last round hands the task over", () => {
		expect(run(ownerReport(), 6).route).toMatchObject({
			to: "human",
			reason: expect.stringContaining("rounds exhausted"),
		});
	});
});

describe("submitVerdict with the owner's queue", () => {
	const setup = () => {
		const store = openStore();
		const project = store.createProject({ prefix: "ABC", name: "Demo" });
		const task = store.createTask({ projectId: project.id, title: "t" });

		addContract(store, task.id, draftOf());
		store.attachThread({
			taskId: task.id,
			threadId: "eval-1",
			presetName: EVALUATOR_PRESET,
			title: "e",
		});
		store.armVerdict(
			task.id,
			"eval-1",
			contextText({ round: 1, pivoted: false }),
		);

		return { store, task };
	};

	it("refuses done while a blocking question of the task is open, stores nothing, and accepts it after the answer", () => {
		const { store, task } = setup();
		const asked = store.addOwnerQuestion({
			taskId: task.id,
			question: "Which region?",
			blocking: true,
			source: QuestionSource.Builder,
		});
		const refused = submitVerdict(store, "eval-1", reportOf(), NOW);

		expect(refused).toMatchObject({ ok: false });
		expect(refused.ok === false && refused.error).toContain(
			`question #${asked.id} to the owner is still unanswered`,
		);
		expect(store.getVerdictData(task.id)?.body).toBeNull();

		store.answerOwnerQuestion(asked.id, "eu-west");

		expect(submitVerdict(store, "eval-1", reportOf(), NOW)).toMatchObject({
			ok: true,
		});
	});

	it("does not count another task's questions", () => {
		const { store, task } = setup();
		const other = store.createTask({
			projectId: store.listProjects()[0]?.id ?? "",
			title: "other",
		});

		store.addOwnerQuestion({
			taskId: other.id,
			question: "elsewhere",
			blocking: true,
			source: QuestionSource.Evaluator,
		});

		expect(submitVerdict(store, "eval-1", reportOf(), NOW)).toMatchObject({
			ok: true,
		});
		expect(store.getVerdictData(task.id)?.body).not.toBeNull();
	});
});
