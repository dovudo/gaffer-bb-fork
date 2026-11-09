import { afterEach, describe, expect, it, vi } from "vitest";
import { prWatchState, routedGit, watchPrs } from "../../src/engine/index.js";
import { enginePorts } from "../../src/engine/ports.js";
import { bindGit, realExec } from "../../src/git/index.js";
import type { PrWatchConfig } from "../../src/pr/index.js";
import { hostRun } from "../../src/remote/host-run.js";
import type { HostCall } from "../../src/remote/index.js";
import {
	createE2e,
	type E2e,
	InterruptAt,
	MINUTE,
	planOf,
} from "./e2e-world.js";

// Real git and a fake gh in every scenario (see e2e-world.ts).
vi.setConfig({ testTimeout: 30_000 });

let w: E2e;

afterEach(() => w?.cleanup());

const POLL = MINUTE;

// A world with the PR self-check on, a goal approved, and every task of the plan that has no blocker built:
// each of them waits in pr_open. Nothing in these scenarios clicks "Check PR" unless it says so.
const open = async (
	deps: Record<string, string[]>,
	prWatch: Partial<PrWatchConfig> = {},
) => {
	w = createE2e({ prWatch });
	w.world.planAgent = ({ tool }) => {
		tool(planOf(deps));

		return "idle";
	};
	await w.pass();
	const epic = await w.goal("Build an adder");

	await w.act(epic, "approvePlanStart");

	return epic;
};

const built = async (key: string) => {
	w.agentCommit(key);
	await w.agentIdle(key, 1000);
};

const views = () => w.ghCalls().filter((call) => call.startsWith("pr view"));
const viewsOf = (key: string) =>
	views().filter((call) => call.includes(`/pull/${w.dataOf(key).prNumber}`));
const checks = () =>
	w.world.ran.filter((name) => name.startsWith("checkPr")).length;
const watchWarns = () =>
	w.v.warnings.filter((line) => line.includes("pr check"));

describe("1. a merged PR is noticed without a click", () => {
	it("A merged on GitHub -> done -> B and C start from fresh main -> goal closes", async () => {
		const epic = await open({ a: [], b: ["a"], c: ["a"] });

		await built("ABC-2");
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		const seen = views().length;

		// -- someone merges it on GitHub; the interval has not passed
		const sha = w.mergePr("ABC-2");
		await w.time(POLL - 1_000);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(views()).toHaveLength(seen);
		expect(checks()).toBe(0);

		// -- the interval passes: one pass asks, the stage's own action finishes the task
		await w.time(1_000);
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.dataOf("ABC-2")).toMatchObject({
			prState: "MERGED",
			mergedSha: sha,
			baseSha: null,
			reason: null,
		});
		expect(checks()).toBe(1);
		expect(
			w.systemOf("ABC-2").filter((b) => b.includes("PR #7 merged")),
		).toHaveLength(1);
		expect(w.dataOf("ABC-2").worktreePath).toBeTruthy();

		// -- B and C start by themselves, from the merged main
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(w.stageOf("ABC-4")).toBe("building");
		expect(w.worktreeHas("ABC-3", "abc-2.js")).toBe(true);
		expect(w.worktreeHas("ABC-4", "abc-2.js")).toBe(true);

		// -- B and C finish; their merges are noticed too; the goal closes
		await built("ABC-3");
		await built("ABC-4");
		expect(w.stageOf("ABC-3")).toBe("pr_open");
		w.mergePr("ABC-3");
		w.mergePr("ABC-4");
		await w.time(POLL);
		expect(["ABC-2", "ABC-3", "ABC-4"].map(w.stageOf)).toEqual([
			"done",
			"done",
			"done",
		]);
		expect(w.stageOf(epic)).toBe("done");

		// -- the whole path had no click on a PR button, and nothing was repeated
		expect(checks()).toBe(3);
		expect(w.ghCreates()).toBe(3);
		expect(w.warns).toEqual([]);
		const after = views().length;
		await w.time(10 * MINUTE);
		expect(views()).toHaveLength(after);
		expect(checks()).toBe(3);
	});
});

describe("2. an open PR is left alone", () => {
	it("asks once per interval and writes nothing", async () => {
		await open({ a: [] });
		await built("ABC-2");
		const core = w.coreOf("ABC-2");
		const before = {
			counter: core.counter,
			data: structuredClone(core.data),
			comments: w.commentsOf("ABC-2"),
			stage: w.stageOf("ABC-2"),
		};
		const seen = views().length;

		await w.time(30_000);
		expect(views()).toHaveLength(seen);
		await w.time(30_000);
		expect(views()).toHaveLength(seen + 1);
		await w.time(POLL);
		expect(views()).toHaveLength(seen + 2);

		const now = w.coreOf("ABC-2");

		expect(now.stageName).toBe(before.stage);
		expect(now.counter).toBe(before.counter);
		expect(now.data).toEqual(before.data);
		expect(now.lastError ?? null).toBeNull();
		expect(w.commentsOf("ABC-2")).toEqual(before.comments);
		expect(checks()).toBe(0);
		expect(watchWarns()).toEqual([]);
		expect(w.ghCreates()).toBe(1);
	});
});

describe("3. a PR closed without a merge", () => {
	it("needs_human with the reason and one notification", async () => {
		await open({ a: [] });
		await built("ABC-2");
		await w.time(MINUTE);
		const pr = w.pushed.length;

		w.closePr("ABC-2");
		await w.time(POLL);

		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(w.dataOf("ABC-2").reason).toContain("was closed without merging");
		expect(
			w
				.systemOf("ABC-2")
				.filter((b) => b.includes("was closed without merging")),
		).toHaveLength(1);

		await w.time(MINUTE);
		await w.time(10 * MINUTE);

		expect(w.pushed.slice(pr)).toHaveLength(1);
		expect(w.pushed[pr]?.title).toContain("ABC-2");
		expect(w.pushed[pr]?.title).toContain("was closed without merging");
		expect(checks()).toBe(1);
	});
});

describe("4. gh fails", () => {
	it("four failures in a row only warn; the fifth parks the task, once", async () => {
		await open({ a: [] });
		await built("ABC-2");
		await w.time(MINUTE);
		const pr = w.pushed.length;

		w.gh.update((state) => {
			state.failViews = 100;
		});

		for (let round = 1; round <= 4; round += 1) {
			await w.time(POLL);
			expect(w.stageOf("ABC-2")).toBe("pr_open");
			expect(w.dataOf("ABC-2").reason ?? null).toBeNull();
			expect(watchWarns()).toHaveLength(round);
		}

		expect(watchWarns()[3]).toContain("4 of 5 in a row");
		expect(w.coreOf("ABC-2").lastError ?? null).toBeNull();
		expect(w.systemOf("ABC-2").some((b) => b.includes("cannot check"))).toBe(
			false,
		);

		await w.time(POLL);
		expect(w.stageOf("ABC-2")).toBe("needs_human");
		expect(w.dataOf("ABC-2").reason).toContain("cannot check the PR:");
		expect(w.dataOf("ABC-2").reason).toContain("api.github.com");
		expect(
			w.systemOf("ABC-2").filter((b) => b.includes("cannot check the PR")),
		).toHaveLength(1);

		// parked: not asked again, no second move, one notification
		const seen = views().length;
		await w.time(10 * MINUTE);
		expect(views()).toHaveLength(seen);
		expect(w.pushed.slice(pr)).toHaveLength(1);
		expect(w.pushed[pr]?.title).toContain("cannot check the PR");
	});

	it("a success between failures resets the count", async () => {
		await open({ a: [] });
		await built("ABC-2");
		const fails = async (count: number) => {
			w.gh.update((state) => {
				state.failViews = count;
			});

			for (let round = 0; round < count; round += 1) {
				await w.time(POLL);
			}
		};

		await fails(3);
		await w.time(POLL); // succeeds, the PR is open
		await fails(4);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		await w.time(POLL);
		await fails(4);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(watchWarns()).toHaveLength(11);

		await fails(5);
		expect(w.stageOf("ABC-2")).toBe("needs_human");
	});

	it("a merge noticed after failures still finishes the task", async () => {
		await open({ a: [] });
		await built("ABC-2");
		w.gh.update((state) => {
			state.failViews = 2;
		});
		await w.time(POLL);
		await w.time(POLL);
		w.mergePr("ABC-2");
		await w.time(POLL);

		expect(w.stageOf("ABC-2")).toBe("done");
		expect(watchWarns()).toHaveLength(2);
	});

	it("the limit is a setting: 2 failures park the task", async () => {
		await open({ a: [] }, { maxErrors: 2 });
		await built("ABC-2");
		w.gh.update((state) => {
			state.failViews = 9;
		});
		await w.time(POLL);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		await w.time(POLL);
		expect(w.stageOf("ABC-2")).toBe("needs_human");
	});
});

describe("5. many PRs and a limit per pass", () => {
	it("N=1: two merged PRs are both noticed within two passes", async () => {
		await open({ a: [], b: [] }, { batch: 1 });
		await built("ABC-2");
		await built("ABC-3");
		w.mergePr("ABC-2");
		w.mergePr("ABC-3");
		const seen = views().length;

		// -- pass 1 asks about one PR only
		w.world.now += POLL;
		await w.pass();
		expect(views().slice(seen)).toHaveLength(1);
		await w.drain();
		await w.pass();
		expect(
			["ABC-2", "ABC-3"].filter((key) => w.stageOf(key) === "done"),
		).toHaveLength(1);

		// -- pass 2 asks about the other one, not the first again
		await w.drain();
		await w.pass();
		await w.drain();
		await w.pass();
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.stageOf("ABC-3")).toBe("done");
		expect(checks()).toBe(2);
		expect(viewsOf("ABC-2")).toHaveLength(2);
		expect(viewsOf("ABC-3")).toHaveLength(2);
	});

	it("N=1 with open PRs: the checks alternate, neither starves", async () => {
		await open({ a: [], b: [] }, { batch: 1 });
		await built("ABC-2");
		await built("ABC-3");
		const asked: string[] = [];

		for (let round = 0; round < 4; round += 1) {
			const seen = views().length;

			w.world.now += POLL;
			await w.pass();
			asked.push(
				...views()
					.slice(seen)
					.map((call) => call.split("/pull/")[1] ?? call),
			);
		}

		expect(new Set(asked.slice(0, 2)).size).toBe(2);
		expect(new Set(asked.slice(2, 4)).size).toBe(2);
	});
});

describe("6. a click and the self-check at once", () => {
	it("both start together -> one checkPr, one merged transition", async () => {
		await open({ a: [], b: ["a"] });
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.world.now += POLL;

		const results = await Promise.allSettled([
			w.board.runAction({ key: "ABC-2", version: 1, effect: "checkPr" }),
			w.pass(),
		]);

		await w.settle();

		expect(results[1]?.status).toBe("fulfilled");
		expect(checks()).toBe(1);
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(
			w.systemOf("ABC-2").filter((b) => b.includes("PR #7 merged")),
		).toHaveLength(1);
		expect(w.stageOf("ABC-3")).toBe("building");
		expect(
			w.fake.spawned.filter((i) => i.title.startsWith("ABC-3")),
		).toHaveLength(1);
		expect(watchWarns()).toEqual([]);
	});

	it("the click first, the pass right after it: the stale pass does nothing", async () => {
		await open({ a: [] });
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.world.now += POLL;

		await w.board.runAction({ key: "ABC-2", version: 1, effect: "checkPr" });
		await w.pass();
		await w.settle();

		expect(checks()).toBe(1);
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(watchWarns()).toEqual([]);
	});

	it("the task leaves pr_open while gh is being asked", async () => {
		await open({ a: [] });
		await built("ABC-2");
		w.mergePr("ABC-2");
		let cancelled = false;

		w.world.watchGit = () =>
			bindGit(async (file, args, cwd, signal) => {
				if (!cancelled) {
					cancelled = true;
					await w.board.runAction({
						key: "ABC-2",
						version: 1,
						effect: "cancel",
					});
				}

				return realExec(file, args, cwd, signal);
			});
		await w.time(POLL);

		expect(cancelled).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("canceled");
		expect(checks()).toBe(0);
		expect(w.systemOf("ABC-2").some((b) => b.includes("PR #7 merged"))).toBe(
			false,
		);
		expect(watchWarns()).toEqual([]);
	});
});

describe("7. a restart", () => {
	it("a new engine asks at most once per task, not in a burst", async () => {
		await open({ a: [], b: [] });
		await built("ABC-2");
		await built("ABC-3");
		await w.time(POLL);
		const seen = views().length;

		w.restart();
		await w.settle();
		await w.pass();
		expect(views()).toHaveLength(seen);

		await w.time(POLL);
		expect(views().length - seen).toBe(2);
		await w.time(30_000);
		expect(views().length - seen).toBe(2);
		expect(checks()).toBe(0);
	});

	it("a PR merged while the plugin was down is noticed after the restart", async () => {
		await open({ a: [], b: ["a"] });
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.restart();
		await w.settle();
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		await w.time(POLL);

		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.stageOf("ABC-3")).toBe("building");
	});

	it("a crash in the middle of checkPr: the replay finishes it once", async () => {
		await open({ a: [], b: ["a"] });
		await built("ABC-2");
		w.mergePr("ABC-2");
		w.world.crash = {
			effect: "checkPr",
			checkpoint: { name: "remove worktree", at: InterruptAt.After },
		};
		await w.time(POLL);
		expect(w.world.down).toBe(true);

		w.restart();
		await w.settle();
		await w.time(POLL);

		expect(w.stageOf("ABC-2")).toBe("done");
		expect(
			w.systemOf("ABC-2").filter((b) => b.includes("PR #7 merged")),
		).toHaveLength(1);
		expect(w.stageOf("ABC-3")).toBe("building");
	});
});

describe("7b. memory of the self-check", () => {
	it("forgets a task that no longer waits for a PR", async () => {
		await open({ a: [] });
		const state = prWatchState();

		state.checkedAt.set("gone", 1);
		state.errors.set("gone", 4);
		await watchPrs(w.v.engine, state, []);

		expect([...state.checkedAt.keys(), ...state.errors.keys()]).toEqual([]);
	});
});

describe("8. the self-check is off", () => {
	it("prPollSeconds 0: a merged PR waits for the button, and the button works", async () => {
		await open({ a: [], b: ["a"] }, { pollSeconds: 0 });
		await built("ABC-2");
		const seen = views().length;

		w.mergePr("ABC-2");
		await w.time(30 * MINUTE);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		expect(views()).toHaveLength(seen);

		expect((await w.act("ABC-2", "checkPr")).ok).toBe(true);
		expect(w.stageOf("ABC-2")).toBe("done");
		expect(w.stageOf("ABC-3")).toBe("building");
	});

	it("switching it on later takes effect on the next pass", async () => {
		await open({ a: [] }, { pollSeconds: 0 });
		await built("ABC-2");
		w.mergePr("ABC-2");
		await w.time(10 * MINUTE);
		expect(w.stageOf("ABC-2")).toBe("pr_open");

		w.world.prWatch.pollSeconds = 60;
		await w.time(1_000);
		expect(w.stageOf("ABC-2")).toBe("pr_open");
		await w.time(POLL);
		expect(w.stageOf("ABC-2")).toBe("done");
	});
});

describe("9. a project on another machine", () => {
	it("the check goes through the machine's host entry, not this machine's git", async () => {
		await open({ a: [] });
		await built("ABC-2");
		const hostCalls: string[] = [];
		const host: HostCall = {
			run: async (input, call) => {
				hostCalls.push(JSON.stringify(input.program));

				return hostRun(input, call.signal ?? new AbortController().signal);
			},
			exists: async () => true,
		};

		w.store.updateSettings(w.project.id, { machineId: "host_srv" });
		const ports = enginePorts(
			{
				threads: w.agents,
				publish: () => {},
				warn: () => {},
				sourcePath: async () => w.repo,
				stopSignal: () => new AbortController().signal,
				hostCall: host,
			},
			w.store,
		);

		w.world.watchGit = routedGit(ports);
		const local = w.execCalls.length;

		w.mergePr("ABC-2");
		await w.time(POLL);

		expect(
			hostCalls.some(
				(call) => call.includes('"gh"') && call.includes('"view"'),
			),
		).toBe(true);
		// this machine's gh was asked only by the check action itself, once; the probe went to the host
		expect(
			w.execCalls.slice(local).filter((call) => call.file === "gh"),
		).toHaveLength(1);
		expect(hostCalls.filter((call) => call.includes('"gh"'))).toHaveLength(1);
		expect(w.stageOf("ABC-2")).toBe("done");
	});

	it("without a host entry the port of this machine is used", () => {
		const ports = enginePorts(
			{
				threads: w.agents,
				publish: () => {},
				warn: () => {},
				sourcePath: async () => w.repo,
				stopSignal: () => new AbortController().signal,
			},
			w.store,
		);

		expect(routedGit(ports)("any")).toBe(ports.git);
	});
});
