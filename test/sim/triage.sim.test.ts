import { afterEach, describe, expect, it, vi } from "vitest";
import { triageTaskSources } from "../../src/board/triage-tasks.js";
import { readContract } from "../../src/contract/index.js";
import { briefInput } from "../../src/intake/fixtures.js";
import {
	LiveStatus,
	ProposalStatus,
	REFERENCE_PRESET,
	TriageVerdict,
} from "../../src/store/index.js";
import { Verdict } from "../../src/triage/index.js";
import { groupByLane, needsYou, needsYouTotal } from "../../src/ui/index.js";
import type { E2e } from "./e2e-world.js";
import { type QueueWorld, queueWorld } from "./queue-world.js";
import { badBrief, proposalText, triageHarness } from "./triage-world.js";
import { doneReport, waitWorld } from "./wait-world.js";

// One-click triage (ADR 0063) over the whole engine: the real store, projection, effects, queue and board
// handlers with a fake core; the cheap and the strong model are scripted, bb threads outside Gaffer are a list.
vi.setConfig({ testTimeout: 60_000 });

let cleanup: (() => void) | undefined;

afterEach(() => cleanup?.());

// A task in `check` whose builder has gone idle: the evaluator said done and a person is expected.
const inCheck = async () => {
	const x = await waitWorld();

	cleanup = () => x.w.cleanup();
	await x.click("start");
	x.verdicts.push(doneReport());
	await x.built();

	return x;
};

// A task in the backlog with an agent thread that has ended.
let counter = 0;
const stoppedTask = async (w: E2e, title: string) => {
	counter += 1;

	const task = w.store.createTask({ projectId: w.project.id, title });
	const threadId = `thread-stopped-${counter}`;

	w.fake.infos.set(threadId, { status: "idle", deleted: false });
	w.store.attachThread({
		taskId: task.id,
		threadId,
		presetName: "haiku-demo",
		title,
		liveStatus: LiveStatus.Completed,
	});
	await w.settle();

	return { key: task.key, threadId };
};

const rowOf = async (w: E2e, key: string) => {
	const rows = await w.board.board({ trackerId: w.project.id });
	const row = rows.find((item) => item.key === key);

	if (!row) {
		throw new Error(`no row ${key}`);
	}

	return row;
};

const unfinished = (...refs: string[]) =>
	Object.fromEntries(refs.map((ref) => [ref, Verdict.Unfinished]));

describe("1. one click, both sources", () => {
	it("scans bb threads without invoking disabled Hermes review", async () => {
		const x = await inCheck();
		const hermes = vi.fn(async () => {});
		const h = triageHarness(x.w, {
			hermes,
			hermesEnabled: async () => false,
		});

		h.outside("thr_local");
		expect(await h.service.preview()).toMatchObject({ hermes: false });
		expect(await h.run()).toMatchObject({ phase: "done", hermes: null });
		expect(h.spawnedCount()).toBeGreaterThan(0);
		expect(hermes).not.toHaveBeenCalled();
	});

	it("checks outside threads and a stopped Gaffer task and ends in proposals", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.outside("thr_b");
		h.outside("thr_c");
		h.script.verdicts = {
			thr_a: Verdict.Unfinished,
			thr_c: Verdict.Unclear,
			[x.key]: Verdict.Unfinished,
		};

		const run = await h.run();

		expect(run?.phase).toBe("done");
		expect(run?.counts).toMatchObject({
			finished: 1,
			unfinished: 2,
			unclear: 1,
			skipped: 0,
			errors: 0,
		});
		expect(run?.total).toBe(4);
		// one cheap thread for the batch, one strong thread per unfinished source
		expect(h.prompts.cheap).toHaveLength(1);
		expect(h.spawnedCount()).toBe(3);
		expect(run?.proposals.map((item) => [item.taskKey, item.kind])).toEqual([
			["ABC-1", "task"],
			["ABC-2", "thread"],
		]);

		// the outside thread: a task in the backlog, the thread attached as a reference, a comment
		expect(x.w.stageOf("ABC-2")).toBe("backlog");
		expect(x.w.store.getTaskByKey("ABC-2")?.title).toBe("Finish thr_a");
		expect(x.w.store.getTaskByKey("ABC-2")?.description).toContain(
			"Source thread: @thread:thr_a",
		);
		expect(
			x.w.threadsOf("ABC-2").map((link) => [link.threadId, link.presetName]),
		).toEqual([["thr_a", REFERENCE_PRESET]]);
		expect(x.w.systemOf("ABC-2").join("\n")).toContain("Proposed by triage:");

		// the Gaffer task: the proposal is attached, the stage is not touched
		expect(x.w.stageOf(x.key)).toBe("check");
		expect(x.w.store.pendingProposalOf(x.w.taskOf(x.key).id)).toBeDefined();
		expect((await rowOf(x.w, x.key)).proposal?.summary).toContain(
			"Stopped part way",
		);

		// the new task waits under Needs you since its proposal
		expect((await rowOf(x.w, "ABC-2")).waitingSince).toBe(
			x.w.store.pendingProposalOf(x.w.taskOf("ABC-2").id)?.createdAt,
		);

		// an unclear outside thread is reported, not proposed
		expect(run?.unclear.map((item) => item.ref)).toEqual(["thr_c"]);
		expect(x.w.store.listTasks()).toHaveLength(2);

		// what the cheap model was given for the task
		const cheap = h.prompts.cheap[0] ?? "";

		expect(cheap).toContain("Daily report is sent to the team at 09:00");
		expect(cheap).toContain('"stage": "check"');
		expect(cheap).toContain('"status": "passed"');

		// the source threads were never messaged, stopped or changed
		expect(x.w.calls.filter((call) => call.includes("thr_"))).toEqual([]);
	});

	it("sends one digest at the end of a run with proposals", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.script.verdicts = {
			thr_a: Verdict.Unfinished,
			[x.key]: Verdict.Unfinished,
		};
		await h.run();

		expect(h.digests).toHaveLength(1);
		expect(h.digests[0]?.title).toBe(
			"Triage: 2 unfinished found, proposals wait for you (ABC-1, ABC-2)",
		);

		// a run that finds nothing new sends nothing
		await h.run();

		expect(h.digests).toHaveLength(1);
	});

	it("shows what a click will run before it runs", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.outside("thr_b");

		expect(await h.service.preview()).toMatchObject({
			total: 3,
			inGaffer: 1,
			outside: 2,
			unchanged: 0,
			cheap: "claude-code/claude-haiku-5-5",
			strong: "claude-code/claude-opus-5-5",
			maxProposals: 15,
			problem: null,
		});
		expect(h.spawnedCount()).toBe(0);
	});

	it("refuses a second click while a run goes", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		await x.w.board.triageStart();
		await expect(x.w.board.triageStart()).rejects.toThrow(
			"поиск незаконченного уже идёт",
		);
		await h.run().catch(() => {});
	});
});

describe("1b. the bottleneck line", () => {
	it("counts a task with a proposal under Needs you, as the lane and the chip do", async () => {
		const x = await waitWorld();

		cleanup = () => x.w.cleanup();
		// The stage visits read the world's clock, as the flow numbers do.
		x.w.v.engine.now = () => x.w.world.now;
		await x.click("start");
		x.verdicts.push(doneReport());
		await x.built();

		const h = triageHarness(x.w);

		// ABC-1 waits under Review (ADR 0082); the two proposals (ABC-2, ABC-3) are the Needs you lane.
		h.outside("thr_a");
		h.outside("thr_b");
		h.script.verdicts = {
			thr_a: Verdict.Unfinished,
			thr_b: Verdict.Unfinished,
		};
		await h.run();
		// The proposals' backlog visits start on the pass after the run; then they wait an hour.
		await x.w.time(60 * 60_000);
		await x.w.time(60 * 60_000);

		expect(x.w.stageOf("ABC-2")).toBe("backlog");
		expect(
			(await x.w.board.flowStats({ trackerId: x.w.project.id })).bottleneck,
		).toMatchObject({ lane: "needsYou", cards: 2 });
	});
});

describe("2. unchanged work is not checked again", () => {
	it("skips what has a verdict, checks it again once it changes", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.outside("thr_b");
		h.outside("thr_c");
		h.script.verdicts = {
			thr_a: Verdict.Unfinished,
			thr_c: Verdict.Unclear,
			[x.key]: Verdict.Unfinished,
		};
		await h.run();

		const spawned = h.spawnedCount();
		const second = await h.run();

		// thr_a is attached to its task now; the task has a proposal; thr_b and thr_c have a mark
		expect(second?.total).toBe(0);
		expect(second?.counts.skipped).toBe(3);
		expect(h.spawnedCount()).toBe(spawned);

		h.touch("thr_b", x.w.world.now + 5);

		const third = await h.run();

		expect(third?.total).toBe(1);
		expect(third?.counts.skipped).toBe(2);
		expect(h.prompts.cheap.at(-1)).toContain("thr_b");
		expect(h.prompts.cheap.at(-1)).not.toContain("thr_c");
	});

	it("does not propose again for a task whose proposal still waits, even if the task changed", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.script.verdicts = unfinished(x.key);
		await h.run();

		const builder = x.w.threadsOf(x.key)[0]?.threadId ?? "";

		h.gafferThreadTime.set(builder, Date.now() + 60_000);

		const again = await h.run();

		expect(again?.total).toBe(0);
		expect(again?.counts.skipped).toBe(1);
		expect(x.w.store.listPendingProposals()).toHaveLength(1);
	});

	it("counts a dismissed proposal's source as finished until it changes", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.script.verdicts = { [x.key]: Verdict.Unfinished };
		await h.run();
		await x.w.board.proposalDismiss({ key: x.key });

		const again = await h.run();

		expect(again?.total).toBe(0);
		expect(again?.counts.skipped).toBe(1);

		const builder = x.w.threadsOf(x.key)[0]?.threadId ?? "";

		// the thread's own update time, in the clock the task's update time uses
		h.gafferThreadTime.set(builder, Date.now() + 60_000);

		const changed = await h.run();

		expect(changed?.total).toBe(1);
	});
});

describe("3. unclear", () => {
	it("counts as unfinished for a Gaffer task and is only reported for an outside thread", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_u");
		h.script.verdicts = { thr_u: Verdict.Unclear, [x.key]: Verdict.Unclear };

		const run = await h.run();

		expect(run?.counts.unclear).toBe(2);
		expect(run?.proposals.map((item) => item.taskKey)).toEqual([x.key]);
		expect(run?.unclear.map((item) => item.ref)).toEqual(["thr_u"]);
		expect(h.prompts.strong.has("thr_u")).toBe(false);
		expect(x.w.store.getTriageMark("thr_u")?.verdict).toBe(
			TriageVerdict.Unclear,
		);
	});
});

describe("4. the proposal cap and the order", () => {
	it("proposes at most 15, Gaffer tasks first and then the most recent threads", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);
		const tasks = [
			x.key,
			(await stoppedTask(x.w, "b")).key,
			(await stoppedTask(x.w, "c")).key,
		];
		const threads = Array.from(
			{ length: 14 },
			(_item, index) => `thr_${index}`,
		);

		// thr_0 is the newest, thr_13 the oldest
		for (const [index, id] of threads.entries()) {
			h.outside(id, { updatedAt: x.w.world.now - 1000 * (index + 1) });
		}
		h.script.verdicts = unfinished(...tasks, ...threads);

		const run = await h.run();

		expect(run?.proposals).toHaveLength(15);
		expect(run?.counts.overCap).toBe(2);
		for (const key of tasks) {
			expect(h.prompts.strong.has(key)).toBe(true);
		}
		expect(h.prompts.strong.has("thr_12")).toBe(false);
		expect(h.prompts.strong.has("thr_13")).toBe(false);
		expect(h.prompts.strong.has("thr_11")).toBe(true);
		// the proposals are listed in that order: tasks, then newest first
		expect(run?.proposals.slice(0, 4).map((item) => item.kind)).toEqual([
			"task",
			"task",
			"task",
			"thread",
		]);
		// the two left over are not marked, so the next run takes them
		expect(x.w.store.getTriageMark("thr_13")).toBeUndefined();

		const next = await h.run();

		expect(next?.proposals).toHaveLength(2);
	});
});

describe("5. a proposal that fails validation", () => {
	it("is sent back once with the problems listed and accepted when the retry is valid", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_x");
		h.script.verdicts = unfinished("thr_x");
		h.script.strong = (ref, attempt) =>
			attempt === 0
				? proposalText(ref, { brief: badBrief() })
				: proposalText(ref);

		const run = await h.run();
		const asked = h.prompts.strong.get("thr_x") ?? [];

		expect(asked).toHaveLength(2);
		expect(asked[0]).not.toContain("Your previous answer was refused");
		expect(asked[1]).toContain("Your previous answer was refused");
		expect(asked[1]).toContain("at least one criterion");
		expect(run?.proposals).toHaveLength(1);
		expect(run?.counts.errors).toBe(0);
	});

	it("records a second refusal as an error and saves nothing", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_y");
		h.script.verdicts = unfinished("thr_y");
		h.script.strong = (ref) => proposalText(ref, { brief: badBrief() });

		const run = await h.run();

		expect(h.prompts.strong.get("thr_y")).toHaveLength(2);
		expect(run?.proposals).toEqual([]);
		expect(run?.counts.errors).toBe(1);
		expect(run?.errors.join("\n")).toContain(
			"thr_y: the proposal was refused twice",
		);
		expect(x.w.store.listTasks()).toHaveLength(1);
		expect(x.w.store.getTriageMark("thr_y")).toBeUndefined();
		expect(x.w.store.listPendingProposals()).toEqual([]);
		expect(h.digests).toEqual([]);
	});

	it("records a cheap answer that does not cover the batch as an error for the batch", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_z");
		h.script.cheapRaw = () => "not json";

		const run = await h.run();

		expect(run?.counts.errors).toBe(2);
		expect(run?.errors[0]).toContain("checking:");
		expect(h.spawnedCount()).toBe(1);
	});
});

describe("6. an outside thread in a bb project with no Gaffer project", () => {
	it("is listed for Create project, not proposed, and proposed once a project exists", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_o", { projectId: "bb-other" });
		h.script.verdicts = unfinished("thr_o");

		const run = await h.run();

		expect(run?.noProject).toEqual([
			{
				threadId: "thr_o",
				title: "title thr_o",
				bbProjectId: "bb-other",
				bbProjectName: "bb bb-other",
			},
		]);
		expect(run?.proposals).toEqual([]);
		expect(h.prompts.strong.has("thr_o")).toBe(false);
		expect(x.w.store.getTriageMark("thr_o")).toBeUndefined();

		x.w.store.createProject({
			prefix: "OTH",
			name: "Other",
			bbProjectId: "bb-other",
		});
		h.touch("thr_o", x.w.world.now + 1);

		const again = await h.run();

		expect(again?.proposals.map((item) => item.taskKey)).toEqual(["OTH-1"]);
	});

	it("takes the model's pick when several projects are linked to the bb project", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		x.w.store.createProject({
			prefix: "TWO",
			name: "Two",
			bbProjectId: "bb-project-1",
		});
		h.outside("thr_p");
		h.script.verdicts = unfinished("thr_p");
		h.script.strong = (ref) => proposalText(ref, { project: "TWO" });

		const run = await h.run();

		expect(run?.proposals.map((item) => item.taskKey)).toEqual(["TWO-1"]);
		expect(h.prompts.strong.get("thr_p")?.[0]).toContain("TWO (Two)");
	});
});

describe("7. Accept", () => {
	let queued: QueueWorld;

	it("on a new task writes the contract and moves it to To start, and the queue starts it", async () => {
		queued = await queueWorld();
		cleanup = () => queued.w.cleanup();

		const h = triageHarness(queued.w);

		h.outside("thr_a");
		h.script.verdicts = unfinished("thr_a");
		await h.run();

		const key = "ABC-1";
		const task = queued.w.taskOf(key);

		expect(queued.w.stageOf(key)).toBe("backlog");
		expect(readContract(queued.w.store, task.id)).toBeUndefined();

		const done = await queued.w.board.proposalAccept({ key });

		expect(done.did).toContain("moved to To start");

		const contract = readContract(queued.w.store, task.id);

		expect(contract?.criteria.map((item) => item.id)).toEqual(["c1", "c2"]);
		expect(
			queued.w.store.getProposal(
				queued.w.store.listRunProposals(
					(await queued.w.board.triageRun())?.runId ?? "",
				)[0]?.id ?? "",
			)?.status,
		).toBe(ProposalStatus.Accepted);
		await queued.w.drain();
		expect(queued.w.stageOf(key)).toBe("todo");

		await queued.w.settle();

		// the queue's own pass starts it
		expect(queued.w.stageOf(key)).toBe("working");
		expect(queued.builders()).toBe(1);
		expect((await rowOf(queued.w, key)).proposal).toBeNull();
	});

	it("on a task in check merges the criteria and sends the plan as a rework", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);
		const taskId = x.w.taskOf(x.key).id;
		const before = readContract(x.w.store, taskId);

		expect(before?.criteria.map((item) => item.status)).toEqual([
			"passed",
			"passed",
		]);

		h.script.verdicts = unfinished(x.key);
		h.script.strong = (ref) => {
			const brief = briefInput();

			return proposalText(ref, {
				brief: {
					...brief,
					contract: {
						...brief.contract,
						criteria: [
							// c1 says what the contract already has; c2 is not in the proposal at all
							...brief.contract.criteria.slice(0, 1),
							{
								id: "c3",
								text: "The deploy check passes",
								priority: "must",
								check: { kind: "command", how: "npm run deploy:check" },
							},
						],
					},
					proposedCriteria: ["c3"],
					risks: [{ risk: "The deploy fails", handledBy: "c3" }],
				},
			});
		};
		await h.run();

		const builders = x.w.fake.spawned.length;
		const done = await x.w.board.proposalAccept({ key: x.key });

		await x.w.settle();

		expect(done.did).toContain("restarted");
		const merged = readContract(x.w.store, taskId);

		// the criteria it had keep their status, the new one is pending; the same text is not added twice
		expect(merged?.criteria.map((item) => [item.id, item.status])).toEqual([
			["c1", "passed"],
			["c2", "passed"],
			["c3", "pending"],
		]);
		// rework: the plan is the change request, a new builder round starts
		expect(
			x.w
				.commentsOf(x.key)
				.map((comment) => comment.body)
				.join("\n"),
		).toContain("1. Read the log");
		expect(x.w.stageOf(x.key)).toBe("working");
		expect(x.w.fake.spawned.length).toBeGreaterThan(builders);
		expect(x.w.store.pendingProposalOf(taskId)).toBeUndefined();
	});

	it("restarts a task in needs_human through the stage's own restart action", async () => {
		queued = await queueWorld();
		cleanup = () => queued.w.cleanup();

		const key = queued.task("a");

		await queued.drag(key);
		await queued.press(key, "toHuman");
		expect(queued.w.stageOf(key)).toBe("needs_human");
		const builder = queued.w.threadsOf(key)[0]?.threadId ?? "";

		queued.w.store.setLiveStatus(builder, LiveStatus.Completed);
		queued.w.fake.infos.set(builder, { status: "idle", deleted: false });

		const h = triageHarness(queued.w);

		h.script.verdicts = unfinished(key);
		await h.run();

		const done = await queued.w.board.proposalAccept({ key });

		await queued.w.settle();

		expect(done.did).toContain("restarted");
		expect(["todo", "working"]).toContain(queued.w.stageOf(key));
		expect(readContract(queued.w.store, queued.w.taskOf(key).id)).toBeDefined();
	});

	it("says so, and changes nothing, when the stage offers no action to restart with", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.script.verdicts = unfinished(x.key);
		await h.run();
		// the owner accepts the task by hand meanwhile: done offers only reopen
		await x.w.act(x.key, "accept");

		const stage = x.w.stageOf(x.key);

		expect(stage).toBe("done");
		await expect(x.w.board.proposalAccept({ key: x.key })).rejects.toThrow(
			"offers no rework, retry, rebuild or start",
		);
		expect(x.w.store.pendingProposalOf(x.w.taskOf(x.key).id)).toBeDefined();
	});
});

describe("8. Edit, then approve", () => {
	it("does what Accept does with the edited brief, and refuses an invalid one", async () => {
		const queued = await queueWorld();

		cleanup = () => queued.w.cleanup();

		const h = triageHarness(queued.w);

		h.outside("thr_a");
		h.script.verdicts = unfinished("thr_a");
		await h.run();

		const edited = {
			...briefInput(),
			title: "Edited title",
			description: `${briefInput().description} Source thread: @thread:thr_a`,
			contract: {
				...briefInput().contract,
				goal: "An edited goal",
				criteria: briefInput().contract.criteria.slice(0, 1),
			},
			proposedCriteria: [],
			risks: [],
		};

		await expect(
			queued.w.board.proposalAccept({
				key: "ABC-1",
				brief: { ...edited, contract: { ...edited.contract, criteria: [] } },
			}),
		).rejects.toThrow("invalid brief");
		expect(queued.w.stageOf("ABC-1")).toBe("backlog");

		await queued.w.board.proposalAccept({ key: "ABC-1", brief: edited });
		await queued.w.drain();

		const task = queued.w.taskOf("ABC-1");

		expect(task.title).toBe("Edited title");
		expect(readContract(queued.w.store, task.id)?.goal).toBe("An edited goal");
		expect(readContract(queued.w.store, task.id)?.criteria).toHaveLength(1);
		expect(queued.w.stageOf("ABC-1")).toBe("todo");
	});
});

describe("9. Not needed", () => {
	it("cancels a task made from an outside thread and marks the source finished", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.script.verdicts = unfinished("thr_a");
		await h.run();
		await x.w.board.proposalDismiss({ key: "ABC-2" });
		await x.w.settle();

		expect(x.w.stageOf("ABC-2")).toBe("canceled");
		expect(x.w.commentsOf("ABC-2").map((comment) => comment.body)).toContain(
			"Dismissed in triage",
		);
		expect(x.w.store.pendingProposalOf(x.w.taskOf("ABC-2").id)).toBeUndefined();
		expect(x.w.store.getTriageMark("thr_a")?.verdict).toBe(
			TriageVerdict.Finished,
		);
	});

	it("leaves an existing task as it was", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);
		const taskId = x.w.taskOf(x.key).id;
		const contract = readContract(x.w.store, taskId);
		const comments = x.w.commentsOf(x.key).length;

		h.script.verdicts = unfinished(x.key);
		await h.run();
		await x.w.board.proposalDismiss({ key: x.key });
		await x.w.settle();

		expect(x.w.stageOf(x.key)).toBe("check");
		expect(readContract(x.w.store, taskId)).toEqual(contract);
		expect(x.w.commentsOf(x.key)).toHaveLength(comments);
		expect(x.w.store.pendingProposalOf(taskId)).toBeUndefined();
		expect((await rowOf(x.w, x.key)).proposal).toBeNull();
		expect(x.w.store.getTriageMark(taskId)?.verdict).toBe(
			TriageVerdict.Finished,
		);
	});
});

describe("10. the Needs you lane", () => {
	it("holds a card with a proposal whatever its stage, counts it, and keeps its real stage", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.script.verdicts = unfinished("thr_a");
		await h.run();

		const layout = await x.w.board.layout({ trackerId: x.w.project.id });
		const rows = await x.w.board.board({ trackerId: x.w.project.id });
		const lanes = groupByLane(layout, rows);
		const keysIn = (id: string) =>
			lanes.find((lane) => lane.id === id)?.rows.map((row) => row.key);
		const proposed = rows.find((row) => row.key === "ABC-2");

		// ABC-1 waits in `check`, a finished result under Review (ADR 0082); ABC-2 is a backlog task with a proposal
		expect(keysIn("needsYou")).toEqual(["ABC-2"]);
		expect(keysIn("review")).toEqual(["ABC-1"]);
		expect(keysIn("backlog") ?? []).not.toContain("ABC-2");
		expect(proposed?.stage).toBe("backlog");
		expect(proposed && needsYou(proposed)).toBe(true);
		expect(needsYouTotal(layout, rows)).toBe(1);

		await x.w.board.proposalDismiss({ key: "ABC-2" });

		const after = await x.w.board.board({ trackerId: x.w.project.id });

		expect(needsYouTotal(layout, after)).toBe(0);
	});
});

describe("11. the run needs both models", () => {
	it("fails with a reason and starts no analyst when a model is not available", async () => {
		const x = await inCheck();
		const h = triageHarness(x.w);

		h.outside("thr_a");
		h.script.noModels = true;

		const run = await h.run();

		expect(run?.phase).toBe("failed");
		expect(run?.error).toContain("cheap model");
		expect(h.spawnedCount()).toBe(0);
	});
});

describe("12. which Gaffer tasks are looked at", () => {
	it("takes stopped tasks outside the Working lane and leaves running, finished and thread-less ones", async () => {
		const x = await waitWorld();

		cleanup = () => x.w.cleanup();

		const h = triageHarness(x.w);
		const eligible = async () =>
			(await triageTaskSources(x.w.boardPorts)).map((item) => item.key).sort();

		// working with a live builder: not looked at
		await x.click("start");
		expect(x.w.stageOf(x.key)).toBe("working");
		expect(await eligible()).toEqual([]);

		// the evaluator says done: waiting on a person with the builder idle
		x.verdicts.push(doneReport());
		await x.built();
		expect(await eligible()).toEqual([x.key]);

		// a backlog task that never ran, and one that has only a reference session
		const idle = x.w.task("never ran").key;
		const referenced = x.w.task("only a reference").key;

		x.w.attachReference(referenced);
		await x.w.settle();
		expect(await eligible()).toEqual([x.key]);

		// a backlog task whose agent stopped, and one whose agent still works
		const stopped = await stoppedTask(x.w, "stopped");
		const live = await stoppedTask(x.w, "live");

		x.w.store.setLiveStatus(live.threadId, LiveStatus.Working);
		expect(await eligible()).toEqual([x.key, stopped.key].sort());
		expect([idle, referenced]).not.toContain(stopped.key);

		// bb says the builder thread is active again: the task is counted as running, not checked
		const builder = x.w.threadsOf(x.key)[0]?.threadId ?? "";

		x.w.fake.infos.set(builder, { status: "active", deleted: false });

		const preview = await h.service.preview();

		expect(preview.running).toBe(1);
		expect(preview.inGaffer).toBe(1);

		// done: closed work is not looked at
		x.w.fake.infos.set(builder, { status: "idle", deleted: false });
		await x.w.act(x.key, "accept");
		expect(await eligible()).toEqual([stopped.key]);
	});
});
