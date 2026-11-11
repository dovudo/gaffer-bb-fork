import { afterEach, describe, expect, it } from "vitest";
import { cliSpec } from "../../src/cli/index.js";
import { draftOf } from "../../src/contract/fixtures.js";
import {
	anchorBlock,
	readContract,
	recordEvaluation,
} from "../../src/contract/index.js";
import { ensureCoreTask } from "../../src/engine/index.js";
import { LiveStatus } from "../../src/store/index.js";
import { runPending } from "../fakes/run-pending.js";
import { liveCore } from "../fakes/versioned-tasks.js";
import { type World, world } from "./autonomy-world.js";
import { createSim, handsOver, planOf, type Sim } from "./planner-harness.js";

const FILE = "/work/contract.json";

let planner: Sim | undefined;
let building: World | undefined;

afterEach(() => {
	planner?.v.reset();
	building?.reset();
	planner = undefined;
	building = undefined;
});

// The CLI over the planner sim's store: the owner's and the builder's way in.
const cliOf = (sim: Sim, files: Record<string, string>) => {
	const spec = cliSpec({
		store: sim.v.store,
		engine: () => sim.v.engine,
		threads: sim.fake.threads,
		readFile: async (path) =>
			files[path] ?? Promise.reject(new Error("ENOENT")),
		changed: () => {},
		engineStatus: () => ({ ready: true, message: null }),
	});

	return async (argv: string[], threadId?: string) => {
		const result = await spec.run(
			[...argv, "--json"],
			threadId === undefined ? {} : { threadId },
		);

		return {
			exitCode: result.exitCode,
			body: JSON.parse(result.stdout ?? "null"),
		};
	};
};

const withTask = () => {
	planner = createSim();
	const task = planner.v.addTask("Daily report");

	return { s: planner, task };
};

describe("contract: owner's storage and RPC", () => {
	it("saves and reads a contract back through the board RPCs", async () => {
		const { s, task } = withTask();

		expect(await s.board.contractGet({ key: task.key })).toBeNull();

		const saved = await s.board.contractSave({
			key: task.key,
			contract: draftOf(),
		});
		const read = await s.board.contractGet({ key: task.key });

		expect(read).toEqual(saved);
		expect(read?.goal).toBe(draftOf().goal);
		expect(read?.criteria.map((item) => [item.id, item.status])).toEqual([
			["c1", "pending"],
			["c2", "pending"],
		]);
		expect(read?.gates).toEqual(draftOf().gates);
		expect(read?.approvedAt).not.toBeNull();
	});

	it("an invalid contract is refused with every problem and nothing is stored", async () => {
		const { s, task } = withTask();
		const [first] = draftOf().criteria;

		await expect(
			s.board.contractSave({
				key: task.key,
				contract: {
					goal: "",
					criteria: [
						{ ...first, check: { kind: "command", how: "" } },
						{ ...first, text: "again" },
					],
				},
			}),
		).rejects.toThrow(
			/goal must not be empty; criteria\.0\.check\.how[^;]*must not be empty; criteria: id "c1" is used more than once/,
		);
		expect(readContract(s.v.store, task.id)).toBeUndefined();
	});

	it("an owner's edit resets only the criteria it edited", async () => {
		const { s, task } = withTask();
		const [first, second] = draftOf().criteria;

		if (!first || !second) {
			throw new Error("fixture");
		}

		await s.board.contractSave({ key: task.key, contract: draftOf() });
		recordEvaluation(s.v.store, task.id, [
			{ id: "c1", status: "passed", evidence: "cron seen" },
			{ id: "c2", status: "failed", evidence: "exit 1" },
		]);

		const after = await s.board.contractSave({
			key: task.key,
			contract: {
				...draftOf(),
				criteria: [first, { ...second, text: "Renders in under 5 s" }],
			},
		});

		expect(
			after.criteria.map((item) => [item.id, item.status, item.evidence]),
		).toEqual([
			["c1", "passed", "cron seen"],
			["c2", "pending", null],
		]);
	});
});

describe("contract: the builder cannot set status or evidence", () => {
	it("neither the RPC nor the CLI accepts them, and a builder thread cannot use the CLI at all", async () => {
		const { s, task } = withTask();
		const sneaky = {
			...draftOf(),
			criteria: draftOf().criteria.map((item) => ({
				...item,
				status: "passed",
				evidence: "I checked, trust me",
			})),
		};
		const cli = cliOf(s, { [FILE]: JSON.stringify(sneaky) });
		const set = ["contract", "set", task.key, "--file", FILE];

		s.v.store.attachThread({
			taskId: task.id,
			threadId: "thr_builder",
			presetName: "p",
			title: "t",
			liveStatus: LiveStatus.Working,
		});

		// A builder thread is refused whatever the file holds.
		expect((await cli(set, "thr_builder")).body.error.code).toBe("owner_only");
		// The owner's call refuses the file because it carries status and evidence.
		const owner = await cli(set);

		expect(owner.body.error.code).toBe("invalid_contract");
		expect(owner.body.error.message).toContain("set by the evaluator");
		await expect(
			s.board.contractSave({ key: task.key, contract: sneaky }),
		).rejects.toThrow("set by the evaluator");
		expect(readContract(s.v.store, task.id)).toBeUndefined();
	});

	it("a clean file from the builder's thread does not touch an evaluated contract either", async () => {
		const { s, task } = withTask();
		const cli = cliOf(s, { [FILE]: JSON.stringify(draftOf()) });

		await s.board.contractSave({ key: task.key, contract: draftOf() });
		recordEvaluation(s.v.store, task.id, [
			{ id: "c1", status: "failed", evidence: "no cron" },
		]);
		s.v.store.attachThread({
			taskId: task.id,
			threadId: "thr_builder",
			presetName: "p",
			title: "t",
			liveStatus: LiveStatus.Working,
		});

		await cli(["contract", "set", task.key, "--file", FILE], "thr_builder");

		expect(readContract(s.v.store, task.id)?.criteria[0]).toMatchObject({
			status: "failed",
			evidence: "no cron",
		});
	});
});

describe("contract: plan approval", () => {
	it("makes a contract of each plan task's acceptance lines and keeps them in the description", async () => {
		planner = createSim();
		const s = planner;

		s.sim.agent = handsOver(planOf({ a: [], b: ["a"] }));
		const epic = await s.goal("Build it");

		await s.act(epic, "approvePlan");

		const children = s.children(epic);

		expect(children).toHaveLength(2);

		for (const child of children) {
			const ref = child.title.replace("Task ", "");
			const value = readContract(s.v.store, child.id);

			expect(value?.goal).toBe(`${child.title}\n\nDo ${ref}`);
			expect(value?.criteria).toEqual([
				{
					id: "c1",
					text: `${ref} works`,
					check: { kind: "inspect", how: `${ref} works` },
					priority: "must",
					status: "pending",
					evidence: null,
				},
			]);
			expect(child.description).toContain(
				`## Acceptance criteria\n- ${ref} works`,
			);
			expect(
				(await s.board.contractGet({ key: child.key }))?.approvedAt,
			).not.toBeNull();
		}

		// The goal itself has none.
		expect(readContract(s.v.store, epic.id)).toBeUndefined();
	});

	it("a crash in the middle of approval and the replay leave one contract per task, owner edits kept", async () => {
		planner = createSim();
		const s = planner;

		s.sim.agent = handsOver(planOf({ a: [], b: [] }));
		const epic = await s.goal("Build it");

		s.sim.crashAt = "plan: create tasks";
		await s.act(epic, "approvePlan");
		expect(s.sim.crashes).toBe(1);

		const [a] = s.children(epic);

		if (!a) {
			throw new Error("task missing");
		}

		// The owner edits a contract between the crash and the replay.
		await s.board.contractSave({
			key: a.key,
			contract: { ...draftOf(), goal: "Edited by the owner" },
		});
		await s.settle();

		expect(s.children(epic)).toHaveLength(2);

		for (const child of s.children(epic)) {
			expect(readContract(s.v.store, child.id)).toBeDefined();
		}

		expect(readContract(s.v.store, a.id)?.goal).toBe("Edited by the owner");
	});
});

// A builder spawned by the build effect, as after a claim; `contract` is saved before it starts.
const buildWith = async (w: World, contract: boolean) => {
	const task = w.addTask("report");

	if (contract) {
		w.store.saveContractData(
			task.id,
			JSON.stringify({
				...draftOf(),
				criteria: draftOf().criteria.map((item) => ({
					...item,
					status: "pending",
					evidence: null,
				})),
			}),
			true,
		);
	}

	const coreTaskId = await ensureCoreTask(w.engine, task.id);
	const core = liveCore(w, coreTaskId);

	core.data = {
		...core.data,
		worktreePath: `/wt/${task.key}`,
		branch: `gaffer/${task.key}`,
		repoPath: "/repo",
	};
	w.fake.enter(coreTaskId, "building");
	await runPending(w, coreTaskId);

	return task;
};

describe("contract: the builder's prompt", () => {
	it("carries the anchor as Definition of done when the task has a contract", async () => {
		building = world();
		const w = building;
		const task = await buildWith(w, true);
		const value = readContract(w.store, task.id);
		const prompt = w.spawned[0]?.prompt ?? "";

		expect(value).toBeDefined();
		expect(prompt).toContain(
			`## Definition of done\n\n${value && anchorBlock(value)}`,
		);
		expect(prompt).toContain("### Out of scope (fixed: do not touch)");
		expect(prompt).toContain("- Changing the report layout");
		expect(prompt).toContain("- send: the first real send to the team");
		// The autonomy rules and the rest are still there.
		expect(prompt).toContain("## Autonomy");
	});

	it("shows the criteria with the statuses the evaluator set", async () => {
		building = world();
		const w = building;
		const task = w.addTask("report");

		w.store.saveContractData(
			task.id,
			JSON.stringify({
				...draftOf(),
				criteria: draftOf().criteria.map((item) => ({
					...item,
					status: "pending",
					evidence: null,
				})),
			}),
			true,
		);
		recordEvaluation(w.store, task.id, [
			{ id: "c1", status: "passed", evidence: "seen" },
		]);

		const coreTaskId = await ensureCoreTask(w.engine, task.id);
		const core = liveCore(w, coreTaskId);

		core.data = {
			...core.data,
			worktreePath: "/wt/x",
			branch: "x",
			repoPath: "/repo",
		};
		w.fake.enter(coreTaskId, "building");
		await runPending(w, coreTaskId);

		expect(w.spawned[0]?.prompt).toContain("- c1 [passed] The report job");
		expect(w.spawned[0]?.prompt).toContain("- c2 [pending] The report renders");
	});

	it("a task without a contract gets no section and no mention of one", async () => {
		building = world();
		const w = building;
		const task = await buildWith(w, false);
		const prompt = w.spawned[0]?.prompt ?? "";

		expect(readContract(w.store, task.id)).toBeUndefined();
		expect(prompt).not.toContain("Definition of done");
		expect(prompt).not.toContain("Out of scope");
		expect(prompt).not.toContain("Criteria");
		expect(prompt).toContain("## Description");
	});
});
