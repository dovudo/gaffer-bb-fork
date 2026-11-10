import { afterEach, describe, expect, it, vi } from "vitest";
import { readContract } from "../../src/contract/index.js";
import { briefInput, questionInput } from "../../src/intake/fixtures.js";
import {
	askQuestion,
	BriefSize,
	INTAKE_ROLE,
	IntakeStatus,
	intakeService,
	proposeBrief,
} from "../../src/intake/index.js";
import { readRecord } from "../../src/plan/index.js";
import { fakeGit } from "../fakes/git.js";
import { createSim, handsOver, planOf, type Sim } from "./planner-harness.js";

let current: Sim | undefined;

afterEach(() => current?.v.reset());

const TEXT = "Send a daily usage report to the team";

// The interview over the planner sim's engine, store and board: task and goal creation are the board's own,
// the threads are the sim's fake bb, the git is the fake one.
const setup = () => {
	const s = createSim();
	const git = fakeGit();
	const removed: string[] = [];
	const state = { ids: 0, spawnError: null as string | null };

	current = s;
	s.v.store.updateSettings(s.project.id, { worktreeRoot: "/wt" });

	const deps = {
		store: s.v.store,
		threads: {
			...s.fake.threads,
			spawn: async (input: Parameters<typeof s.fake.threads.spawn>[0]) => {
				if (state.spawnError) {
					throw new Error(state.spawnError);
				}

				return s.fake.threads.spawn(input);
			},
		},
		removeThread: async (threadId: string) => {
			removed.push(threadId);
		},
		gitFor: () => git,
		sourcePath: async () => "/repo",
		models: async () => [{ provider: "claude-code", model: "claude-opus-5-5" }],
		createTask: async (input: {
			tracker: string;
			title: string;
			description: string;
		}) => {
			const detail = await s.board.create({ ...input, status: "backlog" });
			const task = s.v.store.getTaskByKey(detail.task.key);

			if (!task) {
				throw new Error("task missing");
			}

			return { id: task.id, key: task.key };
		},
		createGoal: (input: {
			tracker: string;
			goal: string;
			notes: string;
			title: string;
		}) => s.board.planCreate(input),
		changed: () => {},
		warn: (message: string) => s.v.warnings.push(message),
		newId: () => {
			state.ids += 1;

			return `s${state.ids}`;
		},
	};
	const service = intakeService(deps);
	const begin = async (text = TEXT) => {
		const { id } = await service.start({ tracker: s.project.id, text });

		await service.idle();

		return id;
	};

	return { s, git, removed, state, deps, service, begin };
};

describe("intake: the full path", () => {
	it("start, question, answer, a refused brief, a fixed brief, approval: a backlog task with its contract", async () => {
		const { s, service, begin, git } = setup();
		const id = await begin();

		// 1. The interviewer thread: intake role, private clone, the person's request in the prompt.
		const first = await service.state(id);

		expect(first).toMatchObject({
			status: IntakeStatus.Interviewing,
			threadId: "thread-1",
			question: null,
			brief: null,
		});
		expect(s.fake.spawned[0]).toMatchObject({
			projectId: "bb-project-1",
			worktreePath: "/wt/int_s1.plan",
			metadata: { gafferRole: INTAKE_ROLE, gafferIntake: id },
		});
		expect(s.fake.spawned[0]?.prompt).toContain(TEXT);

		// 2. The model asks; the card shows once the thread is idle.
		expect(askQuestion(s.v.store, "thread-1", questionInput()).ok).toBe(true);
		s.fake.infos.set("thread-1", { status: "idle", deleted: false });

		const asked = await service.state(id);

		expect(asked.waiting).toBe(true);
		expect(asked.question?.options[0]?.label).toBe("Slack channel");

		// 3. The option click reaches the thread as a normal message and the card goes away.
		await service.answer(id, "Slack channel");
		expect(s.fake.sent).toEqual([
			{ threadId: "thread-1", text: "Slack channel" },
		]);
		expect((await service.state(id)).question).toBeNull();

		// 4. The first brief is refused with the whole list; nothing is stored.
		const bad = {
			...briefInput(),
			title: "",
			contract: { ...briefInput().contract, criteria: [] },
		};
		const refused = proposeBrief(s.v.store, "thread-1", bad);

		expect(refused.ok).toBe(false);
		expect(refused.ok ? "" : refused.error).toContain("title:");
		expect(refused.ok ? "" : refused.error).toContain("contract.criteria:");
		expect((await service.state(id)).brief).toBeNull();

		// 5. The fixed brief is accepted; the window gets it for review.
		expect(proposeBrief(s.v.store, "thread-1", briefInput()).ok).toBe(true);

		const proposed = await service.state(id);

		expect(proposed.status).toBe(IntakeStatus.Proposed);
		expect(proposed.brief?.proposedCriteria).toEqual(["c2"]);

		vi.mocked(git.run).mockClear();

		// 6. The person edits the title and approves: a task in the backlog with an approved contract.
		const { key, size } = await service.approve(id, {
			...briefInput(),
			title: "Daily report (edited)",
		});
		const task = s.v.store.getTaskByKey(key);

		expect(size).toBe(BriefSize.Task);
		expect(task?.title).toBe("Daily report (edited)");
		expect(task && readContract(s.v.store, task.id)?.goal).toBe(
			briefInput().contract.goal,
		);
		expect(
			task && s.v.store.getContractData(task.id)?.approvedAt,
		).not.toBeNull();
		expect(task && (await s.stageOf(task))).toBe("backlog");

		// 7. Nothing started: the engine ran no effect for it, only the interview thread ever existed.
		await s.tick();
		expect(s.sim.ran).toEqual([]);
		expect(s.fake.spawned).toHaveLength(1);
		expect(task && s.v.store.listTaskThreads(task.id)).toEqual([]);

		// 8. The clone is gone and the thread no longer takes tool calls.
		expect(git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_s1.plan'",
			"/",
			expect.anything(),
		);
		expect(askQuestion(s.v.store, "thread-1", questionInput())).toMatchObject({
			ok: false,
			error: "this interview is over (approved)",
		});
		expect(s.v.warnings).toEqual([]);
	});

	it("a goal goes to the planner with the brief as goal and notes, and the plan waits for review", async () => {
		const { s, service, begin } = setup();
		const id = await begin();

		s.sim.agent = handsOver(planOf({ a: [] }));
		proposeBrief(s.v.store, "thread-1", {
			...briefInput(),
			size: BriefSize.Goal,
		});

		const { key, size } = await service.approve(id, {
			...briefInput(),
			size: BriefSize.Goal,
		});

		await s.settle();

		const epic = s.v.store.getTaskByKey(key);

		expect(size).toBe(BriefSize.Goal);
		expect(epic).toBeDefined();

		const record = epic && readRecord(s.v.store, epic.id);

		expect(record?.goal).toBe(briefInput().contract.goal);
		expect(record?.notes).toContain("The report renders without errors");
		expect(record?.status).toBe("review");
		expect(epic && (await s.stageOf(epic))).toBe("plan_review");
		// The goal got no children until a person approves the plan.
		expect(epic && s.children(epic)).toHaveLength(0);
		expect(epic && readContract(s.v.store, epic.id)).toBeUndefined();
	});
});

describe("intake: discard, failure, wrong thread, restart", () => {
	it("discard stops and deletes the thread and the clone and creates nothing", async () => {
		const { s, service, begin, git, removed } = setup();
		const id = await begin();

		// The clone's own creation also runs `rm -rf` on a leftover; only the discard's call counts.
		vi.mocked(git.run).mockClear();
		await service.discard(id);

		expect(s.v.store.getIntakeSession(id)?.status).toBe(IntakeStatus.Discarded);
		expect(s.v.store.getIntakeSession(id)?.workspace).toBeNull();
		expect(s.fake.stopped).toEqual(["thread-1"]);
		expect(removed).toEqual(["thread-1"]);
		expect(git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_s1.plan'",
			"/",
			expect.anything(),
		);
		expect(s.v.store.listTasks()).toHaveLength(0);
	});

	it("a thread that will not start fails the session with the reason; Try again starts a new one, Skip makes a plain task", async () => {
		const { s, service, begin, state } = setup();

		state.spawnError =
			"HTTP 400: Personal project threads must use a personal workspace";

		const failed = await begin();

		expect(await service.state(failed)).toMatchObject({
			status: IntakeStatus.Failed,
			error: expect.stringContaining("HTTP 400"),
			threadId: null,
		});

		// Try again: the dead session goes, the same request starts again.
		await service.discard(failed);
		state.spawnError = null;

		const again = await begin();

		expect((await service.state(again)).status).toBe(IntakeStatus.Interviewing);

		// Skip interview: the board's own create, backlog, no contract.
		const detail = await s.board.create({
			tracker: s.project.id,
			title: "Send a daily usage report",
			status: "backlog",
		});
		const task = s.v.store.getTaskByKey(detail.task.key);

		expect(task && s.v.store.getContractData(task.id)).toBeUndefined();
		expect(task && (await s.stageOf(task))).toBe("backlog");
	});

	it("a tool call from another thread is refused and changes nothing", async () => {
		const { s, service, begin } = setup();
		const id = await begin();

		for (const thread of ["thread-9", "planner-thread"]) {
			expect(askQuestion(s.v.store, thread, questionInput())).toEqual({
				ok: false,
				error: "this thread is not an intake interview",
			});
			expect(proposeBrief(s.v.store, thread, briefInput())).toMatchObject({
				ok: false,
			});
		}

		expect(await service.state(id)).toMatchObject({
			status: IntakeStatus.Interviewing,
			question: null,
			brief: null,
			asked: 0,
		});
	});

	it("an interview survives a restart: the thread keeps its session, the sweep leaves it, the brief can come", async () => {
		const { s, deps, begin } = setup();
		const id = await begin();

		askQuestion(s.v.store, "thread-1", questionInput());

		// A new process: a new service over the same database and the same bb threads.
		const restarted = intakeService(deps);

		await restarted.sweep();

		expect(await restarted.state(id)).toMatchObject({
			status: IntakeStatus.Interviewing,
			threadId: "thread-1",
			asked: 1,
		});
		expect(proposeBrief(s.v.store, "thread-1", briefInput()).ok).toBe(true);

		const { key } = await restarted.approve(id, briefInput());

		expect(s.v.store.getTaskByKey(key)).toBeDefined();
	});

	it("a start that died with the process is failed by the sweep and its clone removed", async () => {
		const { s, deps, git } = setup();

		s.v.store.createIntakeSession({
			id: "int_dead",
			projectId: s.project.id,
			status: IntakeStatus.Interviewing,
			text: TEXT,
		});
		s.v.store.patchIntakeSession("int_dead", {
			workspace: JSON.stringify({
				root: "/wt",
				directory: "/wt/int_dead.plan",
				clone: true,
			}),
		});
		await intakeService(deps).sweep();

		expect(s.v.store.getIntakeSession("int_dead")).toMatchObject({
			status: IntakeStatus.Failed,
			error: expect.stringContaining("restarted"),
			workspace: null,
		});
		expect(git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_dead.plan'",
			"/",
			expect.anything(),
		);
	});

	it("a deleted interview thread ends the session when the window looks", async () => {
		const { s, service, begin } = setup();
		const id = await begin();

		s.fake.infos.set("thread-1", { status: "idle", deleted: true });

		expect((await service.state(id)).status).toBe(IntakeStatus.Failed);
	});
});
