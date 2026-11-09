import { existsSync } from "node:fs";
import type { Effect } from "gaffer";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { BoardData } from "../../src/flow/index.js";
import { AutoApprove, Delivery } from "../../src/settings/index.js";
import { CommentKind } from "../../src/store/index.js";
import { Crash, createSession, type Session } from "./pr-session.js";
import { createWorld, type World } from "./pr-world.js";

const noBuild: Effect<BoardData> = { run: async () => ({}) };

// Stands in for the AI reviewer: passes (or skips for docs) the commit the worktree is at.
const aiPasses = (
	world: World,
	verdict: "passed" | "skipped_docs" = "passed",
): Effect<BoardData> => ({
	run: async () => {
		const sha = await world.ports.git.revParse("HEAD", world.worktree);
		world.sayAiReview(
			verdict === "passed"
				? "**AI review (sol), round 1/2: passed.**\n\nSummary: Small, correct change.\n\nNo findings."
				: "**AI review skipped: documentation only.**",
		);

		return {
			data: (latest) => ({ ...latest, aiVerdict: { sha, verdict } }),
			goto: "approval",
		};
	},
});

let world: World;
let session: Session;

const start = (stubs: Record<string, Effect<BoardData>> = {}) => {
	session = createSession(world, {
		build: noBuild,
		aiReview: aiPasses(world),
		...stubs,
	});
};

const bodies = () => world.commentsOf().map((comment) => comment.body);
const creates = () =>
	world.gh
		.calls()
		.filter((call) => call.args[0] === "pr" && call.args[1] === "create");

beforeEach(() => {
	world = createWorld();
	start();
});
afterEach(() => world.cleanup());

describe("delivery pr: approve to merged", () => {
	it("pushes the branch, opens one PR with the task's story, waits, then finishes on merge", async () => {
		world.sayAiReview(
			"**AI review (sol), round 1/2: passed.**\n\nSummary: Small, correct change.",
		);
		session.put("review");

		const approved = await session.act("approve");

		expect(approved).toEqual({ ok: true });
		expect(session.state.trail).toEqual([
			"review",
			"merging",
			"pr_opening",
			"pr_open",
		]);
		expect(world.remoteHead()).toBe(world.dataOf().review?.reviewedSha);
		expect(world.pushes()).toBe(1);
		expect(creates()).toHaveLength(1);

		const [create] = creates();
		const arg = (name: string) => create?.args[create.args.indexOf(name) + 1];

		expect(arg("--base")).toBe("main");
		expect(arg("--head")).toBe("gaffer/ABC-1");
		expect(arg("--title")).toBe("ABC-1: Add sum");
		expect(arg("--body")).toContain("tests: passed");
		expect(arg("--body")).toContain("Summary: Small, correct change.");
		expect(arg("--body")).toContain("ABC-1");
		expect(session.state.data).toMatchObject({
			prUrl: "https://github.com/acme/demo/pull/7",
			prNumber: 7,
			prState: "OPEN",
			reason: null,
		});
		expect(bodies()).toContain(
			"Gaffer: PR #7 opened: https://github.com/acme/demo/pull/7",
		);

		// Still open: nothing is written, nothing is created.
		const before = world.commentsOf().length;
		await session.act("checkPr");
		expect(session.state.stage).toBe("pr_open");
		expect(world.commentsOf()).toHaveLength(before);
		expect(creates()).toHaveLength(1);
		expect(session.state.data.prState).toBe("OPEN");

		world.gh.update((state) => {
			const pr = state.prs[0];
			if (pr) {
				pr.state = "MERGED";
				pr.mergeSha = "f".repeat(40);
			}
		});
		await session.act("checkPr");

		expect(session.state.stage).toBe("done");
		expect(session.state.data).toMatchObject({
			mergedSha: "f".repeat(40),
			mergedBranch: "main",
			prState: "MERGED",
			reason: null,
		});
		expect(existsSync(world.worktree)).toBe(false);
		expect(
			bodies().some((body) => body.includes("PR #7 merged (fffffff)")),
		).toBe(true);
	});
});

describe("openPr failures are visible", () => {
	const parked = (fragment: string) => {
		expect(session.state.stage).toBe("needs_human");
		expect(session.state.data.reason).toContain(fragment);
		expect(bodies().some((body) => body.includes(fragment))).toBe(true);
	};

	it("push rejected: needs_human with the remote's words, no PR", async () => {
		world.rejectPushes();
		session.put("review");
		await session.act("approve");

		parked("push to origin rejected");
		expect(session.state.data.reason).toContain("protected by test");
		expect(creates()).toHaveLength(0);
		expect(session.state.data.prUrl).toBeUndefined();
	});

	it("no gh on the machine: needs_human, nothing pushed", async () => {
		world.pathWithoutGh();
		session.put("review");
		await session.act("approve");

		parked("gh is not installed on the project machine");
		expect(world.pushes()).toBe(0);
		expect(world.remoteHasBranch()).toBe(false);
	});

	it("gh not logged in: needs_human before anything is pushed", async () => {
		world.gh.update((state) => {
			state.authed = false;
		});
		session.put("review");
		await session.act("approve");

		parked("gh is not authorized");
		expect(world.pushes()).toBe(0);
		expect(creates()).toHaveLength(0);
	});

	it("no remote: needs_human naming the remote and the fix", async () => {
		world.removeOrigin();
		session.put("review");
		await session.act("approve");

		parked('has no remote "origin"');
		expect(session.state.data.reason).toContain("git remote add origin");
		expect(world.pushes()).toBe(0);
	});

	it("a configured remote that does not exist is named", async () => {
		world.settings.remote = "fork";
		session.put("review");
		await session.act("approve");

		parked('has no remote "fork"');
	});

	it("GitHub API error on create: needs_human with gh's words", async () => {
		world.gh.update((state) => {
			state.createDropsAfterStoring = true;
		});
		session.put("review");
		await session.act("approve");

		parked("gh pr create failed");
		expect(session.state.data.reason).toContain(
			"error connecting to api.github.com",
		);
	});
});

describe("PR closed, rework and retry", () => {
	const openPr = async () => {
		session.put("review");
		await session.act("approve");
		expect(session.state.stage).toBe("pr_open");
	};

	it("a PR closed without a merge parks the task, and 'open again' makes a new PR", async () => {
		await openPr();
		world.gh.update((state) => {
			const pr = state.prs[0];
			if (pr) {
				pr.state = "CLOSED";
			}
		});
		await session.act("checkPr");

		expect(session.state.stage).toBe("needs_human");
		expect(session.state.data.reason).toContain(
			"PR #7 was closed without merging",
		);
		expect(session.state.data.prState).toBe("CLOSED");
		expect(existsSync(world.worktree)).toBe(true);

		await session.act("prRetry");

		expect(session.state.stage).toBe("pr_open");
		expect(session.state.data).toMatchObject({
			prNumber: 8,
			prState: "OPEN",
			reason: null,
		});
		expect(bodies().some((body) => body.includes("PR #8 reopened"))).toBe(true);
	});

	it("rework after a PR pushes the new commit to the same branch and keeps the one PR", async () => {
		await openPr();
		const first = world.remoteHead();
		world.store.addComment({
			taskId: world.task.id,
			kind: CommentKind.User,
			authorName: "You",
			body: "Please also add a test",
		});
		await session.act("reworkPr");

		expect(session.state.stage).toBe("building");
		expect(session.state.data.reason).toContain("Please also add a test");

		const second = world.commitMore("sum.test.js");
		session.put("building", {
			...session.state.data,
			review: null,
			aiVerdict: null,
		});
		await session.act("built");

		// verify (real), the AI reviewer stub, then the person approves again.
		expect(session.state.trail.slice(-4)).toEqual([
			"verifying",
			"ai_review",
			"approval",
			"review",
		]);
		expect(session.state.stage).toBe("review");
		await session.act("approve");

		expect(session.state.stage).toBe("pr_open");
		expect(world.remoteHead()).toBe(second);
		expect(world.remoteHead()).not.toBe(first);
		expect(world.pushes()).toBe(2);
		expect(creates()).toHaveLength(1);
		expect(session.state.data).toMatchObject({ prNumber: 7, prState: "OPEN" });
		expect(
			bodies().some((body) =>
				body.includes("PR #7 is already open, the branch is updated"),
			),
		).toBe(true);
		expect(world.gh.read().prs).toHaveLength(1);
	});

	it("an existing open PR for the branch is reused, not duplicated", async () => {
		world.gh.update((state) => {
			state.prs.push({
				number: 3,
				url: "https://github.com/acme/demo/pull/3",
				state: "OPEN",
				head: "gaffer/ABC-1",
				base: "main",
				title: "ABC-1: old",
				body: "",
				mergeSha: null,
			});
		});
		await openPr();

		expect(creates()).toHaveLength(0);
		expect(session.state.data).toMatchObject({
			prNumber: 3,
			prUrl: "https://github.com/acme/demo/pull/3",
		});
		expect(world.pushes()).toBe(1);
	});

	it("an already merged PR of the branch is not silently reused", async () => {
		world.gh.update((state) => {
			state.prs.push({
				number: 3,
				url: "https://github.com/acme/demo/pull/3",
				state: "MERGED",
				head: "gaffer/ABC-1",
				base: "main",
				title: "ABC-1: old",
				body: "",
				mergeSha: "a".repeat(40),
			});
		});
		session.put("review");
		await session.act("approve");

		expect(session.state.stage).toBe("needs_human");
		expect(session.state.data.reason).toContain(
			"PR #3 of this branch is already merged",
		);
		expect(creates()).toHaveLength(0);
	});
});

describe("replay and double clicks", () => {
	it("push done, the answer to 'create PR' lost in a crash: the replay finds the PR and makes no second", async () => {
		session.put("review");
		session.crashAfterStep("pr: open");

		await expect(session.act("approve")).rejects.toBeInstanceOf(Crash);
		expect(world.pushes()).toBe(1);
		expect(creates()).toHaveLength(1);
		expect(world.gh.read().prs).toHaveLength(1);

		await session.replay();

		expect(session.state.stage).toBe("pr_open");
		expect(world.pushes()).toBe(1);
		expect(creates()).toHaveLength(1);
		expect(world.gh.read().prs).toHaveLength(1);
		expect(session.state.data.prNumber).toBe(7);
		expect(
			bodies().filter((body) => body.includes("PR #7 is already open")).length,
		).toBe(1);
	});

	it("gh dies after GitHub stored the PR: needs_human, and 'open again' reuses that PR", async () => {
		world.gh.update((state) => {
			state.createDropsAfterStoring = true;
		});
		session.put("review");
		await session.act("approve");
		expect(session.state.stage).toBe("needs_human");

		world.gh.update((state) => {
			state.createDropsAfterStoring = false;
		});
		await session.act("prRetry");

		expect(session.state.stage).toBe("pr_open");
		expect(session.state.data.prNumber).toBe(7);
		expect(world.gh.read().prs).toHaveLength(1);
		expect(creates()).toHaveLength(1);
	});

	it("two clicks on 'Check PR' at once: an open PR is only read, a merged one finishes once", async () => {
		session.put("review");
		await session.act("approve");
		const viewsBefore = world.gh.calls().length;

		const [first, second] = await Promise.all([
			session.act("checkPr"),
			session.act("checkPr"),
		]);

		expect([first, second]).toEqual([{ ok: true }, { ok: true }]);
		expect(session.state.stage).toBe("pr_open");
		expect(world.gh.calls().length - viewsBefore).toBe(2);
		expect(creates()).toHaveLength(1);

		world.gh.update((state) => {
			const pr = state.prs[0];
			if (pr) {
				pr.state = "MERGED";
				pr.mergeSha = "e".repeat(40);
			}
		});
		const merges = bodies().filter((body) => body.includes("merged")).length;
		const results = await Promise.all([
			session.act("checkPr"),
			session.act("checkPr"),
		]);

		expect(results[0]).toEqual({ ok: true });
		expect(results[1]).toEqual({ ok: false, reason: "not allowed in done" });
		expect(session.state.stage).toBe("done");
		expect(bodies().filter((body) => body.includes("merged")).length).toBe(
			merges + 1,
		);
	});

	it("'Check PR' on a task that is not waiting on a PR is refused", async () => {
		session.put("review");

		expect(await session.act("checkPr")).toEqual({
			ok: false,
			reason: "not allowed in review",
		});
		expect(world.gh.calls()).toHaveLength(0);
	});
});

describe("autoApprove", () => {
	const green = async () => {
		world.settings.autoApprove = AutoApprove.WhenGreen;
		session.put("building", {
			...world.dataOf(),
			review: null,
			aiVerdict: null,
		});
		await session.act("built");
	};

	it("green checks and a passed AI review go straight to a PR, with the comment", async () => {
		await green();

		expect(session.state.trail).toEqual([
			"building",
			"verifying",
			"ai_review",
			"approval",
			"pr_opening",
			"pr_open",
		]);
		expect(session.state.trail).not.toContain("review");
		expect(bodies()).toContain(
			"Gaffer: Auto-approved: checks are green, AI review passed; the final check is in the PR",
		);
		expect(creates()).toHaveLength(1);
		expect(world.pushes()).toBe(1);
	});

	it("a docs-only skip of the AI review is allowed and says so", async () => {
		start({ aiReview: aiPasses(world, "skipped_docs") });
		await green();

		expect(session.state.stage).toBe("pr_open");
		expect(bodies()).toContain(
			"Gaffer: Auto-approved: checks are green, AI review skipped (documentation only); the final check is in the PR",
		);
	});

	it("an AI review that did not run waits for a person, and says why", async () => {
		start({
			aiReview: { run: async () => ({ goto: "approval" }) },
		});
		await green();

		expect(session.state.stage).toBe("review");
		expect(creates()).toHaveLength(0);
		expect(
			bodies().some((body) =>
				body.includes("Auto-approval skipped: AI review is not confirmed"),
			),
		).toBe(true);
	});

	it("an AI verdict for an older commit does not count", async () => {
		start({
			aiReview: {
				run: async () => ({
					data: (latest) => ({
						...latest,
						aiVerdict: { sha: "0".repeat(40), verdict: "passed" },
					}),
					goto: "approval",
				}),
			},
		});
		await green();

		expect(session.state.stage).toBe("review");
		expect(creates()).toHaveLength(0);
	});

	it("red checks never skip the person", async () => {
		world.settings.autoApprove = AutoApprove.WhenGreen;
		const data = world.dataOf();
		session.put("approval", {
			...data,
			review: {
				reviewedSha: data.aiVerdict?.sha ?? "",
				commits: [],
				diffStat: "",
				verify: [{ name: "tests", ok: false, output: "1 failed" }],
			},
		});
		await session.enter("approval");

		expect(session.state.stage).toBe("review");
		expect(bodies().some((body) => body.includes("checks are not green"))).toBe(
			true,
		);
	});

	it("off (the default) always waits for the person", async () => {
		session.put("approval");
		await session.enter("approval");

		expect(session.state.stage).toBe("review");
		expect(bodies().some((body) => body.includes("Auto-approv"))).toBe(false);
	});

	it("the branch moving after the checks sends it to the person", async () => {
		world.settings.autoApprove = AutoApprove.WhenGreen;
		session.put("approval");
		world.commitMore("late.js");
		await session.enter("approval");

		expect(session.state.stage).toBe("review");
		expect(
			bodies().some((body) =>
				body.includes("the branch changed after the checks"),
			),
		).toBe(true);
	});

	it("is refused when settings are saved with a local merge, and a forced row still never merges", async () => {
		world.store.updateSettings(
			world.task.projectId,
			{ delivery: "merge" },
			true,
		);

		expect(() =>
			world.store.updateSettings(world.task.projectId, {
				autoApprove: "when-green",
			}),
		).toThrow(/--auto-approve: when-green needs delivery pr/);
		expect(world.store.getSettings(world.task.projectId).autoApprove).toBe(
			"off",
		);

		world.settings.delivery = Delivery.Merge;
		world.settings.autoApprove = AutoApprove.WhenGreen;
		session.put("approval");
		await session.enter("approval");

		expect(session.state.stage).toBe("review");
		expect(world.gh.calls()).toHaveLength(0);
		expect(world.pushes()).toBe(0);
	});
});

describe("delivery merge is unchanged", () => {
	it("approve merges locally and never touches gh or the remote", async () => {
		world.settings.delivery = Delivery.Merge;
		session.put("review");
		await session.act("approve");

		expect(session.state.trail).toEqual(["review", "merging", "done"]);
		expect(world.gh.calls()).toHaveLength(0);
		expect(world.pushes()).toBe(0);
		expect(session.state.data.mergedSha).toBeTruthy();
	});

	it("openPr called while delivery is merge parks the task instead of pushing", async () => {
		world.settings.delivery = Delivery.Merge;
		session.put("pr_opening");
		await session.enter("pr_opening");

		expect(session.state.stage).toBe("needs_human");
		expect(session.state.data.reason).toContain("delivery is set to merge");
		expect(world.pushes()).toBe(0);
	});
});

describe("project on another machine", () => {
	beforeEach(() => {
		world.cleanup();
		world = createWorld({ remote: "machine" });
		start();
	});

	it("every git and gh call goes through the machine's host entry, body intact", async () => {
		world.sayAiReview(
			'**AI review (sol), round 1/2: passed.**\n\nSummary: it\'s "fine" & safe `x`.',
		);
		session.put("review");
		await session.act("approve");

		expect(session.state.stage).toBe("pr_open");
		expect(world.execCalls).toHaveLength(0);
		expect(world.hostCalls.some((call) => call.includes('"push"'))).toBe(true);
		expect(world.hostCalls.some((call) => call.includes('"create"'))).toBe(
			true,
		);
		expect(world.remoteHead()).toBe(world.dataOf().review?.reviewedSha);

		const [create] = creates();
		const body = create?.args[create.args.indexOf("--body") + 1] ?? "";

		expect(body).toContain('Summary: it\'s "fine" & safe `x`.');
		expect(body).toContain("## Check results");
		expect(create?.cwd).toContain("wt");
	});

	it("a missing gh on the machine is reported as such", async () => {
		world.pathWithoutGh();
		session.put("review");
		await session.act("approve");

		expect(session.state.stage).toBe("needs_human");
		expect(session.state.data.reason).toContain(
			"gh is not installed on the project machine",
		);
	});
});
