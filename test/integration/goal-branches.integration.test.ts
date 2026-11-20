import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { E2e } from "../sim/e2e-world.js";
import { planOf } from "../sim/e2e-world.js";
import {
	approvedGoal,
	filesAt,
	finish,
	goalOf,
	goalWorld,
	headOf,
	pushesOf,
} from "../sim/goalpr-world.js";

// Branch per goal with real git (ADR 0075): each goal's tasks start from and merge into the goal's own branch.
vi.setConfig({ testTimeout: 60_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@t", ...args], {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

const show = (cwd: string, ref: string, file: string) =>
	git(cwd, "show", `${ref}:${file}`);

// A goal in plan_review: its branch can be named before the plan is approved.
const plannedGoal = async (text: string, deps: Record<string, string[]>) => {
	w.world.planAgent = ({ tool }) => {
		tool(planOf(deps));

		return "idle";
	};
	await w.pass();

	return w.goal(text);
};

describe("two goals in one project", () => {
	it("merge into their own branches: the same file changed by both never conflicts", async () => {
		w = goalWorld();
		const mainBefore = w.mainHead();
		const first = await approvedGoal(w, "TRA-1: First goal", { a: [] });
		const second = await approvedGoal(w, "Second goal without a ticket", {
			a: [],
		});

		expect(goalOf(w, first).branch).toBe("gaffer/tra-1-first-goal");
		expect(goalOf(w, second).branch).toBe(
			`gaffer/goal-${second.toLowerCase()}`,
		);

		const [one, two] = [w.taskOf(first), w.taskOf(second)].map(
			(goal) =>
				w.store.listTasks().find((task) => task.parentTaskId === goal.id)
					?.key ?? "",
		);

		await finish(w, one ?? "", "shared.js");
		await finish(w, two ?? "", "shared.js");

		expect([w.stageOf(one ?? ""), w.stageOf(two ?? "")]).toEqual([
			"done",
			"done",
		]);
		expect(show(w.repo, goalOf(w, first).branch, "shared.js")).toContain(
			`"${one}"`,
		);
		expect(show(w.repo, goalOf(w, second).branch, "shared.js")).toContain(
			`"${two}"`,
		);
		expect(w.mainHead()).toBe(mainBefore);
		expect(
			w.systemOf(two ?? "").some((line) => line.includes("conflict")),
		).toBe(false);
	});
});

describe("a goal adopts an existing branch", () => {
	it("one only the remote has: fetched, built on, merged into; with goalDelivery local nothing is pushed", async () => {
		w = goalWorld({ goalDelivery: "local" });
		const scratch = mkdtempSync(join(w.dir, "owner-"));

		git(w.dir, "clone", "-q", w.bare, scratch);
		git(scratch, "checkout", "-q", "-b", "claude/tra-641-mail-context");
		writeFileSync(join(scratch, "adopted.txt"), "earlier work\n");
		git(scratch, "add", "-A");
		git(scratch, "commit", "-q", "-m", "earlier work");
		git(scratch, "push", "-q", "origin", "claude/tra-641-mail-context");
		const mainBefore = w.mainHead();

		const goal = await plannedGoal("TRA-641: Mail context", { a: [] });

		expect(
			await w.board.goalBranchSet({
				key: goal,
				branch: "claude/tra-641-mail-context",
			}),
		).toMatchObject({ ok: true });
		expect(
			await w.board.goalBranchSet({ key: goal, branch: "bad name" }),
		).toMatchObject({ ok: false });
		await w.act(goal, "approvePlanStart");
		expect(goalOf(w, goal)).toMatchObject({
			branch: "claude/tra-641-mail-context",
			ownerSet: true,
		});

		const task = "ABC-2";

		expect(w.worktreeHas(task, "adopted.txt")).toBe(true);
		await finish(w, task);
		expect(w.stageOf(task)).toBe("done");
		expect(filesAt(w.repo, "claude/tra-641-mail-context")).toEqual(
			expect.arrayContaining(["adopted.txt", "abc-2.js"]),
		);
		expect(w.mainHead()).toBe(mainBefore);
		expect(w.stageOf(goal)).toBe("done");
		expect(pushesOf(w)).toHaveLength(0);
		expect(w.ghCalls()).toEqual([]);
	});

	it("one checked out in the main checkout (the owner's server today): merged there by fast-forward", async () => {
		w = goalWorld({ goalDelivery: "local" });
		git(w.repo, "checkout", "-q", "-b", "claude/tra-641-mail-context");
		writeFileSync(join(w.repo, "adopted.txt"), "earlier work\n");
		git(w.repo, "add", "-A");
		git(w.repo, "commit", "-q", "-m", "earlier work");
		const mainBefore = headOf(w.repo, "main");

		const goal = await plannedGoal("TRA-641: Mail context", { a: [] });

		await w.board.goalBranchSet({
			key: goal,
			branch: "claude/tra-641-mail-context",
		});
		await w.act(goal, "approvePlanStart");
		await finish(w, "ABC-2");

		expect(w.stageOf("ABC-2")).toBe("done");
		expect(git(w.repo, "rev-parse", "HEAD")).toBe(
			headOf(w.repo, "claude/tra-641-mail-context"),
		);
		expect(git(w.repo, "status", "--porcelain")).toBe("");
		expect(filesAt(w.repo, "HEAD")).toContain("abc-2.js");
		expect(headOf(w.repo, "main")).toBe(mainBefore);
	});
});
