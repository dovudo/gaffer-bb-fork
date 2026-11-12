import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type IntakeWorld,
	intakeWorld,
	type WorldOptions,
} from "../../test/fakes/intake-world.js";
import { CheckKind, Priority, readContract } from "../contract/index.js";
import { Stage } from "../store/index.js";
import { briefInput, questionInput } from "./fixtures.js";
import { askQuestion, proposeBrief } from "./tools.js";
import { BriefSize, IntakeStatus } from "./types.js";

const TEXT = "Send a daily report to the team";

const started = async (options?: WorldOptions) => {
	const w = intakeWorld(options);
	const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

	await w.service.idle();

	return { w, id };
};

// The model hands over a brief: the tool the thread calls.
const proposed = async (options?: WorldOptions) => {
	const { w, id } = await started(options);
	const result = proposeBrief(w.store, "thread-1", briefInput());

	expect(result.ok).toBe(true);

	return { w, id };
};

const statusOf = (w: IntakeWorld, id: string) =>
	w.store.getIntakeSession(id)?.status;

describe("start", () => {
	it("refuses at once, with the way out, when the linked bb project no longer exists; no session is left", async () => {
		const w = intakeWorld();

		w.state.fail.sourcePath = "HTTP 404: Project not found";

		await expect(
			w.service.start({ tracker: w.project.id, text: TEXT }),
		).rejects.toThrow(
			/the bb project linked to ABC \(bb-1\) no longer exists in bb.*project link --project ABC/s,
		);
		expect(w.store.listIntakeSessions()).toEqual([]);
	});

	it("refuses an archived project, naming the way back; no session is left, and a restored project starts", async () => {
		const w = intakeWorld();

		w.store.setArchivedAt(w.project.id, "now");

		await expect(
			w.service.start({ tracker: w.project.id, text: TEXT }),
		).rejects.toThrow(/project ABC is archived.*project unarchive ABC/s);
		expect(w.store.listIntakeSessions()).toEqual([]);

		w.store.setArchivedAt(w.project.id, null);

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await w.service.idle();
		expect(w.store.getIntakeSession(id)).toBeDefined();
	});

	it("does not mistake a bb outage for a deleted project: the interview starts and may fail later", async () => {
		const w = intakeWorld();

		w.state.fail.sourcePath = "connect ECONNREFUSED";

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await w.service.idle();
		expect(w.store.getIntakeSession(id)).toBeDefined();
	});

	it("starts an interviewer thread in a private clone, on the project's machine, with the intake role", async () => {
		const { w, id } = await started();
		const row = w.store.getIntakeSession(id);

		expect(row).toMatchObject({
			status: IntakeStatus.Interviewing,
			threadId: "thread-1",
			model: "claude-code/claude-opus-5-5",
		});
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.fake.spawned[0]).toMatchObject({
			projectId: "bb-1",
			worktreePath: "/wt/int_i1.plan",
			metadata: { gafferRole: "intake", gafferIntake: id },
		});
		expect(w.fake.spawned[0]?.prompt).toContain(TEXT);
		expect(w.fake.spawned[0]?.prompt).toContain("gaffer_intake_ask");
		expect(w.git.exec).toHaveBeenCalledWith(
			"env",
			expect.arrayContaining(["clone", "/repo"]),
			"/",
			expect.anything(),
		);
		expect(w.tasks).toHaveLength(0);
	});

	it("works in the project's own directory when it has no repository, and never deletes it", async () => {
		const { w, id } = await started({ repoPath: null });

		expect(w.fake.spawned[0]?.worktreePath).toBe("/wt");
		expect(w.git.exec).not.toHaveBeenCalled();

		await w.service.discard(id);

		expect(w.git.run).not.toHaveBeenCalledWith(
			expect.stringContaining("rm -rf"),
			expect.anything(),
			expect.anything(),
		);
	});

	it.each([
		["no bb project", { bbProjectId: null }, "not linked to a bb project"],
		[
			"no settings",
			{ configured: false },
			"settings of project ABC are not set",
		],
	])(
		"fails with a reason when the project has %s",
		async (_name, options, text) => {
			const { w, id } = await started(options);
			const row = w.store.getIntakeSession(id);

			expect(row?.status).toBe(IntakeStatus.Failed);
			expect(row?.error).toContain(text);
			expect(w.fake.spawned).toHaveLength(0);
		},
	);

	it("fails when no interviewer model is available", async () => {
		const w = intakeWorld();

		w.state.models = [{ provider: "nope", model: "x" }];
		w.fake.catalogs.set("nope", {
			available: false,
			loadError: null,
			models: [],
		});

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await w.service.idle();

		expect(w.store.getIntakeSession(id)?.error).toContain(
			"interviewer unavailable",
		);
	});

	it("fails and removes the clone when the thread cannot be started", async () => {
		const w = intakeWorld();

		w.state.fail.spawn = "HTTP 400";

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await w.service.idle();

		const row = w.store.getIntakeSession(id);

		expect(row).toMatchObject({
			status: IntakeStatus.Failed,
			error: "HTTP 400",
		});
		expect(row?.workspace).toBeNull();
		expect(w.git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_i1.plan'",
			"/",
			expect.anything(),
		);
	});

	it("refuses an empty request and an unknown project before creating anything", async () => {
		const w = intakeWorld();

		await expect(
			w.service.start({ tracker: w.project.id, text: "  " }),
		).rejects.toThrow("describe the task");
		await expect(
			w.service.start({ tracker: "all", text: TEXT }),
		).rejects.toThrow("not found");
		expect(w.store.listIntakeSessions()).toHaveLength(0);
	});
});

describe("state", () => {
	it("shows the question only while the model is not working", async () => {
		const { w, id } = await started();

		askQuestion(w.store, "thread-1", questionInput());

		expect((await w.service.state(id)).waiting).toBe(false);

		w.fake.infos.set("thread-1", { status: "idle", deleted: false });

		const view = await w.service.state(id);

		expect(view.waiting).toBe(true);
		expect(view.question?.options).toHaveLength(2);
		expect(view.asked).toBe(1);
	});

	it("ends an interview whose thread was deleted", async () => {
		const { w, id } = await started();

		w.fake.infos.set("thread-1", { status: "idle", deleted: true });

		expect((await w.service.state(id)).status).toBe(IntakeStatus.Failed);
	});
});

describe("answer", () => {
	it("sends the answer to the thread as a normal message and clears the question", async () => {
		const { w, id } = await started();

		askQuestion(w.store, "thread-1", questionInput());
		await w.service.answer(id, " Slack channel ");

		expect(w.fake.sent).toEqual([
			{ threadId: "thread-1", text: "Slack channel" },
		]);
		expect(w.store.getIntakeSession(id)?.pending).toBeNull();
	});

	it("refuses an empty answer, and an answer once the brief is proposed", async () => {
		const { w, id } = await proposed();

		await expect(w.service.answer(id, "hi")).rejects.toThrow("proposed");

		const other = await started();

		await expect(other.w.service.answer(other.id, " ")).rejects.toThrow(
			"empty",
		);
		expect(w.fake.sent).toHaveLength(0);
	});
});

describe("revise", () => {
	it("returns to the interview with the comment and keeps the last brief", async () => {
		const { w, id } = await proposed();

		await w.service.revise(id, "Add a rollback criterion");

		expect(statusOf(w, id)).toBe(IntakeStatus.Interviewing);
		expect(w.fake.sent[0]?.text).toContain("Add a rollback criterion");
		expect((await w.service.state(id)).brief?.title).toBe(briefInput().title);
		// The model can propose again after the comment.
		expect(proposeBrief(w.store, "thread-1", briefInput()).ok).toBe(true);
	});

	it("goes back to proposed when the comment cannot be delivered", async () => {
		const { w, id } = await proposed();

		w.deps.threads.send = async () => {
			throw new Error("thread archived");
		};

		await expect(w.service.revise(id, "change it")).rejects.toThrow("archived");
		expect(statusOf(w, id)).toBe(IntakeStatus.Proposed);
	});

	it("is only for a brief that waits for the person", async () => {
		const { w, id } = await started();

		await expect(w.service.revise(id, "x")).rejects.toThrow("interviewing");
	});
});

describe("approve: where the work is created", () => {
	const other = (w: IntakeWorld) =>
		w.store.createProject({ prefix: "CODE", name: "Code project" });

	it("refuses a goal for a project whose flow has no planning, names the projects that can, creates nothing", async () => {
		const { w, id } = await proposed();
		const can = other(w);

		w.state.capabilities[w.project.id] = { planning: false, git: true };
		w.state.capabilities[can.id] = { planning: true, git: true };

		await expect(
			w.service.approve(id, { ...briefInput(), size: "goal" }),
		).rejects.toThrow(
			/cannot take this brief: its flow has no planning.*Projects that can: CODE.*"Create in"/s,
		);
		expect(w.goals).toHaveLength(0);
		expect(statusOf(w, id)).toBe(IntakeStatus.Proposed);
	});

	it("refuses a code task for a plain-directory flow", async () => {
		const { w, id } = await proposed();

		w.state.capabilities[w.project.id] = { planning: false, git: false };

		await expect(w.service.approve(id, briefInput())).rejects.toThrow(
			/plain directory without git/,
		);
		expect(w.tasks).toHaveLength(0);
	});

	it("creates the work in the project chosen under Create in, not the interview's", async () => {
		const { w, id } = await proposed();
		const can = other(w);

		w.state.capabilities[w.project.id] = { planning: false, git: false };
		w.state.capabilities[can.id] = { planning: true, git: true };

		const { key } = await w.service.approve(
			id,
			{ ...briefInput(), size: "goal" },
			false,
			can.id,
		);

		expect(w.goals).toMatchObject([{ tracker: can.id }]);
		expect(key).toBe("ABC-99");
		expect(statusOf(w, id)).toBe(IntakeStatus.Approved);
	});

	it("puts a task in the chosen project", async () => {
		const { w, id } = await proposed();
		const can = other(w);
		const { key } = await w.service.approve(id, briefInput(), false, can.id);

		expect(w.tasks).toMatchObject([{ tracker: can.id }]);
		expect(w.store.getTaskByKey(key)?.projectId).toBe(can.id);
	});

	it("refuses an archived or unknown project", async () => {
		const { w, id } = await proposed();
		const gone = other(w);

		w.store.setArchivedAt(gone.id, "now");

		await expect(
			w.service.approve(id, briefInput(), false, gone.id),
		).rejects.toThrow(/is archived/);
		await expect(
			w.service.approve(id, briefInput(), false, "missing"),
		).rejects.toThrow(/not found/);
	});

	it("does not refuse when the project's capabilities are unknown", async () => {
		const { w, id } = await proposed();

		await expect(
			w.service.approve(id, { ...briefInput(), size: "goal" }),
		).resolves.toMatchObject({ size: "goal" });
	});
});

describe("approve", () => {
	it("creates a backlog task with the approved contract and starts nothing", async () => {
		const { w, id } = await proposed();
		const edited = { ...briefInput(), title: "Report to the team" };
		const { key } = await w.service.approve(id, edited);
		const task = w.store.getTaskByKey(key);

		expect(task).toMatchObject({
			title: "Report to the team",
			description: briefInput().description,
			stage: Stage.Backlog,
		});
		expect(
			task && readContract(w.store, task.id)?.criteria.map((c) => c.id),
		).toEqual(["c1", "c2"]);
		expect(w.store.getContractData(task?.id ?? "")?.approvedAt).not.toBeNull();
		expect(w.goals).toHaveLength(0);
		// Only the interview thread ever existed; the task has no thread and no autostart.
		expect(w.fake.spawned).toHaveLength(1);
		expect(w.store.listTaskThreads(task?.id ?? "")).toHaveLength(0);
		expect(w.store.getIntakeSession(id)).toMatchObject({
			status: IntakeStatus.Approved,
			taskKey: key,
			workspace: null,
		});
		expect(w.fake.stopped).toContain("thread-1");
	});

	it("stores what the person edited, not what the model proposed", async () => {
		const { w, id } = await proposed();
		const edited = briefInput();

		edited.contract.criteria = [
			{
				id: "c9",
				text: "Added by the person",
				priority: Priority.Must,
				check: { kind: CheckKind.Inspect, how: "read it" },
			},
		];
		edited.proposedCriteria = [];
		edited.risks = [];

		const { key } = await w.service.approve(id, edited);
		const task = w.store.getTaskByKey(key);

		expect(task && readContract(w.store, task.id)?.criteria[0]?.text).toBe(
			"Added by the person",
		);
		expect((await w.service.state(id)).brief?.contract.criteria[0]?.id).toBe(
			"c9",
		);
	});

	it("refuses an invalid brief with every problem and creates nothing", async () => {
		const { w, id } = await proposed();
		const bad = {
			...briefInput(),
			title: "",
			contract: { ...briefInput().contract, goal: "" },
		};

		await expect(w.service.approve(id, bad)).rejects.toThrow(
			/title[\s\S]*goal/,
		);
		expect(w.tasks).toHaveLength(0);
		expect(statusOf(w, id)).toBe(IntakeStatus.Proposed);
	});

	it("refuses a session that is not waiting for approval, and a second approval", async () => {
		const { w, id } = await started();

		await expect(w.service.approve(id, briefInput())).rejects.toThrow(
			"interviewing",
		);

		const second = await proposed();

		await second.w.service.approve(second.id, briefInput());
		await expect(
			second.w.service.approve(second.id, briefInput()),
		).rejects.toThrow("approved");
		expect(second.w.tasks).toHaveLength(1);
		expect(w.tasks).toHaveLength(0);
	});

	it("creates one task when approval is pressed twice at once", async () => {
		const { w, id } = await proposed();
		const results = await Promise.allSettled([
			w.service.approve(id, briefInput()),
			w.service.approve(id, briefInput()),
		]);

		expect(results.filter((item) => item.status === "fulfilled")).toHaveLength(
			1,
		);
		expect(w.tasks).toHaveLength(1);
	});

	it("reuses the task created before a crash instead of making a second one", async () => {
		const { w, id } = await proposed();
		const first = await w.deps.createTask({
			tracker: w.project.id,
			title: "half done",
			description: "",
		});

		w.store.patchIntakeSession(id, { taskKey: first.key });
		w.tasks.length = 0;

		const { key } = await w.service.approve(id, briefInput());

		expect(key).toBe(first.key);
		expect(w.tasks).toHaveLength(0);
		expect(readContract(w.store, first.id)).toBeDefined();
	});

	it("sends a goal to the planner path with the brief as goal and notes", async () => {
		const { w, id } = await proposed();
		const goal = { ...briefInput(), size: BriefSize.Goal };
		const result = await w.service.approve(id, goal);

		expect(result).toEqual({ key: "ABC-99", size: BriefSize.Goal });
		expect(w.tasks).toHaveLength(0);
		expect(w.goals).toHaveLength(1);
		expect(w.goals[0]).toMatchObject({
			tracker: w.project.id,
			goal: briefInput().contract.goal,
			title: briefInput().title,
		});
		expect(w.goals[0]?.notes).toContain("The report renders without errors");
		expect(w.goals[0]?.notes).toContain(
			"send: the first real send to the team",
		);
		expect(w.goals[0]?.notes).toContain("Changing the report layout");
		expect(statusOf(w, id)).toBe(IntakeStatus.Approved);
	});
});

describe("discard", () => {
	it("stops and deletes the thread and removes the clone", async () => {
		const { w, id } = await started();

		// Making the clone also ran `rm -rf` on a leftover; only the discard's call counts.
		vi.mocked(w.git.run).mockClear();
		await w.service.discard(id);

		expect(statusOf(w, id)).toBe(IntakeStatus.Discarded);
		expect(w.fake.stopped).toEqual(["thread-1"]);
		expect(w.removed).toEqual(["thread-1"]);
		expect(w.git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_i1.plan'",
			"/",
			expect.anything(),
		);
		expect(w.store.getIntakeSession(id)?.workspace).toBeNull();
		expect(w.tasks).toHaveLength(0);
	});

	it("can be repeated, and does not touch an approved session", async () => {
		const { w, id } = await started();

		await w.service.discard(id);
		await w.service.discard(id);
		expect(w.removed).toEqual(["thread-1"]);

		const done = await proposed();

		await done.w.service.approve(done.id, briefInput());
		await expect(done.w.service.discard(done.id)).rejects.toThrow("approved");
	});

	it("still ends the session when bb will not delete the thread", async () => {
		const { w, id } = await started();

		w.state.fail.removeThread = true;
		await w.service.discard(id);

		expect(statusOf(w, id)).toBe(IntakeStatus.Discarded);
		expect(w.warnings.join()).toContain("not deleted");
	});

	it("clears a failed start so the person can try again", async () => {
		const w = intakeWorld();

		w.state.fail.spawn = "HTTP 400";

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await w.service.idle();
		await w.service.discard(id);

		expect(statusOf(w, id)).toBe(IntakeStatus.Discarded);
	});

	it("cleans up a start that finishes after the discard", async () => {
		const w = intakeWorld();
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const spawn = w.deps.threads.spawn;

		w.deps.threads.spawn = async (input) => {
			await gate;

			return spawn(input);
		};

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await new Promise((resolve) => setTimeout(resolve, 0));
		await w.service.discard(id);
		release();
		await w.service.idle();

		expect(statusOf(w, id)).toBe(IntakeStatus.Discarded);
		expect(w.store.getIntakeSession(id)?.threadId).toBeNull();
		expect(w.fake.stopped).toEqual(["thread-1"]);
		expect(w.removed).toEqual(["thread-1"]);
	});
});

describe("sweep after a restart", () => {
	it("fails a session whose start died with the process", async () => {
		const w = intakeWorld();

		w.store.createIntakeSession({
			id: "int_old",
			projectId: w.project.id,
			status: IntakeStatus.Interviewing,
			text: TEXT,
		});
		await w.restart().sweep();

		expect(w.store.getIntakeSession("int_old")).toMatchObject({
			status: IntakeStatus.Failed,
			error: expect.stringContaining("restarted"),
		});
	});

	it("does not fail a session that is starting right now", async () => {
		const w = intakeWorld();
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const spawn = w.deps.threads.spawn;

		w.deps.threads.spawn = async (input) => {
			await gate;

			return spawn(input);
		};

		const { id } = await w.service.start({ tracker: w.project.id, text: TEXT });

		await new Promise((resolve) => setTimeout(resolve, 0));
		await w.service.sweep();
		release();
		await w.service.idle();

		expect(statusOf(w, id)).toBe(IntakeStatus.Interviewing);
		expect(w.store.getIntakeSession(id)?.threadId).toBe("thread-1");
	});

	it("keeps a live interview, fails one whose thread is gone, and removes clones of ended ones", async () => {
		const { w, id } = await started();
		const gone = await w.service.start({
			tracker: w.project.id,
			text: "second",
		});

		await w.service.idle();
		w.fake.infos.set("thread-2", { status: "idle", deleted: true });

		const ended = await w.service.start({
			tracker: w.project.id,
			text: "third",
		});

		await w.service.idle();
		w.store.patchIntakeSession(ended.id, { status: IntakeStatus.Discarded });
		vi.mocked(w.git.run).mockClear();
		await w.restart().sweep();

		expect(statusOf(w, id)).toBe(IntakeStatus.Interviewing);
		expect(statusOf(w, gone.id)).toBe(IntakeStatus.Failed);
		expect(w.store.getIntakeSession(gone.id)?.workspace).toBeNull();
		expect(w.git.run).toHaveBeenCalledWith(
			"rm -rf -- '/wt/int_i3.plan'",
			"/",
			expect.anything(),
		);
		expect(w.store.getIntakeSession(ended.id)?.workspace).toBeNull();
	});

	it("keeps a clone it could not remove for the next sweep", async () => {
		const { w, id } = await started();

		await w.service.discard(id);
		w.store.patchIntakeSession(id, {
			workspace: JSON.stringify({
				root: "/wt",
				directory: "/wt/int_i1.plan",
				clone: true,
			}),
		});
		vi.mocked(w.git.run).mockResolvedValueOnce({
			ok: false,
			code: 1,
			stdout: "",
			output: "away",
		});
		await w.service.sweep();

		expect(w.store.getIntakeSession(id)?.workspace).not.toBeNull();

		await w.service.sweep();

		expect(w.store.getIntakeSession(id)?.workspace).toBeNull();
	});
});

describe("the project runbook", () => {
	const DATE = "2026-11-10";
	const ADDITION =
		"Start the worker with `make worker`; logs in /var/log/worker.log";
	const withRunbook = (runbook: string | null, size = BriefSize.Task) => ({
		...briefInput(),
		size,
		contract: { ...briefInput().contract, runbook },
	});
	const projectRunbook = (w: IntakeWorld) =>
		w.store.getSettings(w.project.id).runbook;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date(`${DATE}T12:00:00Z`));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("is in the interviewer's first message when the project has one, and not when it has none", async () => {
		const plain = await started();

		expect(plain.w.fake.spawned[0]?.prompt).not.toContain("Project runbook");

		const w = intakeWorld();

		w.store.updateSettings(w.project.id, { runbook: "Run make dev" });
		await w.service.start({ tracker: w.project.id, text: TEXT });
		await w.service.idle();

		const second = { w };

		expect(second.w.fake.spawned[0]?.prompt).toContain(
			"## Project runbook\n\nThe owner wrote this",
		);
		expect(second.w.fake.spawned[0]?.prompt).toContain("Run make dev");
	});

	it("is appended under a dated heading when the person accepts a new runbook", async () => {
		const { w, id } = await proposed();

		w.store.updateSettings(w.project.id, { runbook: "Run make dev" });

		const { key } = await w.service.approve(id, withRunbook(ADDITION), true);

		expect(projectRunbook(w)).toBe(
			`Run make dev\n\n## Added by interview ${key} ${DATE}\n\n${ADDITION}`,
		);
	});

	it("becomes the whole runbook of a project that had none, and a goal gets the goal's key", async () => {
		const { w, id } = await proposed();
		const { key } = await w.service.approve(
			id,
			withRunbook(ADDITION, BriefSize.Goal),
			true,
		);

		expect(key).toBe("ABC-99");
		expect(projectRunbook(w)).toBe(
			`## Added by interview ABC-99 ${DATE}\n\n${ADDITION}`,
		);
	});

	it("is not touched without the flag", async () => {
		const { w, id } = await proposed();

		w.store.updateSettings(w.project.id, { runbook: "Run make dev" });
		await w.service.approve(id, withRunbook(ADDITION));

		expect(projectRunbook(w)).toBe("Run make dev");
	});

	it("is not touched with the flag when the brief has no runbook or only blanks", async () => {
		const first = await proposed();

		first.w.store.updateSettings(first.w.project.id, {
			runbook: "Run make dev",
		});
		await first.w.service.approve(first.id, withRunbook(null), true);

		const second = await proposed();

		second.w.store.updateSettings(second.w.project.id, {
			runbook: "Run make dev",
		});
		await second.w.service.approve(second.id, withRunbook("  \n"), true);

		expect(projectRunbook(first.w)).toBe("Run make dev");
		expect(projectRunbook(second.w)).toBe("Run make dev");
	});

	it("is not added again when the project runbook already says it", async () => {
		const { w, id } = await proposed();

		w.store.updateSettings(w.project.id, {
			runbook: `Before\n${ADDITION}\nAfter`,
		});
		await w.service.approve(id, withRunbook(`  ${ADDITION}\n`), true);

		expect(projectRunbook(w)).toBe(`Before\n${ADDITION}\nAfter`);
	});

	it("is added once: a second approval is refused, and a retry after a crash does not duplicate it", async () => {
		const { w, id } = await proposed();
		const brief = withRunbook(ADDITION);

		await w.service.approve(id, brief, true);

		const once = projectRunbook(w);

		await expect(w.service.approve(id, brief, true)).rejects.toThrow(
			"approved",
		);
		expect(projectRunbook(w)).toBe(once);

		// The process died after the runbook was written but before the session was marked approved.
		w.store.patchIntakeSession(id, { status: IntakeStatus.Proposed });
		await w.service.approve(id, brief, true);

		expect(projectRunbook(w)).toBe(once);
		expect(once?.split("Added by interview")).toHaveLength(2);
		expect(w.tasks).toHaveLength(1);
	});

	it("refuses an approval whose addition would not fit, before anything is created", async () => {
		const { w, id } = await proposed();

		w.store.updateSettings(w.project.id, { runbook: "r".repeat(7900) });

		await expect(
			w.service.approve(id, withRunbook(ADDITION), true),
		).rejects.toThrow(/longer than 8000 characters/);
		expect(w.tasks).toHaveLength(0);
		expect(statusOf(w, id)).toBe(IntakeStatus.Proposed);

		// Without the box the same brief is approved and the runbook stays as it was.
		await w.service.approve(id, withRunbook(ADDITION));

		expect(projectRunbook(w)).toHaveLength(7900);
	});
});
