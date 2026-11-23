import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { versionedBoard } from "../../test/fakes/versioned-board.js";
import { createVersionedEngine } from "../../test/fakes/versioned-engine.js";
import {
	addVersion,
	idleTaskIn,
	liveCore,
} from "../../test/fakes/versioned-tasks.js";
import { contractOf } from "../contract/fixtures.js";
import { CriterionStatus, writeContract } from "../contract/index.js";
import { recordEvaluatorQuestion } from "../owner-questions/index.js";
import { ReviewMark } from "../precheck/index.js";
import { boardHandlers } from "./handlers.js";
import { reviewDecision } from "./schema-review-lane.js";
import { boardRow } from "./schema-row.js";

let current: ReturnType<typeof createVersionedEngine> | undefined;

afterEach(() => current?.reset());

const flow = (name: string): unknown =>
	JSON.parse(
		readFileSync(
			new URL(`../../flows-proposed/${name}.flow.json`, import.meta.url),
			"utf8",
		),
	);

const rowIn = async (spec: unknown, stage: string, proven: boolean) => {
	current = createVersionedEngine();
	const test = current;

	addVersion(test, spec);

	const { task, coreTaskId } = await idleTaskIn(test, stage);
	const contract = contractOf();

	writeContract(
		test.store,
		task.id,
		{
			...contract,
			criteria: contract.criteria.map((item) => ({
				...item,
				status: proven ? CriterionStatus.Passed : CriterionStatus.Pending,
				evidence: proven ? "seen" : null,
			})),
		},
		true,
	);
	Object.assign(liveCore(test, coreTaskId).data, {
		noGit: true,
		judgedDone: { sha: null },
	});

	const rows = async () =>
		(
			await boardHandlers(versionedBoard(test).ports).board({
				trackerId: task.projectId,
			})
		).find((entry) => entry.key === task.key);

	return { task, test, rows };
};

describe("a board row in a Review stage (ADR 0082)", () => {
	it("carries the stage's actions and the marks, and survives the wire", async () => {
		const { rows } = await rowIn(flow("ops.v6"), "check", true);
		const row = await rows();

		expect(row?.review).toEqual({
			accept: "accept",
			back: "rework",
			plan: false,
			marks: {
				sha: null,
				checks: ReviewMark.NotRun,
				ai: ReviewMark.NotRun,
				evaluator: ReviewMark.Passed,
				questions: ReviewMark.Passed,
				passed: 2,
				total: 2,
				blocking: 0,
				caveats: [],
				shown: ["прогон команды: c2", "осмотр: c1"],
				unchecked: null,
				steps: 0,
			},
		});
		expect(boardRow.parse(JSON.parse(JSON.stringify(row)))).toEqual(row);
	});

	it("counts an open blocking question against the questions mark", async () => {
		const { rows, test, task } = await rowIn(flow("ops.v6"), "check", true);

		recordEvaluatorQuestion(test.store, task.id, "Which inbox?", true);

		expect((await rows())?.review?.marks?.questions).toBe(ReviewMark.Failed);
	});

	it("shows a plan without marks", async () => {
		const { rows } = await rowIn(flow("claude-sol.v10"), "plan_review", false);

		expect((await rows())?.review).toEqual({
			accept: "approvePlanStart",
			back: "rewritePlan",
			plan: true,
			marks: null,
		});
	});

	it("is absent, with no key at all, outside a Review stage", async () => {
		const { rows } = await rowIn(flow("ops.v6"), "needs_human", true);
		const row = await rows();

		expect(row && "review" in row).toBe(false);
	});

	it("gives the decision packet of a Review task, and none for another", async () => {
		const { task, test } = await rowIn(flow("ops.v6"), "check", true);
		const handlers = boardHandlers(versionedBoard(test).ports);
		const core = [...test.fake.tasks.values()][0];

		if (core) {
			core.data = {
				...core.data,
				preCheck: {
					sha: null,
					caveats: [],
					howToCheck: [
						{ step: "Открыть /reports", expected: "отчёт за сегодня есть" },
						{ step: "Открыть лог", expected: "ошибок нет" },
					],
					unchecked: ["первая настоящая отправка команде"],
				},
			};
		}

		const packet = await handlers.reviewDecision({ key: task.key });

		expect(packet).toMatchObject({
			done: [contractOf().goal],
			steps: [
				{ step: "Открыть /reports", expected: "отчёт за сегодня есть" },
				{ step: "Открыть лог", expected: "ошибок нет" },
			],
			fallbackSteps: false,
			unchecked: ["первая настоящая отправка команде"],
			diff: null,
			risks: [],
			fallbackRisks: true,
			threadId: null,
		});
		expect(
			packet?.criteria.map((item) => [item.id, item.status, item.evidence]),
		).toEqual([
			["c1", "passed", "seen"],
			["c2", "passed", "seen"],
		]);
		expect(
			reviewDecision.nullable().parse(JSON.parse(JSON.stringify(packet))),
		).toEqual(packet);

		const other = await rowIn(flow("ops.v6"), "needs_human", true);

		expect(
			await boardHandlers(versionedBoard(other.test).ports).reviewDecision({
				key: other.task.key,
			}),
		).toBeNull();
	});
});
