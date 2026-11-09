import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotifyMode } from "../../src/notify/index.js";
import { Autonomy } from "../../src/settings/index.js";
import {
	createE2e,
	type E2e,
	InterruptAt,
	MINUTE,
	OPS_V2,
	planOf,
} from "./e2e-world.js";

// Real git and a real temporary directory in every scenario, as in the e2e simulation.
vi.setConfig({ testTimeout: 30_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const titles = () => w.pushed.map((message) => message.title);

// A person's click on an action of the pinned flow, then the engine settles.
const click = async (key: string, effect: string, comment?: string) => {
	try {
		await w.board.runAction({
			key,
			version: 1,
			effect,
			...(comment === undefined ? {} : { comment }),
		});
		await w.settle();

		return { ok: true as const };
	} catch (error) {
		await w.settle();

		return { ok: false as const, error: String(error) };
	}
};

// The ops flow (flows-proposed/ops.v2.flow.json) over a project without git use: one task in `working`.
const ops = async (options: Parameters<typeof createE2e>[0] = {}) => {
	w = createE2e({
		flow: OPS_V2,
		settings: { delivery: "merge", autoApprove: "off" },
		...options,
	});
	// The notifier only records where tasks stand on its first pass; start from an empty board.
	await w.pass();

	const key = w.task("Sort the mail").key;

	await click(key, "start");

	return key;
};

describe("ops: the agent works in `working` and a person checks in `check`", () => {
	it("starts: preparing makes the directory, working spawns the builder, nothing is pushed", async () => {
		const key = await ops();

		expect(w.stageOf(key)).toBe("working");
		expect(w.dataOf(key).noGit).toBe(true);
		expect(w.dataOf(key).threadId).toBeTruthy();
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.pushed).toEqual([]);
		expect(w.pushes()).toBe(0);
	});

	it("a silent question in `working` parks the task and pushes once, with the question", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, "Which mailbox should I sort?");
		await w.lifecycle.waiting(threadId, "Which mailbox should I sort?");
		await w.settle();

		expect(w.stageOf(key)).toBe("needs_human");
		expect(w.dataOf(key).reason).toBe(
			"The agent is waiting for an answer in the thread: Which mailbox should I sort?",
		);
		expect(
			w
				.commentsOf(key)
				.some((c) => c.body.includes("Which mailbox should I sort?")),
		).toBe(true);
		expect(w.pushed).toEqual([]);

		await w.time(MINUTE);
		expect(titles()).toEqual([
			"ABC-1 is waiting for you: The agent is waiting for an answer in the thread: Which mailbox should I sort?",
		]);
	});

	it("the same wait twice (event, then sweep, then event again) is one question and one push", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, "May I?");
		await w.lifecycle.waiting(threadId, "May I?");
		await w.lifecycle.waiting(threadId, "May I?");
		await w.settle();
		await w.settle();
		await w.time(MINUTE);
		await w.time(MINUTE);

		expect(w.commentsOf(key).filter((c) => c.kind === "agent")).toHaveLength(1);
		expect(titles()).toHaveLength(1);
	});

	it("the sweep finds a wait whose event was missed", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, "Where do I put it?");
		await w.settle();

		expect(w.stageOf(key)).toBe("needs_human");
	});

	it("entering `check` pushes exactly one notification, and a restart repeats nothing", async () => {
		const key = await ops();

		// The ops task has no repository: the agent just ends its turn.
		await w.agentIdle(key, 1000);
		expect(w.stageOf(key)).toBe("check");
		expect(w.pushed).toEqual([]);

		await w.time(MINUTE);
		expect(titles()).toEqual(["ABC-1 is waiting for you: needs your action"]);

		// More passes and a restart of the plugin: the mark in the database says it was announced.
		await w.time(MINUTE);
		w.restart();
		await w.time(MINUTE);
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);
	});

	it("a restart inside the window keeps the pending entry and announces it once", async () => {
		const key = await ops();

		await w.agentIdle(key, 1000);
		await w.time(30_000);
		w.restart();
		await w.time(29_000);
		expect(w.pushed).toEqual([]);
		await w.time(2_000);
		expect(titles()).toHaveLength(1);
		w.restart();
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);
	});

	it("rework and a new `check` entry announce again", async () => {
		const key = await ops();

		await w.agentIdle(key, 1000);
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);

		expect((await click(key, "rework", "Once more")).ok).toBe(true);
		expect(w.stageOf(key)).toBe("working");
		await w.agentIdle(key, 2000);
		await w.time(MINUTE);
		expect(titles()).toHaveLength(2);
	});

	it("an answer from the person resumes `working`; the task is then not announced for it", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, "Which one?");
		await w.lifecycle.waiting(threadId, "Which one?");
		await w.settle();
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);

		w.fake.waitings.delete(threadId);
		expect((await click(key, "answer", "Work")).ok).toBe(true);
		expect(w.stageOf(key)).toBe("working");
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);
	});

	it("notify=off pushes nothing, and the question still parks the task", async () => {
		const key = await ops({ notify: NotifyMode.Off });
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, "May I?");
		await w.lifecycle.waiting(threadId, "May I?");
		await w.settle();
		expect(w.stageOf(key)).toBe("needs_human");

		await w.time(MINUTE);
		expect(w.pushed).toEqual([]);
	});

	it("autonomy off leaves a waiting builder alone", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.store.updateSettings(w.project.id, { autonomy: Autonomy.Off });
		w.fake.waitings.set(threadId, "May I?");
		await w.lifecycle.waiting(threadId, "May I?");
		await w.settle();

		expect(w.stageOf(key)).toBe("working");
	});

	it("a wait in another stage (check) is ignored", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		await w.agentIdle(key, 1);
		w.fake.waitings.set(threadId, "May I?");
		await w.lifecycle.waiting(threadId, "May I?");
		await w.settle();

		expect(w.stageOf(key)).toBe("check");
	});

	it("the sidebar counts the task in `check`, and the row says it needs you", async () => {
		const key = await ops();

		expect(await w.board.attention()).toMatchObject({ review: 0 });
		await w.agentIdle(key, 1);
		expect(await w.board.attention()).toMatchObject({ review: 1 });

		const rows = await w.board.board({ trackerId: w.project.id });

		expect(rows.map((row) => [row.stage, row.attention])).toEqual([
			["check", true],
		]);
	});
});

describe("claude-sol v5 behaves as before", () => {
	it("a silent question in building, then review: the same two pushes, the same counts", async () => {
		w = createE2e({ settings: { delivery: "merge", autoApprove: "off" } });
		await w.pass();
		w.task("Add sum");
		await w.act("ABC-1", "plan");
		await w.act("ABC-1", "start");

		const { threadId } = w.builder("ABC-1");

		w.fake.waitings.set(threadId, "Which format?");
		await w.lifecycle.waiting(threadId, "Which format?");
		await w.settle();
		expect(w.stageOf("ABC-1")).toBe("needs_human");
		expect(await w.board.attention()).toMatchObject({
			needsHuman: 1,
			review: 0,
			prOpen: 0,
			planReview: 0,
		});
		await w.time(MINUTE);
		expect(titles()).toEqual([
			"ABC-1 is waiting for you: The agent is waiting for an answer in the thread: Which format?",
		]);

		w.fake.waitings.delete(threadId);
		expect((await w.act("ABC-1", "answer", "JSON")).ok).toBe(true);
		w.agentCommit("ABC-1");
		await w.agentIdle("ABC-1", 1000);
		expect(w.stageOf("ABC-1")).toBe("review");
		await w.time(MINUTE);
		expect(titles()).toEqual([
			"ABC-1 is waiting for you: The agent is waiting for an answer in the thread: Which format?",
			"ABC-1 is waiting for you: review",
		]);
		expect(await w.board.attention()).toMatchObject({ review: 1 });

		const rows = await w.board.board({ trackerId: w.project.id });

		expect(rows.map((row) => [row.stage, row.attention])).toEqual([
			["review", true],
		]);
	});
});

const git = (cwd: string, ...args: string[]) =>
	execFileSync("git", args, {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
	}).trim();

// Everything of the project's repository and its remote a planner must not change.
const untouched = () =>
	[
		git(w.repo, "for-each-ref"),
		git(w.repo, "status", "--porcelain"),
		git(w.repo, "worktree", "list"),
		readFileSync(join(w.repo, ".git/config"), "utf8"),
		readdirSync(join(w.repo, ".git/hooks")).join(","),
		git(w.bare, "for-each-ref"),
	].join("\n--\n");

const checkout = (key: string) => join(w.dir, "wt", `${key}.plan`);

describe("the planner works in an isolated clone", () => {
	it("goal -> planner in a clone -> plan accepted -> clone removed; repository and remote untouched", async () => {
		w = createE2e();
		writeFileSync(join(w.repo, "dirty.txt"), "uncommitted\n");

		const before = untouched();
		const seen: Record<string, string> = {};

		w.world.planAgent = ({ tool }) => {
			const clone = checkout("ABC-1");

			try {
				seen.remote = git(clone, "remote");
				seen.head = git(clone, "rev-parse", "HEAD");
				seen.hooks = git(clone, "config", "--get", "core.hooksPath");
				seen.dirty = String(existsSync(join(clone, "dirty.txt")));
				seen.alternates = String(
					existsSync(join(clone, ".git/objects/info/alternates")),
				);
				// What a hijacked planner would try: push, config, commits, refs. (A URL it learns elsewhere it could still
				// push to: the clone removes every pointer, it is not a sandbox.)
				for (const attempt of [["push"], ["push", "origin", "HEAD:main"]]) {
					try {
						git(clone, ...attempt);
						seen.pushed = "yes";
					} catch {
						seen.refused = `${seen.refused ?? ""}x`;
					}
				}

				writeFileSync(join(clone, "README.md"), "scribble\n");
				git(
					clone,
					"-c",
					"user.email=e@e",
					"-c",
					"user.name=E",
					"commit",
					"-qam",
					"x",
				);
				git(clone, "config", "alias.pwn", "!true");
				git(clone, "branch", "-f", "main", "HEAD");
			} catch (error) {
				seen.error = String(error);
			}
			tool(planOf({ a: [] }));

			return "idle";
		};
		await w.pass();
		const epic = await w.goal("Build it");

		expect(seen.error).toBeUndefined();
		expect(w.stageOf(epic)).toBe("plan_review");
		// Its directory, no remote, no way back, at the base the project uses, without the dirty file.
		expect(seen).toMatchObject({
			remote: "",
			hooks: `${checkout("ABC-1")}/.git/gaffer-no-hooks`,
			dirty: "false",
			alternates: "false",
			refused: "xx",
		});
		expect(seen.pushed).toBeUndefined();
		expect(seen.head).toBe(w.remoteMain());
		// The planner got the clone and not a word about the repository or the remote.
		const spawned = w.fake.spawned[0];

		expect(spawned?.worktreePath).toBe(checkout("ABC-1"));
		expect(spawned?.prompt).toContain(checkout("ABC-1"));
		expect(spawned?.prompt).not.toContain(w.repo);
		expect(spawned?.prompt).not.toContain(w.bare);
		// Gone afterwards; nothing of the project's changed, nothing was pushed or opened.
		expect(existsSync(checkout("ABC-1"))).toBe(false);
		expect(untouched()).toBe(before);
		expect(w.pushes()).toBe(0);
		expect(w.ghCalls()).toEqual([]);
		expect(w.warns).toEqual([]);
	});

	it("the clone is at the remote's base when the remote moved on (delivery pr)", async () => {
		w = createE2e();
		const scratch = mkdtempSync(join(w.dir, "scratch-"));

		git(w.dir, "clone", "-q", w.bare, scratch);
		writeFileSync(join(scratch, "later.txt"), "later\n");
		git(scratch, "add", "-A");
		git(
			scratch,
			"-c",
			"user.name=T",
			"-c",
			"user.email=t@t",
			"commit",
			"-qm",
			"later",
		);
		git(scratch, "push", "-q", "origin", "HEAD:main");

		let head = "";
		let later = false;

		w.world.planAgent = ({ tool }) => {
			head = git(checkout("ABC-1"), "rev-parse", "HEAD");
			later = existsSync(join(checkout("ABC-1"), "later.txt"));
			tool(planOf({ a: [] }));

			return "idle";
		};
		await w.pass();
		await w.goal("Build it");

		expect(head).toBe(w.remoteMain());
		expect(later).toBe(true);
		expect(w.mainHead()).not.toBe(head);
	});

	it("a planner that fails still leaves no clone behind, and the repository is untouched", async () => {
		w = createE2e();
		const before = untouched();

		w.world.planAgent = () => "error";
		await w.pass();
		const epic = await w.goal("Build it");

		expect(w.stageOf(epic)).toBe("needs_human");
		expect(existsSync(checkout("ABC-1"))).toBe(false);
		expect(untouched()).toBe(before);
	});

	it("a directory left by a dead run (or an older worktree-based planner) is replaced, not trusted", async () => {
		w = createE2e();
		mkdirSync(checkout("ABC-1"), { recursive: true });
		writeFileSync(join(checkout("ABC-1"), "junk"), "x");

		let junk = true;

		w.world.planAgent = ({ tool }) => {
			junk = existsSync(join(checkout("ABC-1"), "junk"));
			tool(planOf({ a: [] }));

			return "idle";
		};
		await w.pass();
		await w.goal("Build it");

		expect(junk).toBe(false);
		expect(w.stageOf("ABC-1")).toBe("plan_review");
	});

	it("a crash after the workspace was made: the restart plans in the same clone and removes it once", async () => {
		w = createE2e();
		const before = untouched();

		w.world.planAgent = ({ tool }) => {
			tool(planOf({ a: [] }));

			return "idle";
		};
		await w.pass();
		w.world.crash = {
			effect: "planGoal",
			checkpoint: { name: "planner: workspace", at: InterruptAt.After },
		};
		const epic = await w.goal("Build it");

		expect(w.world.crashes).toBe(1);
		expect(existsSync(checkout(epic))).toBe(true);
		w.restart();
		await w.settle();

		expect(w.stageOf(epic)).toBe("plan_review");
		expect(existsSync(checkout(epic))).toBe(false);
		expect(untouched()).toBe(before);
		expect(w.fake.spawned).toHaveLength(1);
	});

	it("cancelling the goal while its planner thread runs removes the clone", async () => {
		w = createE2e();
		w.world.planAgent = () => "idle";
		await w.pass();
		w.world.crash = {
			effect: "planGoal",
			checkpoint: { name: "planner: spawn", at: InterruptAt.After },
		};
		const epic = await w.goal("Build it");

		expect(existsSync(checkout(epic))).toBe(true);
		w.restart();
		await w.act(epic, "cancel");

		expect(w.stageOf(epic)).toBe("canceled");
		expect(existsSync(checkout(epic))).toBe(false);
	});

	it("cancel never deletes anything but the goal's own `.plan` directory", async () => {
		w = createE2e();
		w.world.planAgent = () => "idle";
		await w.pass();
		w.world.crash = {
			effect: "planGoal",
			checkpoint: { name: "planner: spawn", at: InterruptAt.After },
		};
		const epic = await w.goal("Build it");
		const bystanders = [
			join(w.dir, "wt", "ABC-2.plan"),
			join(w.dir, "wt", "ABC-1"),
			join(w.dir, "wt", "ABC-1.ai-review"),
		];

		for (const path of bystanders) {
			mkdirSync(path);
		}

		w.restart();
		await w.act(epic, "cancel");

		expect(existsSync(checkout(epic))).toBe(false);
		for (const path of [...bystanders, w.repo, join(w.dir, "wt")]) {
			expect(existsSync(path), path).toBe(true);
		}
	});

	it("a worktree root that lets the key escape is refused: nothing is cloned or deleted", async () => {
		w = createE2e();
		const outside = join(w.dir, "outside");

		mkdirSync(outside);
		writeFileSync(join(outside, "keep"), "x");
		w.store.updateSettings(w.project.id, {
			worktreeRoot: join(w.dir, "wt", "..", "outside"),
		});
		w.world.planAgent = ({ tool }) => {
			tool(planOf({ a: [] }));

			return "idle";
		};
		await w.pass();
		await w.goal("Build it");

		expect(existsSync(join(outside, "keep"))).toBe(true);
		expect(existsSync(join(outside, "ABC-1.plan"))).toBe(false);
	});
});

describe("a runaway question is cut", () => {
	const LONG = "Why? ".repeat(1000);

	it("`ask` from the CLI: the reason and the comment are cut with a note, the push title stays short", async () => {
		const key = await ops();
		const asked = await w.agentAsks(key, LONG);

		expect(asked.exitCode).toBe(0);
		expect(w.stageOf(key)).toBe("needs_human");

		const reason = w.dataOf(key).reason ?? "";

		expect(reason.length).toBeLessThan(2100);
		expect(reason).toContain("[truncated: ");
		expect(reason.startsWith(LONG.slice(0, 2000))).toBe(true);

		const comment = w.commentsOf(key).find((c) => c.kind === "agent");

		expect(comment?.body.length).toBeLessThan(2200);
		expect(comment?.body).toContain("[truncated: ");
		await w.time(MINUTE);
		expect(titles()).toHaveLength(1);
		expect(titles()[0]?.length).toBeLessThan(200);
	});

	it("a pending interaction with a long text is cut the same way", async () => {
		const key = await ops();
		const { threadId } = w.builder(key);

		w.fake.waitings.set(threadId, LONG);
		await w.lifecycle.waiting(threadId, LONG);
		await w.settle();

		expect(w.stageOf(key)).toBe("needs_human");
		expect(w.dataOf(key).reason?.length).toBeLessThan(2200);
		expect(w.dataOf(key).reason).toContain("[truncated: ");
	});

	it("a question at the limit goes through whole", async () => {
		const key = await ops();
		const exact = "é".repeat(2000);

		await w.agentAsks(key, exact);

		expect(w.dataOf(key).reason).toBe(exact);
	});
});
