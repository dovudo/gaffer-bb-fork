import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GoalPrAct } from "../../src/board/ui.js";
import { goalDecisionOf } from "../../src/ui/index.js";
import type { E2e } from "./e2e-world.js";
import { createE2e, MINUTE } from "./e2e-world.js";
import {
	approvedGoal,
	filesAt,
	finish,
	ghOf,
	goalOf,
	goalWorld,
	headOf,
	lanesOf,
	mergeOnGithub,
	pushesOf,
	statusOf,
} from "./goalpr-world.js";

// Real git, a bare remote and the fake gh (ADR 0075): a goal's tasks merge into the goal's own branch, the
// branch is pushed with one draft PR, and the goal moves through Goals, PR / merge and Done.
vi.setConfig({ testTimeout: 60_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const BRANCH = "gaffer/tra-641-mail-context";
const GOAL_TEXT =
	"TRA-641: Mail context\nRead the mail context before replying.";

describe("1. the whole path of a published goal", () => {
	it("plan → branch → merges → one draft PR, body updated → PR lane → merged on GitHub → done", async () => {
		w = goalWorld();
		const mainBefore = w.mainHead();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [], b: ["a"] });

		// -- plan approved: the goal has its branch name; nothing in git yet, nothing pushed
		expect(goalOf(w, goal)).toMatchObject({ branch: BRANCH, ownerSet: false });
		expect(w.stageOf("ABC-2")).toBe("building");
		expect(headOf(w.repo, BRANCH)).toBe(mainBefore);
		expect(
			w
				.systemOf("ABC-2")
				.some((line) =>
					line.includes(`made goal ${goal}'s branch ${BRANCH} from main`),
				),
		).toBe(true);
		expect(pushesOf(w)).toHaveLength(0);

		// -- the first task merges into the goal's branch, not main; the branch is pushed, one draft PR opens
		await finish(w, "ABC-2");
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.dataOf("ABC-2").mergedBranch).toBe(BRANCH);
		expect(w.mainHead()).toBe(mainBefore);
		expect(filesAt(w.repo, BRANCH)).toContain("abc-2.js");
		expect(headOf(w.bare, BRANCH)).toBe(headOf(w.repo, BRANCH));
		expect(ghOf(w, "pr create")).toHaveLength(1);
		const created = w.gh.read().prs[0];

		expect(created).toMatchObject({
			head: BRANCH,
			base: "main",
			title: "TRA-641: Mail context",
			draft: true,
		});
		expect(created?.body).toContain("- [x] ABC-2 Task a");
		expect(created?.body).toContain("- [ ] ABC-3 Task b");
		expect(goalOf(w, goal).state.pr?.number).toBe(7);
		expect((await lanesOf(w))[goal]).toBe("goals");
		expect((await w.board.task({ key: goal })).pr?.url).toContain("/pull/7");

		// -- the second task starts from the goal's branch (it has a's work), merges; the body is rewritten
		expect(w.worktreeHas("ABC-3", "abc-2.js")).toBe(true);
		await finish(w, "ABC-3");
		expect(w.stageOf("ABC-3")).toBe("done");
		expect(filesAt(w.repo, BRANCH)).toEqual(
			expect.arrayContaining(["abc-2.js", "abc-3.js"]),
		);
		expect(headOf(w.bare, BRANCH)).toBe(headOf(w.repo, BRANCH));
		expect(ghOf(w, "pr create")).toHaveLength(1);
		expect(ghOf(w, "pr edit 7 --body")).toHaveLength(1);
		expect(w.gh.read().prs).toHaveLength(1);
		expect(w.gh.read().prs[0]?.body).toContain("- [x] ABC-3 Task b");

		// -- every task is done: the goal stays open (no epicDone) and sits in PR / merge with the decision
		expect(w.stageOf(goal)).toBe("epic");
		expect((await lanesOf(w))[goal]).toBe("pr");
		const detail = await w.board.task({ key: goal });

		expect(detail.goalBranch).toMatchObject({
			phase: "review",
			branch: BRANCH,
			base: "main",
		});
		expect(
			goalDecisionOf(detail.goalBranch, detail.pr, detail.task.title)?.question,
		).toBe("Слить PR #7 в main?");

		// -- merged by hand on GitHub: the next check closes the goal and catches main up locally
		const merged = mergeOnGithub(w, 7);

		await w.time(MINUTE);
		expect(w.stageOf(goal)).toBe("done");
		expect(w.mainHead()).toBe(merged);
		expect(
			w
				.systemOf(goal)
				.filter((line) => line.includes("PR #7") && line.includes("is merged")),
		).toHaveLength(1);
		expect((await lanesOf(w))[goal]).toBe("done");

		// -- nothing more is asked or pushed for a closed goal
		const views = ghOf(w, "pr view").length;

		await w.time(10 * MINUTE);
		expect(ghOf(w, "pr view")).toHaveLength(views);
		expect(pushesOf(w)).toHaveLength(2);
	});
});

describe("2. «Слить сейчас» from the goal's panel", () => {
	it("takes the PR out of draft, merges it with the project's method and closes the goal at once", async () => {
		w = goalWorld({ prMergeMethod: "squash" });
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		await finish(w, "ABC-2");
		expect((await lanesOf(w))[goal]).toBe("pr");

		const done = await w.board.goalPrAct({ key: goal, act: GoalPrAct.Merge });

		expect(done).toEqual({
			ok: true,
			message: "PR #7 слит в main; цель закрыта.",
		});
		await w.settle();
		expect(ghOf(w, "pr ready 7")).toHaveLength(1);
		expect(ghOf(w, "pr merge 7 --squash")).toHaveLength(1);
		expect(w.stageOf(goal)).toBe("done");
		expect(w.mainHead()).toBe(headOf(w.bare, "main"));
		expect(filesAt(w.repo, "main")).toContain("abc-2.js");

		// -- a second press is refused in words
		expect(
			await w.board.goalPrAct({ key: goal, act: GoalPrAct.Merge }),
		).toMatchObject({ ok: false });
	});
});

describe("3. publishing fails", () => {
	it("never blocks the task's merge: a note, Needs you, then «Повторить» opens the PR", async () => {
		w = goalWorld();
		w.gh.update((state) => {
			state.authed = false;
		});
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		await finish(w, "ABC-2");
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(filesAt(w.repo, BRANCH)).toContain("abc-2.js");
		expect(goalOf(w, goal).state.note).toContain("gh is not authorized");
		expect((await lanesOf(w))[goal]).toBe("needsYou");
		expect(
			w.systemOf(goal).filter((line) => line.includes("could not publish")),
		).toHaveLength(1);

		// -- not tried again on every pass
		const versions = ghOf(w, "--version").length;

		await w.time(5 * MINUTE);
		expect(ghOf(w, "--version")).toHaveLength(versions);

		// -- the owner logs gh in and presses «Повторить»
		w.gh.update((state) => {
			state.authed = true;
		});
		expect(
			await w.board.goalPrAct({ key: goal, act: GoalPrAct.Retry }),
		).toEqual({ ok: true, message: "Ветка цели и PR обновлены." });
		expect(ghOf(w, "pr create")).toHaveLength(1);
		expect(goalOf(w, goal).state.note).toBeNull();
		expect((await lanesOf(w))[goal]).toBe("pr");
	});
});

describe("4. failing checks and a fix task", () => {
	it("the decision recommends the fix; the fix task joins the goal and the goal goes back to Goals", async () => {
		w = goalWorld();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		await finish(w, "ABC-2");
		w.gh.update((state) => {
			for (const pr of state.prs) {
				pr.checks = [
					{
						name: "Validate application",
						status: "COMPLETED",
						conclusion: "FAILURE",
					},
				];
			}
		});
		await w.time(MINUTE);
		expect(statusOf(w, goal)).toMatchObject({
			checks: "failing",
			failing: ["Validate application"],
		});

		const detail = await w.board.task({ key: goal });
		const decision = goalDecisionOf(
			detail.goalBranch,
			detail.pr,
			detail.task.title,
		);

		expect(decision?.options[decision.recommended]?.label).toBe(
			"Создать задачу-починку",
		);
		expect(decision?.now).toContain("Validate application");

		const fixed = await w.board.goalPrAct({ key: goal, act: GoalPrAct.Fix });

		expect(fixed).toMatchObject({ ok: true });
		await w.settle();
		const fix = w.taskOf("ABC-3");

		expect(fix.parentTaskId).toBe(w.taskOf(goal).id);
		expect(fix.description).toContain("Validate application");
		expect(w.stageOf("ABC-3")).toBe("building");
		expect((await lanesOf(w))[goal]).toBe("goals");
		expect(w.worktreeHas("ABC-3", "abc-2.js")).toBe(true);
	});
});

describe("5. the PR is closed without merging", () => {
	it("the goal goes to Needs you, said once; reopened, it goes back to PR / merge", async () => {
		w = goalWorld();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		await finish(w, "ABC-2");
		w.gh.update((state) => {
			for (const pr of state.prs) {
				pr.state = "CLOSED";
			}
		});
		await w.time(MINUTE);
		await w.time(MINUTE);
		expect(w.stageOf(goal)).toBe("epic");
		expect((await lanesOf(w))[goal]).toBe("needsYou");
		expect(
			w
				.systemOf(goal)
				.filter((line) => line.includes("closed on GitHub without merging")),
		).toHaveLength(1);

		w.gh.update((state) => {
			for (const pr of state.prs) {
				pr.state = "OPEN";
			}
		});
		await w.time(MINUTE);
		expect((await lanesOf(w))[goal]).toBe("pr");
	});
});

describe("6. goalDelivery local", () => {
	it("nothing is pushed and gh is never called; the goal closes by itself as before", async () => {
		w = goalWorld({ goalDelivery: "local" });
		const mainBefore = w.mainHead();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		expect(w.store.getGoalBranch(w.taskOf(goal).id)).toBeUndefined();
		await finish(w, "ABC-2");
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.mainHead()).not.toBe(mainBefore);
		expect(w.stageOf(goal)).toBe("done");
		expect(pushesOf(w)).toHaveLength(0);
		expect(w.ghCalls()).toEqual([]);
	});
});

describe("7. the push is refused", () => {
	it("someone pushed to the goal's branch: a note, the task stays merged, the next merge tries again", async () => {
		w = goalWorld();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [], b: [] });
		const scratch = `${w.dir}/other`;

		await finish(w, "ABC-2");
		expect(ghOf(w, "pr create")).toHaveLength(1);

		// -- someone else pushes to the goal's branch on the remote
		execFileSync("git", ["clone", "-q", w.bare, scratch]);
		execFileSync("git", ["checkout", "-q", BRANCH], { cwd: scratch });
		writeFileSync(`${scratch}/other.txt`, "x\n");
		execFileSync("git", ["add", "-A"], { cwd: scratch });
		execFileSync(
			"git",
			[
				"-c",
				"user.name=O",
				"-c",
				"user.email=o@o",
				"commit",
				"-q",
				"-m",
				"other",
			],
			{ cwd: scratch },
		);
		execFileSync("git", ["push", "-q", "origin", BRANCH], { cwd: scratch });

		await finish(w, "ABC-3");
		expect(w.stageOf("ABC-3")).toBe("done");
		expect(goalOf(w, goal).state.note).toContain("push to origin rejected");
		expect((await lanesOf(w))[goal]).toBe("needsYou");
		expect(ghOf(w, "pr create")).toHaveLength(1);
	});
});

describe("8. a restart in the middle", () => {
	it("a new engine pass neither pushes again nor opens a second PR", async () => {
		w = goalWorld();
		const goal = await approvedGoal(w, GOAL_TEXT, { a: [] });

		await finish(w, "ABC-2");
		const pushes = pushesOf(w).length;

		w.restart();
		await w.settle();
		await w.time(MINUTE);
		expect(pushesOf(w)).toHaveLength(pushes);
		expect(ghOf(w, "pr create")).toHaveLength(1);
		expect((await lanesOf(w))[goal]).toBe("pr");
	});
});

describe("9. a task without a goal, delivered as its own PR", () => {
	it("its card in PR / merge shows the link, draft or ready and GitHub's checks", async () => {
		w = createE2e({ prWatch: {} });
		const task = w.task("Single task");

		await w.act(task.key, "start");
		w.agentCommit(task.key);
		await w.agentIdle(task.key, 1000);
		expect(w.stageOf(task.key)).toBe("pr_open");
		w.gh.update((state) => {
			for (const pr of state.prs) {
				pr.checks = [{ name: "ci", status: "IN_PROGRESS", conclusion: "" }];
			}
		});
		await w.time(MINUTE);

		const row = (await w.board.board({ trackerId: w.project.id })).find(
			(item) => item.key === task.key,
		);

		expect(row?.pr).toMatchObject({
			number: 7,
			state: "OPEN",
			draft: false,
			checks: "pending",
			mergeable: "MERGEABLE",
		});
		expect((await lanesOf(w))[task.key]).toBe("pr");
		expect(w.stageOf(task.key)).toBe("pr_open");
	});
});
