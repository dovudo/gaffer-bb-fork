import { describe, expect, it } from "vitest";
import { AskKind, needsYouAsk, outageRetry } from "./needs-you-ask.js";

const ALL = [
	"answer",
	"replan",
	"aiRetry",
	"evalRetry",
	"toReview",
	"retry",
	"rebuild",
	"adopt",
	"investigate",
	"cancel",
];
const ask = (reason: string | null, actions = ALL, conflict = false) =>
	needsYouAsk({ reason, actions, conflict });

describe("needsYouAsk", () => {
	it("tells an outage of the AI review, the evaluator and the server from a real problem", () => {
		const review = ask(
			"AI review did not run: no reviewer is available: codex/gpt-6.1-sol: the thread ended as error; claude-code/claude-opus-5-5: failed to start (HTTP 502: hook did not decide within 10000ms)",
		);

		expect(review.kind).toBe(AskKind.Outage);
		expect(review.primary).toEqual(["aiRetry"]);
		expect(review.ask).toMatch(/^Nothing to decide/);
		expect(
			ask(
				"Evaluator did not run: no evaluator is available: codex: the thread ended as error; claude: provider not available",
			).primary,
		).toEqual(["evalRetry"]);
		expect(
			ask(
				"verify failed: git status --porcelain: machine host_x: Host is not connected",
			),
		).toMatchObject({ kind: AskKind.Outage, primary: ["rebuild"] });
		expect(
			ask(
				"Effect evaluate crashed: Cannot use a pool after calling end on the pool",
			).primary,
		).toEqual(["evalRetry"]);
	});

	it("retries a reviewer or evaluator that timed out, gave no verdict or had no checkout", () => {
		const cases: [string, string][] = [
			[
				"AI review did not run: the reviewer thread thr_demo_review ended as timeout",
				"aiRetry",
			],
			["AI review did not run: the reviewer gave no VERDICT line", "aiRetry"],
			["AI review did not run: the reviewer gave no answer", "aiRetry"],
			[
				"AI review did not run: could not prepare the reviewer's checkout: git worktree add --detach /w/TP-8.ai-review: fatal: '/w/TP-8.ai-review' already exists",
				"aiRetry",
			],
			[
				"Evaluator did not run: the evaluator thread thr_x ended as timeout",
				"evalRetry",
			],
			["Evaluator did not run: codex/gpt: gave no verdict", "evalRetry"],
			[
				"Evaluator did not run: could not prepare the evaluator's checkout: no space",
				"evalRetry",
			],
		];

		for (const [reason, effect] of cases) {
			expect(ask(reason), reason).toMatchObject({
				kind: AskKind.Outage,
				primary: [effect],
			});
		}

		expect(
			ask("AI review did not run: the reviewer thread thr_x ended as blocked")
				.kind,
		).not.toBe(AskKind.Outage);
	});

	it("retries the build when the agent could not be spawned on a disconnected host", () => {
		const reason =
			"build: could not spawn the agent: HTTP 502: Host is not connected";

		expect(outageRetry(reason)).toEqual({ effect: "rebuild", step: "work" });
		expect(ask(reason)).toMatchObject({
			kind: AskKind.Outage,
			primary: ["rebuild"],
		});
	});

	it("passes the engine's next retry through for an outage only", () => {
		const autoRetry = { at: 1_000, attempt: 2, of: 3 };

		expect(
			needsYouAsk({
				reason: "AI review did not run: the reviewer gave no VERDICT line",
				actions: ALL,
				conflict: false,
				autoRetry,
			}).autoRetry,
		).toEqual(autoRetry);
		expect(
			needsYouAsk({
				reason: "verify failed after 3 attempts: x",
				actions: ALL,
				conflict: false,
				autoRetry,
			}).autoRetry,
		).toBeNull();
	});

	it("shows an agent's or the evaluator's question with an answer box", () => {
		expect(ask("Which branch should the report target?")).toEqual({
			kind: AskKind.Question,
			ask: "Which branch should the report target?",
			why: "An agent needs your answer to go on.",
			primary: [],
			answer: true,
			autoRetry: null,
		});
		expect(
			ask("Evaluator needs you: Is $0.20 over the cap acceptable?").ask,
		).toBe("Is $0.20 over the cap acceptable?");
	});

	it("offers another round for failing checks and a stalled loop, never an action the stage lacks", () => {
		expect(
			ask("verify failed after 3 attempts: convex:\n```\nFAIL a\n```"),
		).toMatchObject({
			kind: AskKind.Checks,
			primary: ["rebuild", "investigate"],
		});
		expect(
			ask("Evaluator: stalled, the last two rounds moved no criterion.", [
				"retry",
				"cancel",
			]),
		).toMatchObject({ kind: AskKind.Stalled, primary: ["retry"] });
		expect(
			ask("AI review did not run: no reviewer is available: x", ["cancel"])
				.primary,
		).toEqual([]);
	});

	it("lists the AI reviewer's remaining findings and offers another round", () => {
		expect(
			ask(
				"AI review: blocking findings remain after 2 of 2 rounds: a.ts:1 — wrong total. | b.ts:2 — invented date.",
			),
		).toEqual({
			kind: AskKind.Findings,
			ask: "The AI reviewer still finds problems after its last round. Send the agent back to fix them?",
			why: "• a.ts:1 — wrong total.\n• b.ts:2 — invented date.",
			primary: ["rebuild", "toReview"],
			answer: false,
			autoRetry: null,
		});
	});

	it("names a conflict and falls back to a plain stop", () => {
		expect(ask("merge conflict in: package.json").kind).toBe(AskKind.Conflict);
		expect(ask("anything", ALL, true).kind).toBe(AskKind.Conflict);
		expect(ask(null, ["rebuild", "cancel"])).toMatchObject({
			kind: AskKind.Other,
			why: "The reason was not recorded.",
			primary: ["rebuild"],
		});
	});
});

describe("outageRetry", () => {
	it("is null for a reason that is not an outage", () => {
		expect(
			outageRetry("verify failed after 3 attempts: tests: 1 failed"),
		).toBeNull();
		expect(outageRetry("Evaluator: stalled, nothing moved")).toBeNull();
		expect(outageRetry("merge conflict in: a.ts")).toBeNull();
		expect(
			outageRetry(
				"verify failed after 3 attempts: api:\n```\nexpected 200, got HTTP 502\n```",
			),
		).toBeNull();
	});
});

describe("a verify that lost the project's machine", () => {
	const lost =
		"verify did not run: core: machine host_x: Host is not connected";

	it("runs the checks again where the flow offers that, else a new round", () => {
		expect(outageRetry(lost, [...ALL, "verifyRetry"])).toEqual({
			effect: "verifyRetry",
			step: "checks",
		});
		expect(outageRetry(lost, ALL)).toEqual({
			effect: "rebuild",
			step: "checks",
		});
		expect(ask(lost)).toMatchObject({
			kind: AskKind.Outage,
			primary: ["rebuild"],
		});
	});

	it("is an outage in the older reasons too: a last check or a git step that never reached the machine", () => {
		expect(
			outageRetry(
				"verify failed after 3 attempts: core: machine host_example123: Host is not connected",
				["verifyRetry"],
			),
		).toEqual({ effect: "verifyRetry", step: "checks" });
		expect(
			outageRetry(
				"verify failed: git status --porcelain: machine host_example123: Host is not connected",
			)?.step,
		).toBe("checks");
	});

	it("is not an outage when the checks ran and failed", () => {
		expect(
			outageRetry(
				"verify failed after 3 attempts: core:\n```\nexpected machine host_x: Host is not connected\n```",
			),
		).toBeNull();
		expect(
			outageRetry(
				"verify failed after 3 attempts: core: no commits ahead of main",
			),
		).toBeNull();
	});
});
