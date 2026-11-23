import { describe, expect, it } from "vitest";
import { contractOf } from "../contract/fixtures.js";
import { CriterionStatus } from "../contract/index.js";
import { type EvaluatorInput, evaluatorPrompt } from "./evaluator.js";

const input = (over: Partial<EvaluatorInput> = {}): EvaluatorInput => ({
	key: "ABC-7",
	contract: contractOf(),
	progress: "Round 1: working on c1\n## Done\nwrote it",
	round: 2,
	maxRounds: 6,
	files: ["src/a.ts", "README.md"],
	directory: "/wt/ABC-7.ai-review",
	cut: false,
	tool: "gaffer_verdict",
	now: "2026-03-10T12:00:00.000Z",
	...over,
});

describe("evaluatorPrompt", () => {
	it("carries the facts: task, goal, out of scope, gates, criteria, progress, changed files", () => {
		const text = evaluatorPrompt(input());

		expect(text).toContain("You are the evaluator of task ABC-7.");
		expect(text).toContain(
			"Round 2 of at most 6. The time now is 2026-03-10T12:00:00.000Z; a wait must end after it and at most 24 hours later.",
		);
		expect(text).toContain(
			"Goal (fixed): Daily report is sent to the team at 09:00",
		);
		expect(text).toContain("Out of scope (fixed): Changing the report layout");
		expect(text).toContain(
			"Gates (never performed by the pipeline): send: the first real send to the team",
		);
		expect(text).toContain(
			"c1 [previous status: pending] The report job is scheduled for 09:00 (check: inspect: read the scheduler config)",
		);
		expect(text).toContain("Project runbook: none");
		expect(text).toContain("wrote it");
		expect(text).toContain(
			"Files changed since the base (2):\n- src/a.ts\n- README.md",
		);
		expect(text).toContain(
			"read-only copy of the repository at /wt/ABC-7.ai-review",
		);
	});

	it("keeps every rule of the plan's prompt", () => {
		const text = evaluatorPrompt(input());

		for (const rule of [
			"you do not trust the report of the agent that did",
			'1. For every criterion, perform its check yourself on the real system: run the command, read the log, open the page. A claim in PROGRESS.md, a green test of a double, or "it should work" is not evidence. Put the evidence (command output, path and line, the record you saw) into `evidence`.',
			"2. Mark `passed` only with evidence. Doubt means `failed`. A check you cannot perform is `pending` with the reason, never `passed`.",
			"3. Look for drift: everything that changed and is not needed by a criterion, anything touching the out-of-scope list or a gate. Name each item. Set `drift`.",
			"4. Decide the verdict: `done` only if every criterion is passed and drift is none or minor-and-reverted; `continue` with `next` naming the criteria ids still to do and exactly what to change; `wait` when a criterion can only be checked later (give waitUntil within 24 hours and waitFor); `owner` when only the person can proceed (one concrete action, say whether it blocks).",
			"5. If the last two rounds did not move any criterion, require a different approach in `next`.",
			"Compare what changed (the diff for repositories; the actions listed in PROGRESS.md and DECISIONS.md and the system state for tasks without git) with the goal, the criteria and the out-of-scope list. Anything not needed by a criterion is drift. Name each drifting file or action.",
			"Do not fix anything yourself, do not change files or the system, do not perform gated actions, do not run anything that sends, spends or deletes. Report only through the gaffer_verdict tool",
			"Run every command in the foreground and wait for it to finish; start nothing in the background. Never end your turn before you have called the gaffer_verdict tool.",
			"say in the evidence what you did not run",
		]) {
			expect(text).toContain(rule);
		}
	});

	it("never counts the pipeline's bookkeeping as drift and sends a wrong criterion to the person", () => {
		const text = evaluatorPrompt(input());

		expect(text).toContain(
			"PROGRESS.md, DECISIONS.md and a .claude directory are the pipeline's own bookkeeping: they are never drift",
		);
		expect(text).toContain(
			"answer `owner` and put in `question` the corrected wording of that criterion",
		);
	});

	it("shows earlier evidence and the previous status of a judged criterion", () => {
		const contract = contractOf();
		const judged = {
			...contract,
			criteria: contract.criteria.map((item) => ({
				...item,
				status: CriterionStatus.Failed,
				evidence: "exit code 1: stack trace",
			})),
		};

		expect(evaluatorPrompt(input({ contract: judged }))).toContain(
			"[previous status: failed] The report job is scheduled for 09:00 (check: inspect: read the scheduler config) Earlier evidence: exit code 1: stack trace",
		);
	});

	it("without git it points to the actions and the system state, with no file list", () => {
		const text = evaluatorPrompt(
			input({ files: null, directory: "/wt/OPS-1" }),
		);

		expect(text).toContain("This task has no git repository.");
		expect(text).not.toContain("Files changed since the base");
		expect(text).not.toContain("read-only copy");
	});

	it("says when the builder's progress file is missing and when its round was cut", () => {
		const text = evaluatorPrompt(input({ progress: null, cut: true }));

		expect(text).toContain(
			"the file does not exist: the builder did not report",
		);
		expect(text).toContain("reached the round token limit");
		expect(evaluatorPrompt(input())).not.toContain("round token limit");
	});

	it("cuts a very long file list", () => {
		const files = Array.from({ length: 250 }, (_, index) => `f${index}.ts`);

		expect(evaluatorPrompt(input({ files }))).toContain("(50 more not listed)");
	});

	it("falls back to the project runbook when the contract has none, trimmed and cut at 8000", () => {
		const text = evaluatorPrompt(input({ projectRunbook: "  Run make dev\n" }));

		expect(text).toContain("Project runbook: Run make dev\n\n");
		expect(text).not.toContain("Project runbook: none");
		expect(
			evaluatorPrompt(input({ projectRunbook: "y".repeat(8100) })),
		).toContain(`Project runbook: ${"y".repeat(8000)}\n\n`);
		expect(
			evaluatorPrompt(input({ projectRunbook: "y".repeat(8100) })),
		).not.toContain("y".repeat(8001));
	});

	it("keeps the contract's own runbook when both exist", () => {
		const contract = { ...contractOf(), runbook: "For this task" };
		const text = evaluatorPrompt(
			input({ contract, projectRunbook: "For the project" }),
		);

		expect(text).toContain("Project runbook: For this task");
		expect(text).not.toContain("For the project");
	});

	it("is byte for byte the old prompt without a project runbook", () => {
		const plain = evaluatorPrompt(input());

		expect(evaluatorPrompt(input({ projectRunbook: null }))).toBe(plain);
		expect(evaluatorPrompt(input({ projectRunbook: "  " }))).toBe(plain);
		expect(plain).toContain("Project runbook: none\n\n");

		const contract = { ...contractOf(), runbook: "For this task" };

		expect(
			evaluatorPrompt(input({ contract, projectRunbook: "For the project" })),
		).toBe(evaluatorPrompt(input({ contract })));
	});

	it("asks a done report for hand-check steps for a person, what was not checked and the risky files (ADR 0084)", () => {
		const plain = evaluatorPrompt(input());

		expect(plain).toContain(
			"also give `howToCheck`: 2 to 6 steps, in Russian, for a person who did not read the code",
		);
		expect(plain).toContain("No file paths unless the step is a command.");
		expect(plain).toContain("Give `unchecked`");
		expect(plain).not.toContain("The task's own check section");
		expect(
			evaluatorPrompt(input({ checkSection: "1. Открыть /reports" })),
		).toContain(
			"The task's own check section, to build the steps from:\n1. Открыть /reports",
		);
	});
});
