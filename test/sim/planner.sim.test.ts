import { afterEach, describe, expect, it } from "vitest";
import { readRecord } from "../../src/plan/index.js";
import { createSim, handsOver, planOf, type Sim } from "./planner-harness.js";

let current: Sim | undefined;

afterEach(() => current?.v.reset());

const setup = (...args: Parameters<typeof createSim>) => {
	current = createSim(...args);

	return current;
};

const CHAIN = { a: [], b: ["a"], c: ["b"] };
const DIAMOND = { a: [], b: ["a"], c: ["a"], d: ["b", "c"] };

describe("planner: goal to the end of the chain", () => {
	it("plans, waits for a person, then runs the chain in dependency order", async () => {
		const s = setup();
		s.sim.agent = handsOver(planOf(CHAIN));

		const epic = await s.goal("Build the thing");

		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(s.fake.spawned).toHaveLength(1);
		expect(s.fake.spawned[0]?.metadata).toEqual({
			gafferRole: "planner",
			gafferEpic: epic.id,
		});
		expect(readRecord(s.v.store, epic.id)?.draft?.tasks).toHaveLength(3);
		expect(s.children(epic)).toHaveLength(0);

		const approved = await s.act(epic, "approvePlanStart");

		expect(approved.ok).toBe(true);
		expect(await s.stageOf(epic)).toBe("epic");
		expect(s.children(epic)).toHaveLength(3);

		const [a, b, c] = ["Task a", "Task b", "Task c"].map(s.byTitle);

		if (!a || !b || !c) {
			throw new Error("tasks missing");
		}

		await s.tick();
		expect(await s.stageOf(a)).toBe("claiming");
		expect(await s.stageOf(b)).toBe("backlog");
		expect(await s.stageOf(c)).toBe("backlog");

		await s.tick();
		expect(await s.stageOf(b)).toBe("backlog");

		await s.finish(a);
		await s.tick();
		expect(await s.stageOf(b)).toBe("claiming");
		expect(await s.stageOf(c)).toBe("backlog");

		await s.finish(b);
		await s.tick();
		expect(await s.stageOf(c)).toBe("claiming");

		await s.finish(c);
		await s.tick();
		await s.tick();
		expect(await s.stageOf(epic)).toBe("done");
		expect(readRecord(s.v.store, epic.id)?.status).toBe("finished");
		// The scheduler never tried a start the gate had to refuse.
		expect(s.v.warnings).toEqual([]);
	});
});

const startedAll = async (sim: Sim, dependencies: Record<string, string[]>) => {
	sim.sim.agent = handsOver(planOf(dependencies));
	const epic = await sim.goal("Goal");
	await sim.act(epic, "approvePlanStart");
	await sim.tick();

	return epic;
};

describe("planner: diamond", () => {
	it("starts D only after both B and C", async () => {
		const s = setup();
		const epic = await startedAll(s, DIAMOND);
		const [a, b, c, d] = ["a", "b", "c", "d"].map((ref) =>
			s.byTitle(`Task ${ref}`),
		);

		if (!a || !b || !c || !d) {
			throw new Error("tasks missing");
		}

		const rows = await s.board.board({ trackerId: s.project.id });
		const row = (key: string) => rows.find((item) => item.key === key);

		expect(row(d.key)?.blockedBy).toEqual([b.key, c.key]);
		expect(row(a.key)?.blockedBy).toEqual([]);
		expect(row(epic.key)?.progress).toEqual({ done: 0, total: 4 });
		expect(await s.stageOf(a)).toBe("claiming");

		await s.finish(a);
		await s.tick();
		expect(await s.stageOf(b)).toBe("claiming");
		expect(await s.stageOf(c)).toBe("claiming");
		expect(await s.stageOf(d)).toBe("backlog");

		await s.finish(b);
		await s.tick();
		expect(await s.stageOf(d)).toBe("backlog");

		await s.finish(c);
		await s.tick();
		expect(await s.stageOf(d)).toBe("claiming");

		const after = await s.board.board({ trackerId: s.project.id });

		expect(after.find((item) => item.key === d.key)?.blockedBy).toEqual([]);
		expect(after.find((item) => item.key === epic.key)?.progress).toEqual({
			done: 3,
			total: 4,
		});
		expect(s.v.warnings).toEqual([]);
	});
});

describe("planner: a plan that is not accepted", () => {
	it("refuses a cycle, lets the planner fix it in the same thread", async () => {
		const s = setup();
		const answers: string[] = [];

		s.sim.agent = ({ tool }) => {
			const bad = tool(planOf({ a: ["b"], b: ["a"] }));

			answers.push(bad.ok ? "ok" : bad.error);
			tool(planOf({ a: [], b: ["a"] }));

			return "idle";
		};

		const epic = await s.goal("Goal");

		expect(answers[0]).toContain("dependency cycle: a -> b -> a");
		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(s.fake.spawned).toHaveLength(1);
		expect(readRecord(s.v.store, epic.id)?.draft?.tasks).toHaveLength(2);
	});

	it("parks the goal when the planner never fixes the cycle", async () => {
		const s = setup();

		s.sim.agent = ({ tool }) => {
			tool(planOf({ a: ["b"], b: ["a"] }));

			return "idle";
		};

		const epic = await s.goal("Goal");
		const record = readRecord(s.v.store, epic.id);

		expect(await s.stageOf(epic)).toBe("needs_human");
		expect(await s.reasonOf(epic)).toContain(
			"the planner did not hand over a valid plan",
		);
		expect(record?.status).toBe("failed");
		expect(record?.draft).toBeNull();
		expect(s.children(epic)).toHaveLength(0);
		expect(s.fake.sent).toHaveLength(1);
		expect(
			s.comments(epic).some((line) => line.includes("No plan received")),
		).toBe(true);
	});

	const GOOD_TASK = planOf({ a: [] }).tasks[0];
	const INVALID: [string, unknown, string][] = [
		["no tasks field", { summary: "x" }, "tasks"],
		[
			"empty acceptance",
			{ summary: "x", tasks: [{ ...GOOD_TASK, acceptance: [] }] },
			"acceptance",
		],
		[
			"unknown flow",
			{ summary: "x", tasks: [{ ...GOOD_TASK, flow: "magic" }] },
			"flow",
		],
		[
			"bad ref",
			{ summary: "x", tasks: [{ ...GOOD_TASK, ref: "Bad Ref" }] },
			"ref",
		],
		[
			"extra field",
			{ summary: "x", tasks: [{ ...GOOD_TASK, owner: "me" }] },
			"owner",
		],
		[
			"unknown dependency",
			planOf({ a: ["ghost"] }),
			'depends on "ghost", which is not a ref',
		],
		["self dependency", planOf({ a: ["a"] }), "depends on itself"],
		[
			"duplicate ref",
			{ summary: "x", tasks: [GOOD_TASK, GOOD_TASK] },
			"more than one task",
		],
		["not an object", "plan.json", "plan"],
		["null", null, "plan"],
	];

	it.each(INVALID)(
		"refuses %s and stores nothing",
		async (_name, plan, text) => {
			const s = setup();
			let answer = "";

			s.sim.agent = ({ tool }) => {
				const result = tool(plan);

				answer = result.ok ? "ok" : result.error;

				return "idle";
			};

			const epic = await s.goal("Goal");

			expect(answer).toContain(text);
			expect(answer).not.toBe("ok");
			expect(readRecord(s.v.store, epic.id)?.draft).toBeNull();
			expect(await s.stageOf(epic)).toBe("needs_human");
		},
	);

	it("refuses too many tasks and accepts the trimmed plan", async () => {
		const s = setup({ maxTasks: 3 });
		const answers: string[] = [];

		s.sim.agent = ({ tool }) => {
			const big = tool(planOf({ a: [], b: [], c: [], d: [] }));

			answers.push(big.ok ? "ok" : big.error);
			tool(planOf({ a: [], b: [], c: [] }));

			return "idle";
		};

		const epic = await s.goal("Goal");

		expect(answers[0]).toContain("4 tasks; at most 3 are allowed");
		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(readRecord(s.v.store, epic.id)?.draft?.tasks).toHaveLength(3);
	});

	it("parks the goal when the plan stays too long", async () => {
		const s = setup({ maxTasks: 2 });

		s.sim.agent = handsOver(planOf({ a: [], b: [], c: [] }));
		const epic = await s.goal("Goal");

		expect(await s.stageOf(epic)).toBe("needs_human");
		expect(readRecord(s.v.store, epic.id)?.status).toBe("failed");
	});

	it("asks once more when the planner stops without a plan, and accepts a plan from the second try", async () => {
		const s = setup();

		s.sim.agent = ({ poll, tool }) => {
			if (poll >= 2) {
				tool(planOf({ a: [] }));
			}

			return "idle";
		};

		const epic = await s.goal("Goal");

		expect(s.fake.sent).toHaveLength(1);
		expect(s.fake.sent[0]?.text).toContain("gaffer_propose_plan");
		expect(await s.stageOf(epic)).toBe("plan_review");
	});

	it("parks the goal when the planner thread fails", async () => {
		const s = setup();

		s.sim.agent = () => "error";
		const epic = await s.goal("Goal");

		expect(await s.stageOf(epic)).toBe("needs_human");
		expect(await s.reasonOf(epic)).toContain("ended as error");
	});
});

describe("planner: no model", () => {
	it("parks the goal and spawns nothing when no model is available", async () => {
		const s = setup({ available: {} });
		const epic = await s.goal("Goal");

		expect(await s.stageOf(epic)).toBe("needs_human");
		expect(await s.reasonOf(epic)).toContain("planner unavailable");
		expect(s.fake.spawned).toHaveLength(0);
		expect(readRecord(s.v.store, epic.id)?.error).toContain(
			"none of the models is available",
		);
	});

	it("takes the next model of the list when the first is unavailable", async () => {
		const s = setup({ available: { codex: ["gpt-6.1-sol"] } });

		s.sim.agent = handsOver(planOf({ a: [] }));
		const epic = await s.goal("Goal");

		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(s.fake.spawned[0]?.preset.providerId).toBe("codex");
		expect(s.fake.spawned[0]?.preset.modelId).toBe("gpt-6.1-sol");
		expect(readRecord(s.v.store, epic.id)?.model).toEqual({
			provider: "codex",
			model: "gpt-6.1-sol",
		});
	});

	it("can be replanned from needs_human, and a goal never starts as a task", async () => {
		const s = setup({ available: {} });
		const epic = await s.goal("Goal");
		const retry = await s.act(epic, "retry");

		expect(retry.ok).toBe(false);
		expect(!retry.ok && retry.reason).toContain("not for a goal");

		s.state.available = { "claude-code": ["claude-opus-5-5"] };
		s.sim.agent = handsOver(planOf({ a: [] }));
		await s.act(epic, "replan");

		expect(await s.stageOf(epic)).toBe("plan_review");
	});

	it("refuses a goal when the project's flow has no planning", async () => {
		const s = setup();
		const other = s.v.store.createProject({ prefix: "OLD", name: "Old" });

		await expect(
			(await import("../../src/engine/index.js")).createGoal(
				s.v.engine,
				s.v.store,
				{ projectId: other.id, goal: "Goal" },
			),
		).rejects.toThrow("has no planning");
		expect(
			s.v.store.listTasks().filter((task) => task.projectId === other.id),
		).toHaveLength(0);
	});
});

const task = (sim: Sim, ref: string) => sim.byTitle(`Task ${ref}`);

describe("planner: review edits", () => {
	it("refuses to remove a task others depend on, and rewires on request", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf(CHAIN));
		const epic = await s.goal("Goal");

		await expect(
			s.board.planRemove({ key: epic.key, ref: "b" }),
		).rejects.toThrow('"b" is a dependency of c');

		const view = await s.board.planRemove({
			key: epic.key,
			ref: "b",
			rewire: true,
		});

		expect(view.tasks.map((item) => [item.ref, item.dependsOn])).toEqual([
			["a", []],
			["c", ["a"]],
		]);
		expect(view.tasks.map((item) => item.depth)).toEqual([0, 1]);

		await s.act(epic, "approvePlanStart");
		await s.tick();

		expect(
			s
				.children(epic)
				.map((child) => child.title)
				.sort(),
		).toEqual(["Task a", "Task c"]);
		await s.finish(task(s, "a"));
		await s.tick();
		expect(await s.stageOf(task(s, "c"))).toBe("claiming");
	});

	it("removes a leaf, edits a title, and refuses to empty the plan", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [], b: ["a"] }));
		const epic = await s.goal("Goal");
		const edited = await s.board.planEdit({
			key: epic.key,
			ref: "a",
			title: "Renamed",
			description: "New text",
		});

		expect(edited.tasks.find((item) => item.ref === "a")?.title).toBe(
			"Renamed",
		);
		await s.board.planRemove({ key: epic.key, ref: "b" });
		await expect(
			s.board.planRemove({ key: epic.key, ref: "a" }),
		).rejects.toThrow("at least one task");
		await expect(
			s.board.planRemove({ key: epic.key, ref: "zzz" }),
		).rejects.toThrow('no task "zzz"');
	});

	it("freezes the plan once it is approved", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [] }));
		const epic = await s.goal("Goal");

		await s.act(epic, "approvePlan");
		await expect(
			s.board.planEdit({ key: epic.key, ref: "a", title: "late" }),
		).rejects.toThrow("not waiting for review");
		expect((await s.board.planGet({ key: epic.key }))?.tasks[0]?.key).toBe(
			s.byTitle("Task a").key,
		);
	});

	it("approves without starting: tasks stay in the backlog and a manual start is gated", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [], b: ["a"] }));
		const epic = await s.goal("Goal");

		await s.act(epic, "approvePlan");
		await s.tick();
		await s.tick();

		expect(await s.stageOf(task(s, "a"))).toBe("backlog");
		expect(await s.stageOf(task(s, "b"))).toBe("backlog");

		const early = await s.act(task(s, "b"), "start");

		expect(early.ok).toBe(false);
		expect(!early.ok && early.reason).toContain(
			`start waits for dependencies: ${task(s, "a").key}`,
		);
		expect((await s.act(task(s, "a"), "start")).ok).toBe(true);
		expect(await s.stageOf(task(s, "a"))).toBe("claiming");
	});

	it("sends the plan back with a comment and plans again", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [] }));
		const epic = await s.goal("Goal");

		await expect(
			s.board.runAction({ key: epic.key, version: 1, effect: "rewritePlan" }),
		).rejects.toThrow("needs a change request");

		s.sim.agent = handsOver(planOf({ x: [], y: ["x"] }));
		await s.board.runAction({
			key: epic.key,
			version: 1,
			effect: "rewritePlan",
			comment: "split it in two",
		});
		await s.settle();

		const record = readRecord(s.v.store, epic.id);

		expect(await s.stageOf(epic)).toBe("plan_review");
		expect(record?.round).toBe(2);
		expect(record?.draft?.tasks.map((item) => item.ref)).toEqual(["x", "y"]);
		expect(s.fake.spawned).toHaveLength(2);
		expect(s.fake.spawned[1]?.prompt).toContain("split it in two");
		expect(s.fake.spawned[1]?.prompt).toContain('"ref": "a"');
	});
});

describe("planner: the tool is narrow", () => {
	it("refuses threads that are not the goal's current planner", async () => {
		const s = setup();
		const seen: string[] = [];

		s.sim.agent = ({ threadId, tool }) => {
			seen.push(threadId);
			tool(planOf({ a: [] }));

			return "idle";
		};

		const epic = await s.goal("Goal");
		const stranger = s.tool("thr-not-a-planner")(planOf({ a: [] }));

		expect(stranger.ok).toBe(false);

		const late = s.tool(seen[0] ?? "")(planOf({ z: [] }));

		expect(late.ok).toBe(false);
		expect(!late.ok && late.error).toContain("already over");
		expect(readRecord(s.v.store, epic.id)?.draft?.tasks[0]?.ref).toBe("a");

		s.sim.agent = handsOver(planOf({ b: [] }));
		await s.act(epic, "rewritePlan", "again");

		const old = s.tool(seen[0] ?? "")(planOf({ z: [] }));

		expect(old.ok).toBe(false);
	});
});

describe("planner: dependencies as an engine rule", () => {
	it("refuses a drag onto a start column while a dependency is open", async () => {
		const s = setup();
		const epic = await startedAll(s, { a: [], b: ["a"] });
		const b = task(s, "b");

		await expect(
			s.board.move({ key: b.key, version: 1, to: "claiming" }),
		).rejects.toThrow("waits for dependencies");
		expect(epic.id).not.toBe(b.id);
		expect(await s.stageOf(b)).toBe("backlog");
	});

	it("relates and unrelates plain tasks and refuses a cycle", async () => {
		const s = setup();
		const first = s.v.addTask("first");
		const second = s.v.addTask("second");
		const third = s.v.addTask("third");

		await s.board.relate({ from: first.key, kind: "blocks", to: second.key });
		await s.board.relate({ from: second.key, kind: "blocks", to: third.key });
		await expect(
			s.board.relate({ from: third.key, kind: "blocks", to: first.key }),
		).rejects.toThrow("dependency cycle");

		const detail = await s.board.task({ key: second.key });

		expect(detail.task.blockedBy).toEqual([first.key]);
		expect(detail.deps.map((dep) => dep.key)).toEqual([first.key]);

		const refused = await s.act(second, "start");

		expect(refused.ok).toBe(false);

		await s.board.unrelate({ from: first.key, kind: "blocks", to: second.key });
		expect((await s.act(second, "start")).ok).toBe(true);
	});

	it("keeps a task waiting while its dependency is in needs_human", async () => {
		const s = setup();

		await startedAll(s, { a: [], b: ["a"] });
		const a = task(s, "a");
		const aCore = await s.v.engine.core.getTask(
			(s.v.store.getCoreTask(a.id) ?? { coreTaskId: "" }).coreTaskId,
		);

		s.v.fake.hooks.finish(aCore?.id ?? "");
		s.v.fake.enter(aCore?.id ?? "", "needs_human");
		await s.tick();
		await s.tick();

		expect(await s.stageOf(task(s, "b"))).toBe("backlog");
	});
});

describe("planner: a canceled dependency", () => {
	it("sends the dependents to needs_human and keeps them out of the chain", async () => {
		const s = setup();

		await startedAll(s, CHAIN);
		const [a, b, c] = ["a", "b", "c"].map((ref) => task(s, ref));

		if (!a || !b || !c) {
			throw new Error("tasks missing");
		}

		expect((await s.act(b, "cancel")).ok).toBe(true);
		await s.tick();

		expect(await s.stageOf(b)).toBe("canceled");
		expect(await s.stageOf(c)).toBe("needs_human");
		expect(await s.reasonOf(c)).toBe(`dependency ${b.key} was cancelled`);
		expect(s.comments(c).some((line) => line.includes("was cancelled"))).toBe(
			true,
		);

		await s.finish(a);
		await s.tick();
		await s.tick();

		expect(await s.stageOf(c)).toBe("needs_human");

		const manual = await s.act(c, "retry");

		expect(manual.ok).toBe(false);
		expect(!manual.ok && manual.reason).toContain(`${b.key} was canceled`);
	});

	it("parks a plain dependent too, whatever started it, once", async () => {
		const s = setup();
		const blocker = s.v.addTask("blocker");
		const waiting = s.v.addTask("waiting");

		await s.board.relate({
			from: blocker.key,
			kind: "blocks",
			to: waiting.key,
		});
		await s.act(blocker, "cancel");
		await s.tick();
		await s.tick();

		expect(await s.stageOf(waiting)).toBe("needs_human");
		expect(
			s.comments(waiting).filter((line) => line.includes("was cancelled")),
		).toHaveLength(1);
	});
});

describe("planner: repeats, races and restarts", () => {
	// The core lets a second call preempt the running effect, so both clicks are accepted; the effect is replay-safe.
	it("approving twice at once creates the tasks and the note once", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf(CHAIN));
		const epic = await s.goal("Goal");
		const both = await Promise.all([
			s.act(epic, "approvePlanStart"),
			s.act(epic, "approvePlanStart"),
		]);

		expect(both.every((result) => result.ok)).toBe(true);
		expect(s.children(epic)).toHaveLength(3);
		expect(s.v.store.autostartTasks().length).toBeLessThanOrEqual(3);
		expect(
			s.comments(epic).filter((line) => line.includes("Plan approved")),
		).toHaveLength(1);
		expect(await s.stageOf(epic)).toBe("epic");
	});

	it("approving again after the first approval is refused", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf(CHAIN));
		const epic = await s.goal("Goal");

		expect((await s.act(epic, "approvePlan")).ok).toBe(true);

		const again = await s.act(epic, "approvePlanStart");

		expect(again.ok).toBe(false);
		expect(!again.ok && again.reason).toContain("not allowed in epic");
		expect(s.children(epic)).toHaveLength(3);
	});

	it("a crash in the middle of approval leaves no duplicate tasks after the replay", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf(DIAMOND));
		const epic = await s.goal("Goal");

		s.sim.crashAt = "plan: create tasks";
		await s.act(epic, "approvePlanStart");
		expect(s.sim.crashes).toBe(1);
		expect(s.children(epic)).toHaveLength(4);
		expect(await s.stageOf(epic)).toBe("plan_review");

		await s.settle();

		expect(s.children(epic)).toHaveLength(4);
		expect(await s.stageOf(epic)).toBe("epic");

		const d = task(s, "d");

		expect(s.v.store.blockersOf(d.id).map((blocker) => blocker.title)).toEqual([
			"Task b",
			"Task c",
		]);

		for (const child of s.children(epic)) {
			expect(
				s
					.comments(child)
					.filter((line) => line.includes("Created from the plan")),
			).toHaveLength(1);
		}
	});

	it("a crash after the planner was attached does not start a second planner", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [] }));
		s.sim.crashAt = "planner: attach";
		const epic = await s.goal("Goal");

		await s.settle();

		expect(s.sim.crashes).toBe(1);
		expect(s.fake.spawned).toHaveLength(1);
		expect(await s.stageOf(epic)).toBe("plan_review");
	});

	it("a restart mid-chain loses no start and makes no duplicate", async () => {
		const s = setup();

		await startedAll(s, CHAIN);
		const [a, b, c] = ["a", "b", "c"].map((ref) => task(s, ref));

		if (!a || !b || !c) {
			throw new Error("tasks missing");
		}

		// A finished while the engine was down: nothing ran in between.
		await s.finish(a);
		s.restart();

		await s.tick();
		const counter = async () =>
			(
				await s.v.engine.core.getTask(
					s.v.store.getCoreTask(b.id)?.coreTaskId ?? "",
				)
			)?.counter;
		const started = await counter();

		expect(await s.stageOf(b)).toBe("claiming");

		await s.tick();
		s.restart();
		await s.tick();

		expect(await counter()).toBe(started);
		expect(await s.stageOf(c)).toBe("backlog");
		expect(
			s.comments(b).filter((line) => line.includes("the task has started")),
		).toHaveLength(1);
		expect(s.sim.ran.filter((run) => run === "start@backlog")).toHaveLength(2);

		await s.finish(b);
		s.restart();
		await s.tick();
		expect(await s.stageOf(c)).toBe("claiming");
	});

	it("a manual start of a task that was marked to start by itself does not start it twice", async () => {
		const s = setup();

		await startedAll(s, { a: [], b: ["a"] });
		const [a, b] = ["a", "b"].map((ref) => task(s, ref));

		if (!a || !b) {
			throw new Error("tasks missing");
		}

		await s.finish(a);
		await s.v.store.setAutostart(b.id, true);
		await s.tick();
		const starts = s.sim.ran.filter((run) => run === "start@backlog").length;

		await s.tick();

		expect(await s.stageOf(b)).toBe("claiming");
		expect(s.sim.ran.filter((run) => run === "start@backlog")).toHaveLength(
			starts,
		);
		expect(s.v.store.autostartTasks()).toHaveLength(0);
	});

	it("the same stage change seen twice starts a dependent once", async () => {
		const s = setup();

		await startedAll(s, { a: [], b: ["a"] });
		await s.finish(task(s, "a"));
		await Promise.all([s.tick(), s.tick()]);

		expect(await s.stageOf(task(s, "b"))).toBe("claiming");
		expect(s.sim.ran.filter((run) => run === "start@backlog")).toHaveLength(2);
	});
});

describe("planner: the board entry", () => {
	it("starts a goal from the board's RPC and refuses the all-projects tracker", async () => {
		const s = setup();

		s.sim.agent = handsOver(planOf({ a: [] }));

		expect(() => s.board.planCreate({ tracker: "all", goal: "Goal" })).toThrow(
			"pick a specific project",
		);
		expect(s.v.store.listTasks()).toHaveLength(0);

		const { key } = await s.board.planCreate({
			tracker: s.project.id,
			goal: "Goal from the board",
			notes: "keep it small",
		});

		await s.settle();

		const view = await s.board.planGet({ key });

		expect(view).toMatchObject({
			status: "review",
			goal: "Goal from the board",
			notes: "keep it small",
			editable: true,
			model: "claude-code/claude-opus-5-5",
		});
		expect(view?.tasks).toHaveLength(1);
		expect(await s.board.planGet({ key: s.v.addTask("plain").key })).toBeNull();
	});
});
