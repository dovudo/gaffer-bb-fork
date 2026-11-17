import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import type { Project, Task } from "../store/index.js";
import {
	askLaterCommand,
	autonomyRules,
	OWNER_QUESTION_RULE,
	progressRules,
} from "./autonomy.js";
import { evaluatorPrompt, OWNER_BRIEF_RULE } from "./evaluator.js";
import { answersText, ownerAnswersOf, roundSection } from "./round.js";
import { seedPrompt } from "./seed.js";
import { ownerAnswerText } from "./steer.js";

const task: Task = {
	id: "t1",
	projectId: "p1",
	number: 1,
	key: "ABC-1",
	title: "Daily report",
	description: "Send the report.",
	priority: "none" as Task["priority"],
	parentTaskId: null,
	position: 1,
	stage: "backlog" as Task["stage"],
	createdAt: "now",
	updatedAt: "now",
};
const project: Project = {
	id: "p1",
	prefix: "ABC",
	name: "Demo",
	nextTaskNumber: 2,
	bbProjectId: null,
	createdAt: "now",
	archivedAt: null,
};
const base = {
	task,
	project,
	comments: [],
	presetInstructions: "",
	extraInstructions: "",
	contract: contractOf(),
};
const round = { number: 2, next: "fix c2" };

describe("answers from the owner in a fresh round's start prompt", () => {
	it("add no section and change no byte when there are no answers", () => {
		const plain = seedPrompt({ ...base, round });

		expect(seedPrompt({ ...base, round: { ...round, answers: [] } })).toBe(
			plain,
		);
		expect(plain).not.toContain("Answers from the owner");
	});

	it("add the section once, after This round, with each question and its answer", () => {
		const text = seedPrompt({
			...base,
			round: {
				...round,
				answers: [
					{ id: 3, question: "Which region?", answer: "eu-west" },
					{ id: 4, question: "Which bucket?", answer: "reports-prod" },
				],
			},
		});

		expect(text.match(/## Answers from the owner/g)).toHaveLength(1);
		expect(text).toContain("Question #3: Which region?\n  Answer: eu-west");
		expect(text).toContain(
			"Question #4: Which bucket?\n  Answer: reports-prod",
		);
		expect(text.indexOf("## This round")).toBeLessThan(
			text.indexOf("## Answers from the owner"),
		);
		expect(text.indexOf("## Answers from the owner")).toBeLessThan(
			text.indexOf("## Description"),
		);
	});

	it("never show them to a thread without a round", () => {
		expect(seedPrompt(base)).not.toContain("Answers from the owner");
	});

	it("roundSection itself is unchanged by answers", () => {
		expect(
			roundSection(
				{ ...round, answers: [{ id: 1, question: "q", answer: "a" }] },
				base.contract,
			),
		).toBe(roundSection(round, base.contract));
	});

	it("ownerAnswersOf keeps only answered questions, the latest ten, and answersText cuts long text", () => {
		const many = Array.from({ length: 12 }, (_, index) => ({
			id: index + 1,
			question: `q${index + 1}`,
			answer: index % 2 === 0 ? `a${index + 1}` : null,
		}));

		expect(ownerAnswersOf(many).map((item) => item.id)).toEqual([
			1, 3, 5, 7, 9, 11,
		]);
		expect(
			ownerAnswersOf(
				Array.from({ length: 14 }, (_, index) => ({
					id: index,
					question: "q",
					answer: "a",
				})),
			).map((item) => item.id),
		).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
		expect(answersText(undefined)).toBe("");
		expect(
			answersText([{ id: 1, question: "q", answer: "x".repeat(2000) }]),
		).toContain(`${"x".repeat(1500)}...`);
	});
});

describe("telling the builder and the evaluator about the queue", () => {
	it("the autonomy rules name the non-blocking command", () => {
		expect(autonomyRules("ABC-1")).toContain(askLaterCommand("ABC-1"));
		expect(askLaterCommand("ABC-1")).toContain("--non-blocking");
	});

	it("the live-thread message carries the id, the question and the answer", () => {
		const text = ownerAnswerText(
			{ id: 5, question: "Which region?" },
			"eu-west",
		);

		expect(text).toContain("question #5 (Which region?)");
		expect(text).toContain("eu-west");
	});

	const evaluatorBase = {
		key: "ABC-1",
		contract: contractOf(),
		progress: null,
		round: 1,
		maxRounds: 6,
		files: null,
		directory: "/wt",
		cut: false,
		tool: "gaffer_verdict",
		now: "2026-03-10T12:00:00.000Z",
	};

	it("the evaluator prompt lists the questions only when there are some", () => {
		expect(evaluatorPrompt(evaluatorBase)).not.toContain("put to the owner");
		expect(evaluatorPrompt({ ...evaluatorBase, questions: [] })).toBe(
			evaluatorPrompt(evaluatorBase),
		);

		const text = evaluatorPrompt({
			...evaluatorBase,
			questions: [
				{ id: 1, question: "Which region?", blocking: true, answer: null },
				{ id: 2, question: "Which bucket?", blocking: false, answer: "b1" },
			],
		});

		expect(text).toContain(OWNER_BRIEF_RULE);
		expect(text).toContain("#1 (blocking) Which region? - NOT ANSWERED YET");
		expect(text).toContain(
			"#2 (does not block) Which bucket? - owner's answer: b1",
		);
		expect(text).toContain(
			"An owner's answer is a decision: where it differs from the goal, a criterion or the task text, the answer wins",
		);
	});
});

describe("questions for the decision card (ADR 0068)", () => {
	it("tell the builder to ask in Russian with context, options and a recommendation", () => {
		expect(autonomyRules("ABC-1")).toContain(OWNER_QUESTION_RULE);

		for (const flag of ["--context", "--option", "--recommend", "--why"]) {
			expect(OWNER_QUESTION_RULE).toContain(flag);
		}

		expect(OWNER_QUESTION_RULE).toContain("Russian");
		expect(progressRules("ABC-1")).toContain("(рекомендую: <почему>)");
	});

	it("tell the evaluator to pass the options on with an owner verdict", () => {
		for (const field of ["`context`", "`options`", "`recommended`", "`why`"]) {
			expect(OWNER_BRIEF_RULE).toContain(field);
		}
	});
});
