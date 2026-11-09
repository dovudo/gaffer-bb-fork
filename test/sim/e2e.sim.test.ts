import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
	createE2e,
	type E2e,
	InterruptAt,
	MINUTE,
	planOf,
} from "./e2e-world.js";

let w: E2e;

afterEach(() => w?.cleanup());

// A world whose planner hands over `deps` (ref -> what it waits for), a goal sent to it, the plan approved.
const goalWith = async (
	deps: Record<string, string[]>,
	options?: Parameters<typeof createE2e>[0],
) => {
	w = createE2e(options);
	w.world.planAgent = ({ tool }) => {
		tool(planOf(deps));

		return "idle";
	};
	// The notifier only records where tasks stand on its first pass; start from an empty board.
	await w.pass();

	return w.goal("Сделать сумматор");
};

// The agent writes a commit and ends its turn.
const built = async (key: string, tokens = 1000) => {
	w.agentCommit(key);
	await w.agentIdle(key, tokens);
};

const titles = () => w.pushed.map((message) => message.title);

describe("1. full path of a goal", () => {
	it("goal -> plan -> A -> PR -> merged -> B and C start by themselves -> goal done", async () => {
		const epic = await goalWith({ a: [], b: ["a"], c: ["a"] });

		// -- decompose -> planning -> plan_review
		expect(epic).toBe("ABC-1");
		expect(w.stageOf(epic)).toBe("plan_review");
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.fake.spawned[0]).toMatchObject({
			title: "Plan ABC-1 r1",
			metadata: { gafferRole: "planner", gafferEpic: w.taskOf(epic).id },
		});
		expect(
			w.systemOf(epic).some((body) => body.startsWith("**План готов**")),
		).toBe(true);
		// The planner's checkout is gone, nothing was pushed or opened.
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
		// One notification after the window, none before it.
		expect(w.pushed).toEqual([]);
		await w.time(59_000);
		expect(w.pushed).toEqual([]);
		await w.time(1_000);
		expect(titles()).toEqual(["ABC-1 ждёт вас: план на подтверждение"]);

		// -- "Утвердить и запустить": only A starts
		expect((await w.act(epic, "approvePlanStart")).ok).toBe(true);
		expect(w.stageOf(epic)).toBe("epic");
		expect(w.store.listTasks().map((task) => task.key)).toEqual([
			"ABC-1",
			"ABC-2",
			"ABC-3",
			"ABC-4",
		]);
		expect(
			w.store.blockersOf(w.taskOf("ABC-3").id).map((task) => task.key),
		).toEqual(["ABC-2"]);
		expect(
			w.store.blockersOf(w.taskOf("ABC-4").id).map((task) => task.key),
		).toEqual(["ABC-2"]);
		expect(w.stageOf("ABC-2")).toBe("building");
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(w.stageOf("ABC-4")).toBe("backlog");
		expect(w.fake.spawned).toHaveLength(2);

		// -- A: the builder gets the autonomy rules
		const builder = w.fake.spawned[1];
		expect(builder?.title).toContain("ABC-2");
		expect(builder?.metadata).toEqual({
			role: "builder",
			autonomy: "strict",
			taskKey: "ABC-2",
		});
		expect(builder?.prompt).toContain("Autonomy rules for task ABC-2");
		expect(builder?.prompt).toContain("bb gaffer-bb ask ABC-2 --question");
		expect(w.worktreeHas("ABC-2", "README.md")).toBe(true);
		expect(w.dataOf("ABC-2")).toMatchObject({
			branch: "gaffer/abc-2",
			threadId: "thread-2",
		});

		// -- A: green verify, AI review by the main Codex, the gate, the PR
		await built("ABC-2");
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(w.dataOf("ABC-2")).toMatchObject({
			prNumber: 7,
			prState: "OPEN",
			aiVerdict: { verdict: "passed" },
			reason: null,
		});
		expect(w.dataOf("ABC-2").aiVerdict?.sha).toBe(
			w.dataOf("ABC-2").review?.reviewedSha,
		);
		const reviewer = w.fake.spawned.filter((input) =>
			input.title.startsWith("AI review"),
		);
		expect(reviewer).toHaveLength(1);
		expect(reviewer[0]?.preset).toMatchObject({
			providerId: "codex",
			modelId: "gpt-6.1-sol",
		});
		const said = w.systemOf("ABC-2");
		expect(
			said.some((body) =>
				body.includes("AI review (gpt-6.1-sol), round 1/2: passed"),
			),
		).toBe(true);
		expect(said.some((body) => body.includes("Автоодобрено"))).toBe(true);
		expect(said.some((body) => body.includes("запасной"))).toBe(false);
		expect(w.pushes()).toBe(1);
		expect(w.remoteHasBranch("ABC-2")).toBe(true);
		expect(w.ghCreates()).toBe(1);
		// The task never waited in review, B and C did not move.
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(w.stageOf("ABC-4")).toBe("backlog");

		// -- pr_open: one notification
		await w.time(MINUTE);
		expect(titles()).toEqual([
			"ABC-1 ждёт вас: план на подтверждение",
			"ABC-2 ждёт вас: PR открыт",
		]);

		// -- checkPr while the PR is open changes nothing
		const quiet = w.systemOf("ABC-2").length;
		expect((await w.act("ABC-2", "checkPr")).ok).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(w.systemOf("ABC-2").length).toBe(quiet);
		expect(w.fake.spawned).toHaveLength(3);

		// -- checkPr after the merge: A is done, B and C start by themselves, once each
		w.mergePr("ABC-2");
		expect((await w.act("ABC-2", "checkPr")).ok).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.dataOf("ABC-2")).toMatchObject({
			prState: "MERGED",
			reason: null,
		});
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.stageOf("ABC-4")).toBe("building");
		const builders = w.fake.spawned.filter(
			(input) =>
				input.title.startsWith("ABC-") && !input.title.startsWith("AI review"),
		);
		expect(builders.map((input) => input.title.slice(0, 5))).toEqual([
			"ABC-2",
			"ABC-3",
			"ABC-4",
		]);
		for (const key of ["ABC-3", "ABC-4"]) {
			expect(
				w
					.systemOf(key)
					.filter(
						(body) => body === "Gaffer: зависимости выполнены, задача запущена",
					),
			).toHaveLength(1);
		}
		// Quiet passes start nothing more.
		await w.time(5 * MINUTE);
		expect(
			w.fake.spawned.filter((input) => input.title.startsWith("ABC-3")),
		).toHaveLength(1);
		expect(
			w.fake.spawned.filter((input) => input.title.startsWith("ABC-4")),
		).toHaveLength(1);
		expect(w.ghCreates()).toBe(1);

		// -- the epic sees the progress
		const rows = async () => {
			const board = await w.board.board({ trackerId: w.project.id });
			const list = Array.isArray(board)
				? board
				: (board as { rows: unknown[] }).rows;

			return list as {
				key: string;
				progress?: { done: number; total: number };
			}[];
		};
		expect((await rows()).find((row) => row.key === epic)?.progress).toEqual({
			done: 1,
			total: 3,
		});

		// -- B and C finish the same way
		await built("ABC-3");
		await built("ABC-4");
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		expect(w.stageOf("ABC-4")).toBe("pr_open");
		expect(w.pushes()).toBe(3);
		expect(w.ghCreates()).toBe(3);
		w.mergePr("ABC-3");
		w.mergePr("ABC-4");
		await w.act("ABC-3", "checkPr");
		expect(w.stageOf(epic)).toBe("epic");
		await w.act("ABC-4", "checkPr");
		expect(["ABC-2", "ABC-3", "ABC-4"].map((key) => w.stageOf(key))).toEqual([
			"done",
			"done",
			"done",
		]);
		expect(w.stageOf(epic)).toBe("done");
		expect((await rows()).find((row) => row.key === epic)?.progress).toEqual({
			done: 3,
			total: 3,
		});
		expect(
			w.fake.spawned.filter((input) => input.title.startsWith("ABC-2")),
		).toHaveLength(1);
		expect(w.warns).toEqual([]);
		// Nothing was stopped on the way, and the only notifications were the ones that wait for a person.
		expect(w.fake.stopped).toEqual([]);
		await w.time(5 * MINUTE);
		// B and C left pr_open inside the batching window, so nobody needs to hear of them.
		expect(titles()).toEqual([
			"ABC-1 ждёт вас: план на подтверждение",
			"ABC-2 ждёт вас: PR открыт",
		]);
		expect(w.ghCreates()).toBe(3);
	});

	// Expected: B starts from a base that contains A (ADR 0047: "start when dependencies are done" only makes
	// sense if the dependent can build on A's result). Actual: delivery=pr merges A on the remote only; claim
	// branches the worktree from the local `main` (src/effects/claim-steps.ts: `git worktree add -B <branch>
	// <path> <settings.base>`) and nothing fetches or fast-forwards it.
	it.fails("a dependent task builds on top of its merged dependency", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		await w.act(epic, "approvePlanStart");
		await built("ABC-2");
		w.mergePr("ABC-2");
		await w.act("ABC-2", "checkPr");

		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.worktreeHas("ABC-3", "abc-2.js")).toBe(true);
	});

	it("control: with the local main pulled by hand the dependent sees the merged work", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		await w.act(epic, "approvePlanStart");
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.pullMain();
		await w.act("ABC-2", "checkPr");

		expect(w.worktreeHas("ABC-3", "abc-2.js")).toBe(true);
	});
});

// Goal approved, A built, its PR merged and checked: B and C (when planned) are building.
const afterA = async (
	deps: Record<string, string[]> = { a: [], b: ["a"], c: ["a"] },
	options?: Parameters<typeof createE2e>[0],
) => {
	const epic = await goalWith(deps, options);

	await w.act(epic, "approvePlanStart");
	await built("ABC-2");
	w.mergePr("ABC-2");
	await w.act("ABC-2", "checkPr");

	return epic;
};

const spawnsOf = (key: string) =>
	w.fake.spawned.filter((input) => input.title.startsWith(key));
const reviewsOf = (key: string) =>
	w.fake.spawned.filter((input) => input.title.startsWith(`AI review ${key}`));

describe("2. the agent asks a question in the middle", () => {
	it("ask -> needs_human + one notification -> answer -> same thread steered -> on to the PR", async () => {
		await afterA();
		await w.time(MINUTE);
		const pushedBefore = w.pushed.length;
		const { threadId } = w.builder("ABC-3");
		const spawnedBefore = w.fake.spawned.length;
		const question = "Где взять ключ API?";

		// -- ask
		const asked = await w.agentAsks("ABC-3", question);
		expect(asked.exitCode).toBe(0);
		expect(w.stageOf("ABC-3")).toBe("needs_human");
		expect(w.dataOf("ABC-3")).toMatchObject({
			reason: question,
			question: null,
			threadId,
		});
		expect(
			w.commentsOf("ABC-3").filter((comment) => comment.kind === "agent"),
		).toEqual([
			{ kind: "agent", author: threadId, body: `Вопрос агента: ${question}` },
		]);
		expect(w.fake.stopped).toEqual([]);
		expect(w.fake.spawned).toHaveLength(spawnedBefore);
		// The sibling is not touched.
		expect(w.stageOf("ABC-4")).toBe("building");
		expect(w.pushed).toHaveLength(pushedBefore);
		await w.time(MINUTE);
		expect(
			w.pushed.slice(pushedBefore).map((message) => message.title),
		).toEqual([`ABC-3 ждёт вас: ${question}`]);

		// -- the agent ends its turn: the idle thread completes nothing
		await w.agentIdle("ABC-3", 1500);
		expect(w.stageOf("ABC-3")).toBe("needs_human");
		expect(
			w.world.ran.filter((name) => name === "verify@verifying"),
		).toHaveLength(1);

		// -- "Ответить и продолжить"
		const sentBefore = w.fake.sent.length;
		expect((await w.act("ABC-3", "answer", "Ключ в 1Password")).ok).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.dataOf("ABC-3")).toMatchObject({
			reason: null,
			question: null,
			threadId,
		});
		expect(w.fake.spawned).toHaveLength(spawnedBefore);
		const sent = w.fake.sent.slice(sentBefore);
		expect(sent).toHaveLength(1);
		expect(sent[0]?.threadId).toBe(threadId);
		expect(sent[0]?.text).toContain("Ключ в 1Password");
		expect(spawnsOf("ABC-3")).toHaveLength(1);

		// -- on the normal path
		await w.agentActive("ABC-3");
		await built("ABC-3", 2500);
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		expect(spawnsOf("ABC-3")).toHaveLength(1);
		expect(reviewsOf("ABC-3")).toHaveLength(1);
		expect(w.ghCreates()).toBe(2);
	});

	it("a second question while the first is on its way is refused", async () => {
		await afterA({ a: [], b: ["a"] });
		const { threadId } = w.builder("ABC-3");
		const ask = () =>
			w.cli.run(["ask", "ABC-3", "--question", "ещё вопрос", "--json"], {
				threadId,
			});

		const first = await ask();
		const second = await ask();
		await w.settle();

		expect(first.exitCode).toBe(0);
		expect(second.exitCode).not.toBe(0);
		expect(second.stdout ?? second.stderr ?? "").toContain(
			"already on its way",
		);
		expect(
			w.commentsOf("ABC-3").filter((comment) => comment.kind === "agent"),
		).toHaveLength(1);
		expect(w.stageOf("ABC-3")).toBe("needs_human");
	});

	it("a question from a thread that is not the builder is refused", async () => {
		await afterA({ a: [], b: ["a"] });
		const reviewer = w.attachReference("ABC-3");
		const result = await w.cli.run(
			["ask", "ABC-3", "--question", "чужой", "--json"],
			{
				threadId: reviewer,
			},
		);

		expect(result.exitCode).not.toBe(0);
		expect(w.stageOf("ABC-3")).toBe("building");
	});
});

describe("3. Codex is not available for the review of C", () => {
	it("falls back to Claude, says so, and the auto-approval still applies", async () => {
		await afterA();

		// B: the main reviewer.
		await built("ABC-3");
		expect(reviewsOf("ABC-3")[0]?.preset).toMatchObject({
			providerId: "codex",
		});
		expect(w.systemOf("ABC-3").some((body) => body.includes("запасной"))).toBe(
			false,
		);

		// Codex goes away before C is reviewed.
		w.fake.catalogs.set("codex", {
			available: false,
			loadError: "auth_required",
			models: [],
		});
		await built("ABC-4");

		const reviews = reviewsOf("ABC-4");
		expect(reviews).toHaveLength(1);
		expect(reviews[0]?.preset).toMatchObject({
			providerId: "claude-code",
			modelId: "claude-opus-5-5",
		});
		const said = w.systemOf("ABC-4");
		const note = said.find((body) => body.includes("запасной ревьюер"));
		expect(note).toContain("Ревью выполнил запасной ревьюер claude-opus-5-5");
		expect(note).toContain("codex/gpt-6.1-sol");
		expect(note).toContain("AI review (claude-opus-5-5), round 1/2: passed");
		expect(w.dataOf("ABC-4")).toMatchObject({
			aiVerdict: { verdict: "passed" },
			prNumber: 9,
		});
		expect(w.dataOf("ABC-4").aiVerdict?.sha).toBe(
			w.dataOf("ABC-4").review?.reviewedSha,
		);
		expect(said.some((body) => body.includes("Автоодобрено"))).toBe(true);
		expect(w.stageOf("ABC-4")).toBe("pr_open");
		// The PR body quotes the review.
		expect(
			w.gh.read().prs.find((pr) => pr.head === "gaffer/abc-4")?.body,
		).toContain("ABC-4");
		expect(w.ghCreates()).toBe(3);
	});

	it("when neither reviewer can run the task waits for a person and nothing is pushed", async () => {
		await afterA({ a: [], b: ["a"] });
		const pushes = w.pushes();

		w.fake.catalogs.set("codex", {
			available: false,
			loadError: null,
			models: [],
		});
		w.fake.catalogs.set("claude-code", {
			available: false,
			loadError: null,
			models: [],
		});
		await built("ABC-3");

		expect(w.stageOf("ABC-3")).toBe("needs_human");
		expect(w.dataOf("ABC-3").reason).toContain("AI-ревью не выполнено");
		expect(w.dataOf("ABC-3").aiVerdict).toBeNull();
		expect(w.pushes()).toBe(pushes);
		expect(w.ghCreates()).toBe(1);
		// A person can send it to the review without the AI and approve it by hand.
		expect((await w.act("ABC-3", "toReview")).ok).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("review");
		expect((await w.act("ABC-3", "approve")).ok).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		expect(w.ghCreates()).toBe(2);
	});

	it("the AI review asks for changes once, the builder is steered, the second round passes", async () => {
		await afterA({ a: [], b: ["a"] });
		let rounds = 0;

		w.world.review = () => {
			rounds += 1;

			return rounds === 1
				? {
						status: "idle",
						output: "SUMMARY: bug\n- [P1] off by one\nVERDICT: FAIL",
					}
				: { status: "idle", output: "SUMMARY: ok\nVERDICT: PASS" };
		};
		await built("ABC-3");
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.dataOf("ABC-3")).toMatchObject({
			aiReviewRound: 1,
			aiVerdict: null,
		});
		expect(w.fake.sent.at(-1)?.text).toContain("AI review round 1/2");
		expect(w.dataOf("ABC-3").reason).toBeNull();
		expect(w.ghCreates()).toBe(1);
		expect(
			spawnsOf("ABC-3").filter((input) => !input.title.startsWith("AI")),
		).toHaveLength(1);

		await built("ABC-3");
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		expect(reviewsOf("ABC-3")).toHaveLength(2);
		expect(w.dataOf("ABC-3").aiVerdict?.sha).toBe(
			w.dataOf("ABC-3").review?.reviewedSha,
		);
		expect(w.ghCreates()).toBe(2);
	});
});

describe("4. token budget", () => {
	it("over the limit: stopped with a reason, dependents wait, continue with a new limit, dependents start only after done", async () => {
		const epic = await goalWith(
			{ a: [], b: ["a"], c: ["a"] },
			{ settings: { tokenBudget: 5000 } },
		);

		await w.act(epic, "approvePlanStart");
		await w.agentActive("ABC-2");
		w.agentCommit("ABC-2");
		await w.agentIdle("ABC-2", 6000);

		// -- stopped
		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(w.dataOf("ABC-2")).toMatchObject({
			reason: "Превышен бюджет токенов: 6000 из 5000",
			budgetStage: "building",
		});
		expect(w.systemOf("ABC-2")).toContain(
			"Gaffer: Превышен бюджет токенов: 6000 из 5000. Треды задачи остановлены",
		);
		expect(w.store.listTaskThreads(w.taskOf("ABC-2").id)[0]).toMatchObject({
			tokens: 6000,
		});
		// The idle turn did not complete the stage.
		expect(w.ghCalls()).toEqual([]);
		expect(w.pushes()).toBe(0);
		// Dependents do not start, however many passes run.
		await w.time(5 * MINUTE);
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(w.stageOf("ABC-4")).toBe("backlog");
		expect(w.fake.spawned).toHaveLength(2);
		const rows = (await w.board.board({
			trackerId: w.project.id,
		})) as unknown as {
			key: string;
			tokens: number | null;
			tokenLimit: number | null;
		}[];
		expect(rows.find((row) => row.key === "ABC-2")).toMatchObject({
			tokens: 6000,
			tokenLimit: 5000,
		});
		// One notification for the stop.
		expect(w.pushed.map((message) => message.title)).toContain(
			"ABC-2 ждёт вас: Превышен бюджет токенов: 6000 из 5000",
		);

		// -- a limit that is not above the use is refused
		await expect(
			w.board.continueBudget({ key: "ABC-2", limit: 6000 }),
		).rejects.toThrow("above the 6000 tokens");
		expect(w.stageOf("ABC-2")).toBe("needs_human");

		// -- continue with a new limit
		await w.board.continueBudget({ key: "ABC-2", limit: 20000 });
		await w.settle();
		expect(w.stageOf("ABC-2")).toBe("building");
		expect(w.dataOf("ABC-2")).toMatchObject({
			tokenLimit: 20000,
			budgetStage: null,
			reason: null,
		});
		expect(spawnsOf("ABC-2")).toHaveLength(1);
		await w.agentIdle("ABC-2", 8000);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		// -- dependents still wait for done
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(w.stageOf("ABC-4")).toBe("backlog");
		w.mergePr("ABC-2");
		await w.act("ABC-2", "checkPr");
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.stageOf("ABC-4")).toBe("building");
	});

	it("exactly at the limit does not stop; a repeated idle after the stop does not stop twice", async () => {
		const epic = await goalWith({ a: [] }, { settings: { tokenBudget: 5000 } });

		await w.act(epic, "approvePlanStart");
		w.agentCommit("ABC-2");
		await w.agentIdle("ABC-2", 5000);
		expect(w.stageOf("ABC-2")).toBe("pr_open");

		const second = await goalWith(
			{ a: [] },
			{ settings: { tokenBudget: 5000 } },
		);

		await w.act(second, "approvePlanStart");
		await w.agentIdle("ABC-2", 5001);
		await w.lifecycle.idle(w.builder("ABC-2").threadId);
		await w.lifecycle.idle(w.builder("ABC-2").threadId);
		await w.settle();
		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(
			w.systemOf("ABC-2").filter((body) => body.includes("Превышен")),
		).toHaveLength(1);
	});

	it("the reviewer's tokens push the task over: the verdict is kept as a comment, not applied", async () => {
		const epic = await goalWith({ a: [] }, { settings: { tokenBudget: 5000 } });

		await w.act(epic, "approvePlanStart");
		w.world.review = () => {
			w.fake.tokenTotals.set(`thread-${w.fake.spawned.length}`, 4500);

			return { status: "idle", output: "SUMMARY: ok\nVERDICT: PASS" };
		};
		w.agentCommit("ABC-2");
		await w.agentIdle("ABC-2", 1000);

		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(w.dataOf("ABC-2")).toMatchObject({ budgetStage: "ai_review" });
		expect(w.dataOf("ABC-2").aiVerdict ?? null).toBeNull();
		expect(
			w.systemOf("ABC-2").some((body) => body.includes("not applied")),
		).toBe(true);
		expect(w.pushes()).toBe(0);

		await w.board.continueBudget({ key: "ABC-2", limit: 50000 });
		await w.settle();
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(w.dataOf("ABC-2").aiVerdict?.verdict).toBe("passed");
	});
});

describe("5. a dependency is canceled", () => {
	it("A canceled: B and C park in needs_human, nothing starts, a hand start is refused", async () => {
		const epic = await goalWith({ a: [], b: ["a"], c: ["a"] });

		await w.act(epic, "approvePlanStart");
		await w.time(MINUTE);
		const spawned = w.fake.spawned.length;
		const before = w.pushed.length;

		expect((await w.act("ABC-2", "cancel")).ok).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("canceled");
		for (const key of ["ABC-3", "ABC-4"]) {
			expect(w.stageOf(key)).toBe("needs_human");
			expect(w.dataOf(key).reason).toBe("зависимость ABC-2 отменена");
			expect(w.systemOf(key)).toContain(
				"Gaffer: зависимость ABC-2 отменена; задача ждёт вашего решения",
			);
			expect(
				w.taskOf(key).id && w.store.autostartTasks().map((task) => task.key),
			).not.toContain(key);
		}
		expect(w.fake.spawned).toHaveLength(spawned);
		await w.time(5 * MINUTE);
		expect(w.fake.spawned).toHaveLength(spawned);
		expect(w.stageOf("ABC-3")).toBe("needs_human");

		// Two tasks entered needs_human together: one summary, not two pushes.
		expect(w.pushed.slice(before)).toHaveLength(1);
		expect(w.pushed[before]?.title).toBe("2 задач(и) ждут вас");

		// Starting by hand is refused with the reason.
		const retry = await w.act("ABC-3", "retry");
		expect(retry.ok).toBe(false);
		expect(retry.ok === false && retry.error).toContain("ABC-2 was canceled");
		expect(w.stageOf("ABC-3")).toBe("needs_human");
		// The goal stays open.
		expect(w.stageOf(epic)).toBe("epic");
	});

	// Expected: cancelling the goal also stops its plan (the tasks that wait must not start later, the task
	// that runs is stopped, or at least the autostart marks are dropped). Actual: `cancel` on the epic only
	// moves the epic (stopThen on the epic's own threads); its children keep their autostart marks and are
	// started by src/engine/schedule.ts `startReady` once A is done.
	it.fails("cancelling the goal stops the rest of the plan from starting", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		await w.act(epic, "approvePlanStart");
		await w.act(epic, "cancel");
		expect(w.stageOf(epic)).toBe("canceled");
		await built("ABC-2");
		w.mergePr("ABC-2");
		await w.act("ABC-2", "checkPr");

		expect(w.stageOf("ABC-3")).not.toBe("building");
	});
});

describe("6. no auto-approval", () => {
	it("autoApprove off with delivery pr: waits in review, a person approves, then the PR", async () => {
		w = createE2e({ settings: { autoApprove: "off" } });
		await w.pass();
		const task = w.task("Add sum");

		expect(task.key).toBe("ABC-1");
		await w.act("ABC-1", "plan");
		await w.act("ABC-1", "start");
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("review");
		expect(w.dataOf("ABC-1").aiVerdict?.verdict).toBe("passed");
		expect(
			w.systemOf("ABC-1").some((body) => body.includes("Автоодобрено")),
		).toBe(false);
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
		expect(w.world.ran).not.toContain("openPr@pr_opening");
		await w.time(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual([
			"ABC-1 ждёт вас: ревью",
		]);

		expect((await w.act("ABC-1", "approve")).ok).toBe(true);
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(w.pushes()).toBe(1);
		expect(w.ghCreates()).toBe(1);
	});

	it("delivery merge: waits in review, merges locally only after the approval; no push, no gh", async () => {
		w = createE2e({ settings: { delivery: "merge", autoApprove: "off" } });
		await w.pass();
		w.task("Add sum");
		await w.act("ABC-1", "plan");
		await w.act("ABC-1", "start");
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("review");
		const mainBefore = w.mainHead();
		expect(w.mainHead()).toBe(mainBefore);
		await w.time(5 * MINUTE);
		expect(w.stageOf("ABC-1")).toBe("review");
		expect(w.mainHead()).toBe(mainBefore);

		expect((await w.act("ABC-1", "approve")).ok).toBe(true);
		expect(w.stageOf("ABC-1")).toBe("done");
		expect(w.mainHead()).not.toBe(mainBefore);
		expect(w.mainHead()).toBe(w.dataOf("ABC-1").mergedSha);
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
		expect(w.gh.calls()).toEqual([]);
	});

	it("when-green with delivery merge is refused when saved", () => {
		expect(() =>
			createE2e({ settings: { delivery: "merge", autoApprove: "when-green" } }),
		).toThrow(/when-green needs delivery pr/);
	});

	it("when-green with delivery pr but red checks waits for a person", async () => {
		w = createE2e({
			settings: { verify: [{ name: "tests", run: "false" }], maxAttempts: 1 },
		});
		await w.pass();
		w.task("Add sum");
		await w.act("ABC-1", "plan");
		await w.act("ABC-1", "start");
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("needs_human");
		expect(reviewsOf("ABC-1")).toHaveLength(0);
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
	});
});

// One task, started by hand, built and reviewed up to the PR step.
const single = async (options?: Parameters<typeof createE2e>[0]) => {
	w = createE2e(options);
	await w.pass();
	w.task("Add sum");
	await w.act("ABC-1", "plan");
	await w.act("ABC-1", "start");
};
const prNotices = () =>
	w.pushed.filter((message) => message.title.endsWith("PR открыт"));

describe("7. restart and replay", () => {
	it("push done, process dies before the PR step is stored: no second PR, no second notification", async () => {
		await single();
		w.world.crash = {
			effect: "openPr",
			checkpoint: { name: "pr: push", at: InterruptAt.After },
		};
		await built("ABC-1");

		// The process is dead: pushed, nothing opened, the task still in pr_opening.
		expect(w.world.crashes).toBe(1);
		expect(w.stageOf("ABC-1")).toBe("pr_opening");
		expect(w.pushes()).toBe(1);
		expect(w.remoteHasBranch("ABC-1")).toBe(true);
		expect(w.ghCreates()).toBe(0);

		w.restart();
		await w.settle();
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(w.ghCreates()).toBe(1);
		expect(w.gh.read().prs).toHaveLength(1);
		expect(
			w.systemOf("ABC-1").filter((body) => body.startsWith("Gaffer: PR #7")),
		).toHaveLength(1);

		await w.time(MINUTE);
		w.restart();
		await w.time(5 * MINUTE);
		expect(prNotices()).toHaveLength(1);
		expect(w.gh.read().prs).toHaveLength(1);
	});

	it("the PR is created but its step result is lost: the replay reuses it", async () => {
		await single();
		w.world.crash = {
			effect: "openPr",
			checkpoint: { name: "pr: open", at: InterruptAt.After },
		};
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("pr_opening");
		expect(w.ghCreates()).toBe(1);

		w.restart();
		await w.settle();
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(w.ghCreates()).toBe(1);
		expect(w.gh.read().prs).toHaveLength(1);
		expect(w.dataOf("ABC-1")).toMatchObject({ prNumber: 7, prState: "OPEN" });
		await w.time(MINUTE);
		w.restart();
		await w.time(5 * MINUTE);
		expect(prNotices()).toHaveLength(1);
	});

	it("gh stores the PR and then the connection drops: visible failure, retry reuses the PR", async () => {
		await single();
		w.gh.update((state) => {
			state.createDropsAfterStoring = true;
		});
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("needs_human");
		expect(w.dataOf("ABC-1").reason).toContain("gh pr create не удался");
		expect(w.gh.read().prs).toHaveLength(1);
		await w.time(MINUTE);

		w.gh.update((state) => {
			state.createDropsAfterStoring = false;
		});
		expect((await w.act("ABC-1", "prRetry")).ok).toBe(true);
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(w.ghCreates()).toBe(1);
		expect(w.gh.read().prs).toHaveLength(1);
		await w.time(MINUTE);
		expect(w.pushed.map((message) => message.title)).toEqual([
			expect.stringContaining("gh pr create"),
			"ABC-1 ждёт вас: PR открыт",
		]);
	});

	it("after A is done a restart or a stale mark does not start B twice", async () => {
		await afterA({ a: [], b: ["a"] });
		expect(spawnsOf("ABC-3")).toHaveLength(1);

		for (let index = 0; index < 3; index += 1) {
			w.restart();
			await w.time(MINUTE);
		}

		// A mark that survived (the clear was lost) finds the task already started and only clears itself.
		w.store.setAutostart(w.taskOf("ABC-3").id, true);
		await w.settle();
		expect(w.store.autostartTasks()).toEqual([]);
		expect(spawnsOf("ABC-3")).toHaveLength(1);
		expect(
			w
				.systemOf("ABC-3")
				.filter(
					(body) => body === "Gaffer: зависимости выполнены, задача запущена",
				),
		).toHaveLength(1);
		expect(w.stageOf("ABC-3")).toBe("building");
	});

	it("a restart in the middle of plan approval makes no second set of tasks", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		w.world.crash = {
			effect: "approvePlanStart",
			checkpoint: { name: "plan: link", at: InterruptAt.Before },
		};
		await w.act(epic, "approvePlanStart");
		expect(w.world.crashes).toBe(1);
		expect(w.stageOf(epic)).toBe("plan_review");
		// Children exist already, nothing started: the edges are not written yet.
		expect(w.store.listTasks()).toHaveLength(3);
		expect(w.store.autostartTasks()).toEqual([]);

		w.restart();
		await w.settle();
		expect(w.stageOf(epic)).toBe("epic");
		expect(w.store.listTasks()).toHaveLength(3);
		expect(w.store.blockersOf(w.taskOf("ABC-3").id)).toHaveLength(1);
		expect(
			w.systemOf("ABC-2").filter((body) => body.startsWith("Создано из плана")),
		).toHaveLength(1);
		expect(w.stageOf("ABC-2")).toBe("building");
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(spawnsOf("ABC-2")).toHaveLength(1);
	});

	it("a restart in the middle of a PR check after the merge makes the task done once", async () => {
		await single();
		await built("ABC-1");
		w.mergePr("ABC-1");
		w.world.crash = {
			effect: "checkPr",
			checkpoint: { name: "remove worktree", at: InterruptAt.After },
		};
		await w.act("ABC-1", "checkPr");
		expect(w.stageOf("ABC-1")).toBe("pr_open");

		w.restart();
		await w.settle();
		expect(w.stageOf("ABC-1")).toBe("done");
		expect(
			w.systemOf("ABC-1").filter((body) => body.includes("влит")),
		).toHaveLength(1);
	});
});

describe("8. a reference (imported) thread on a task", () => {
	it("its activity changes nothing, a stop does not touch it, its tokens are not counted", async () => {
		await afterA({ a: [], b: ["a"] }, { settings: { tokenBudget: 5000 } });
		const { threadId } = w.builder("ABC-3");
		const reference = w.attachReference("ABC-3");
		const ran = w.world.ran.length;
		const status = () =>
			w.threadsOf("ABC-3").find((thread) => thread.threadId === reference);

		// The user continues their own session by hand: active, then idle, with a huge token total.
		await w.referenceTurn(reference, 900_000, "active");
		expect(status()?.liveStatus).toBe("idle");
		await w.referenceTurn(reference, 900_000, "idle");
		await w.referenceTurn(reference, 950_000, "idle");

		expect(status()?.liveStatus).toBe("idle");
		expect(status()?.tokens ?? null).toBeNull();
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.dataOf("ABC-3")).toMatchObject({ threadId, reason: null });
		expect(w.world.ran).toHaveLength(ran);
		expect(w.systemOf("ABC-3").some((body) => body.includes("Превышен"))).toBe(
			false,
		);

		// The builder's own tokens are counted alone.
		await w.agentActive("ABC-3");
		w.fake.tokenTotals.set(threadId, 1200);
		await w.lifecycle.active(threadId);
		const rows = (await w.board.board({
			trackerId: w.project.id,
		})) as unknown as {
			key: string;
			tokens: number | null;
		}[];
		w.agentCommit("ABC-3");
		await w.agentIdle("ABC-3", 1200);
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		const row = (
			(await w.board.board({ trackerId: w.project.id })) as typeof rows
		).find((item) => item.key === "ABC-3");
		expect(row?.tokens).toBe(1200);

		// Rework to building, then stop: the builder is stopped, the reference thread is not.
		await w.act("ABC-3", "reworkPr", "поправь");
		await w.agentActive("ABC-3");
		expect((await w.act("ABC-3", "stop")).ok).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("todo");
		expect(w.fake.stopped).toContain(threadId);
		expect(w.fake.stopped).not.toContain(reference);
		await w.act("ABC-3", "cancel");
		expect(w.stageOf("ABC-3")).toBe("canceled");
		expect(w.fake.stopped).not.toContain(reference);
		expect(
			w.calls.filter(
				(call) => call.includes(reference) && call.startsWith("send"),
			),
		).toEqual([]);
	});

	it("it can not ask on behalf of the task, and a waiting interaction in it is ignored", async () => {
		await afterA({ a: [], b: ["a"] });
		const reference = w.attachReference("ABC-3");
		const result = await w.cli.run(
			["ask", "ABC-3", "--question", "x", "--json"],
			{ threadId: reference },
		);

		expect(result.exitCode).not.toBe(0);
		w.fake.waitings.set(reference, "Allow?");
		await w.time(MINUTE);
		await w.lifecycle.waiting(reference, "Allow?");
		await w.settle();
		expect(w.stageOf("ABC-3")).toBe("building");
	});
});

describe("9. races", () => {
	it("a double click on 'approve and start' makes one set of tasks and starts A once", async () => {
		const epic = await goalWith({ a: [], b: ["a"], c: ["a"] });
		const answers = await w.actTwice(epic, "approvePlanStart");

		// The second click is either refused by the stage or preempts the same idempotent effect.
		expect(answers.filter((answer) => answer.ok).length).toBeGreaterThanOrEqual(
			1,
		);
		expect(w.stageOf(epic)).toBe("epic");
		expect(w.store.listTasks().map((task) => task.key)).toEqual([
			"ABC-1",
			"ABC-2",
			"ABC-3",
			"ABC-4",
		]);
		expect(
			w.store
				.listTasks()
				.flatMap((task) =>
					w.store
						.blockersOf(task.id)
						.map((blocker) => `${blocker.key}>${task.key}`),
				),
		).toEqual(["ABC-2>ABC-3", "ABC-2>ABC-4"]);
		expect(
			w.systemOf(epic).filter((body) => body.startsWith("**План утверждён")),
		).toHaveLength(1);
		expect(spawnsOf("ABC-2")).toHaveLength(1);
		expect(w.stageOf("ABC-3")).toBe("backlog");
	});

	it("a click on 'approve' after the stage moved on is refused and changes nothing", async () => {
		const epic = await goalWith({ a: [] });

		await w.act(epic, "approvePlanStart");
		const second = await w.act(epic, "approvePlanStart");

		expect(second.ok).toBe(false);
		expect(second.ok === false && second.error).toContain(
			"not allowed in epic",
		);
		expect(w.store.listTasks()).toHaveLength(2);
	});

	it("a double 'check PR' on a merged PR finishes the task once", async () => {
		await afterA({ a: [], b: ["a"] });
		await built("ABC-3");
		w.mergePr("ABC-3");
		const answers = await w.actTwice("ABC-3", "checkPr");

		expect(answers.some((answer) => answer.ok)).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("done");
		expect(
			w.systemOf("ABC-3").filter((body) => body.includes("влит")),
		).toHaveLength(1);
		// A third click after the finish is refused by the stage.
		const late = await w.act("ABC-3", "checkPr");

		expect(late.ok).toBe(false);
		expect(late.ok === false && late.error).toContain("not allowed in done");
	});

	it("a double 'check PR' on an open PR writes nothing", async () => {
		await single();
		await built("ABC-1");
		const comments = w.commentsOf("ABC-1").length;
		const calls = w.ghCalls().length;

		await w.actTwice("ABC-1", "checkPr");
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		// Only the 'by You' notes of the clicks are new.
		expect(
			w
				.commentsOf("ABC-1")
				.slice(comments)
				.every((comment) => comment.body.endsWith(" by You")),
		).toBe(true);
		expect(w.ghCalls().length).toBeGreaterThan(calls);
		expect(w.ghCreates()).toBe(1);
	});

	it("an idle event while the build effect is spawning is not lost: the fast agent goes to verify once", async () => {
		w = createE2e();
		await w.pass();
		w.task("Add sum");
		await w.act("ABC-1", "plan");
		// The agent finishes before the build effect has even attached its thread.
		w.world.afterSpawn = async (threadId, input) => {
			if (input.title.startsWith("AI review")) {
				return;
			}

			w.world.afterSpawn = null;
			writeFileSync(join(input.worktreePath, "fast.js"), "1\n");
			execFileSync("git", ["add", "-A"], { cwd: input.worktreePath });
			execFileSync("git", ["commit", "-q", "-m", "fast"], {
				cwd: input.worktreePath,
			});
			const info = w.fake.infos.get(threadId);

			if (info) {
				info.status = "idle";
			}

			await w.lifecycle.idle(threadId);
		};
		await w.act("ABC-1", "start");

		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(
			w.world.ran.filter((name) => name === "verify@verifying"),
		).toHaveLength(1);
		expect(spawnsOf("ABC-1")).toHaveLength(1);
		expect(reviewsOf("ABC-1")).toHaveLength(1);
		expect(w.ghCreates()).toBe(1);
	});

	// Expected: an idle event that arrives while `build` is steering a live thread (after a person's answer or
	// a rework) is not lost, as the spawn path guarantees with its `check finished` step. Actual: the steer
	// path (src/effects/build.ts, `check thread` / `steer thread`) returns with no goto and no finished
	// check; the lifecycle drops the idle event because an effect is running (src/lifecycle/complete.ts);
	// the task stays in `building` with an idle agent until a person stops it.
	it.fails("an idle event while build steers the live thread still moves the task on", async () => {
		await afterA({ a: [], b: ["a"] });
		const { threadId } = w.builder("ABC-3");

		w.agentCommit("ABC-3");
		await w.cli.run(["ask", "ABC-3", "--question", "q", "--json"], {
			threadId,
		});
		await w.settle();
		expect(w.stageOf("ABC-3")).toBe("needs_human");
		w.world.afterSend = async (id) => {
			w.world.afterSend = null;
			const info = w.fake.infos.get(id);

			if (info) {
				info.status = "idle";
			}

			await w.lifecycle.idle(id);
		};
		await w.act("ABC-3", "answer", "ответ");

		expect(w.stageOf("ABC-3")).not.toBe("building");
	});

	it("two idle events in a row verify once; an idle after the PR is open does nothing", async () => {
		await single();
		w.agentCommit("ABC-1");
		const { threadId } = w.builder("ABC-1");
		const info = w.fake.infos.get(threadId);

		if (info) {
			info.status = "idle";
		}

		await Promise.all([w.lifecycle.idle(threadId), w.lifecycle.idle(threadId)]);
		await w.settle();
		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(
			w.world.ran.filter((name) => name === "verify@verifying"),
		).toHaveLength(1);

		const ran = w.world.ran.length;

		await w.lifecycle.idle(threadId);
		await w.lifecycle.failed(threadId);
		await w.settle();
		expect(w.world.ran).toHaveLength(ran);
		expect(w.stageOf("ABC-1")).toBe("pr_open");
	});

	it("a cancel while the AI review runs leaves no PR, no push and no review checkout", async () => {
		await single();
		let release: () => void = () => {};
		const held = new Promise<void>((resolve) => {
			release = resolve;
		});

		w.world.beforeEffect = async (name) => {
			if (name === "aiReview") {
				w.world.beforeEffect = null;
				await held;
			}
		};
		w.agentCommit("ABC-1");
		const { threadId } = w.builder("ABC-1");
		const info = w.fake.infos.get(threadId);

		if (info) {
			info.status = "idle";
		}

		await w.lifecycle.idle(threadId);
		const running = w.settle();

		// The review is waiting to start; the person cancels now.
		for (
			let wait = 0;
			wait < 100 && w.stageOf("ABC-1") !== "ai_review";
			wait += 1
		) {
			await new Promise((resolve) => setTimeout(resolve, 50));
		}

		expect(w.stageOf("ABC-1")).toBe("ai_review");
		const canceled = await w.board.runAction({
			key: "ABC-1",
			version: 1,
			effect: "cancel",
		});

		expect(canceled.ok).toBe(true);
		release();
		await running;
		await w.settle();

		expect(w.stageOf("ABC-1")).toBe("canceled");
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
		expect(existsSync(`${w.dataOf("ABC-1").worktreePath}.ai-review`)).toBe(
			false,
		);
	});

	it("B and C claim at the same time in one repository: both get their own worktree", async () => {
		const epic = await goalWith({ a: [], b: ["a"], c: ["a"] });

		await w.act(epic, "approvePlanStart");
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.world.parallel = true;
		await w.act("ABC-2", "checkPr");

		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.stageOf("ABC-4")).toBe("building");
		expect(w.worktreeHas("ABC-3", "README.md")).toBe(true);
		expect(w.worktreeHas("ABC-4", "README.md")).toBe(true);
		expect(w.dataOf("ABC-3").worktreePath).not.toBe(
			w.dataOf("ABC-4").worktreePath,
		);
	});
});

describe("extra: dependency gate and PR rework", () => {
	it("'approve' without 'start': nothing starts by itself, a blocked task refuses a hand start", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		expect((await w.act(epic, "approvePlan")).ok).toBe(true);
		await w.time(5 * MINUTE);
		expect(w.stageOf("ABC-2")).toBe("backlog");
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(w.fake.spawned).toHaveLength(1);

		const blocked = await w.act("ABC-3", "start");

		expect(blocked.ok).toBe(false);
		expect(blocked.ok === false && blocked.error).toContain(
			"waits for dependencies: ABC-2",
		);
		expect(w.stageOf("ABC-3")).toBe("backlog");

		expect((await w.act("ABC-2", "start")).ok).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("building");
		await built("ABC-2");
		w.mergePr("ABC-2");
		await w.act("ABC-2", "checkPr");
		// Without the mark B waits for a person.
		await w.time(MINUTE);
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect((await w.act("ABC-3", "start")).ok).toBe(true);
		expect(w.stageOf("ABC-3")).toBe("building");
	});

	it("a rework of an open PR pushes to the same PR and runs the gate again on the new commit", async () => {
		await single();
		await built("ABC-1");
		const first = w.dataOf("ABC-1").review?.reviewedSha;

		await w.time(MINUTE);
		expect((await w.act("ABC-1", "reworkPr", "добавь тесты")).ok).toBe(true);
		expect(w.stageOf("ABC-1")).toBe("building");
		expect(
			spawnsOf("ABC-1").filter((input) => !input.title.startsWith("AI")),
		).toHaveLength(1);
		expect(w.fake.sent.at(-1)?.text).toContain("добавь тесты");
		await built("ABC-1");

		expect(w.stageOf("ABC-1")).toBe("pr_open");
		expect(w.dataOf("ABC-1").review?.reviewedSha).not.toBe(first);
		expect(w.dataOf("ABC-1").aiVerdict?.sha).toBe(
			w.dataOf("ABC-1").review?.reviewedSha,
		);
		expect(w.ghCreates()).toBe(1);
		expect(w.pushes()).toBe(2);
		expect(reviewsOf("ABC-1")).toHaveLength(2);
		expect(
			w
				.systemOf("ABC-1")
				.some((body) => body.includes("уже открыт, ветка обновлена")),
		).toBe(true);
		await w.time(MINUTE);
		expect(prNotices()).toHaveLength(2);
	});

	it("the PR is closed without a merge: the task waits for a person and dependents keep waiting", async () => {
		const epic = await goalWith({ a: [], b: ["a"] });

		await w.act(epic, "approvePlanStart");
		await built("ABC-2");
		w.closePr("ABC-2");
		await w.act("ABC-2", "checkPr");

		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(w.dataOf("ABC-2").reason).toContain("закрыт без слияния");
		await w.time(5 * MINUTE);
		expect(w.stageOf("ABC-3")).toBe("backlog");
		expect(
			w.fake.spawned.filter((input) => input.title.startsWith("ABC-3")),
		).toHaveLength(0);
	});
});

describe("extra: seams between the features", () => {
	// Expected: a task that waits for a person (an open PR) is not touched by the token budget: nothing runs
	// for it. Actual: src/lifecycle/budget.ts NOT_RUNNING lacks `review`, `pr_open`, `plan_review`, `epic`; a
	// late idle event of the builder (the user talked to the thread by hand) with a total above the limit
	// calls the internal overBudget effect, which moves the task with an open PR to needs_human.
	it.fails("a late idle event of the builder does not pull a task with an open PR into needs_human", async () => {
		await single({ settings: { tokenBudget: 5000 } });
		await built("ABC-1", 1000);
		expect(w.stageOf("ABC-1")).toBe("pr_open");

		await w.agentIdle("ABC-1", 9000);

		expect(w.stageOf("ABC-1")).toBe("pr_open");
	});

	// Expected: a person who restarts a budget-stopped task with "retry" does not leave the old stop behind
	// (budgetStage names the stage "continue with a new limit" would jump back to, and the detail still says
	// "stopped by the budget"). Actual: claim/retry do not clear data.budgetStage.
	it.fails("retry after a budget stop clears the stop mark", async () => {
		await single({ settings: { tokenBudget: 5000 } });
		w.agentCommit("ABC-1");
		await w.agentIdle("ABC-1", 6000);
		expect(w.stageOf("ABC-1")).toBe("needs_human");
		expect(w.dataOf("ABC-1").budgetStage).toBe("building");

		await w.act("ABC-1", "retry");

		expect(w.stageOf("ABC-1")).toBe("building");
		expect(w.dataOf("ABC-1").budgetStage ?? null).toBeNull();
	});

	// Expected: cancelling a goal whose planner died leaves no checkout of the planner behind (ADR 0046: the
	// planner's checkout `<worktreeRoot>/<KEY>.plan` is removed afterwards). Actual: only the effect itself
	// removes it (`planner: cleanup`); `stopThen` removes the AI review copy only (src/effects/simple.ts).
	it.fails("cancelling a goal after the planner's process died removes the planner checkout", async () => {
		w = createE2e();
		w.world.planAgent = () => "idle";
		await w.pass();
		w.world.crash = {
			effect: "planGoal",
			checkpoint: { name: "planner: spawn", at: InterruptAt.After },
		};
		const epic = await w.goal("Сделать");
		expect(w.world.crashes).toBe(1);
		const checkout = `${join(w.dir, "wt")}/${epic}.plan`;
		expect(existsSync(checkout)).toBe(true);

		w.restart();
		await w.act(epic, "cancel");

		expect(w.stageOf(epic)).toBe("canceled");
		expect(existsSync(checkout)).toBe(false);
	});
});
