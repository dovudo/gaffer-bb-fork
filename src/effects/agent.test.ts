import type { Effect } from "gaffer";
import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeSettings } from "../../test/fakes/ports.js";
import { type BoardData, EffectName, StageName } from "../flow/index.js";
import { CommentKind, LiveStatus, REFERENCE_PRESET } from "../store/index.js";
import { buildEffect } from "./build.js";
import { investigateEffect } from "./investigate.js";
import type { Ports } from "./ports.js";
import { rebuildEffect } from "./rebuild.js";
import { retryEffect } from "./retry.js";
import { reworkEffect } from "./rework.js";
import { stopTaskThreads } from "./stop-threads.js";

// Today's agent routes.
const agentRoutes = (
	ports: Ports,
): Partial<Record<EffectName, Effect<BoardData>>> => ({
	[EffectName.Build]: buildEffect(ports, { finished: StageName.Verifying }),
	[EffectName.Rework]: reworkEffect(ports, { stage: StageName.Building }),
	[EffectName.Rebuild]: rebuildEffect(ports, { stage: StageName.Building }),
	[EffectName.Retry]: retryEffect(ports, { stage: StageName.Claiming }),
	[EffectName.Investigate]: investigateEffect(ports, {}),
});

const dataOf = (taskId: string, extra: Partial<BoardData> = {}): BoardData => ({
	taskId,
	worktreePath: "/work/abc-1",
	branch: "abc-1",
	...extra,
});

const run = async (
	setup: ReturnType<typeof fakeAgentPorts>,
	name: EffectName,
	extra: Partial<BoardData> = {},
) => {
	const data = dataOf(setup.task.id, extra);
	const result = await agentRoutes(setup.ports)[name]?.run(fakeContext(data));

	return { goto: result?.goto, data: result?.data?.(data) };
};

const notSet = () => {
	throw new Error("settings of project ABC are not set");
};

describe("build", () => {
	it("reaches no agent when settings cannot be read, even with a live thread", async () => {
		const setup = fakeAgentPorts();
		const get = vi.spyOn(setup.ports.agents, "get");
		setup.ports.settings = notSet;

		const result = await run(setup, EffectName.Build, { threadId: "thread-1" });

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toBe(
			"build: settings of project ABC are not set",
		);
		expect(get).not.toHaveBeenCalled();
		expect(setup.sent).toHaveLength(0);
		expect(setup.spawned).toHaveLength(0);
	});

	it("parks the task when its project has no preset, naming the project", async () => {
		const setup = fakeAgentPorts();
		setup.ports.settings = () => ({ ...fakeSettings, presetName: null });

		const result = await run(setup, EffectName.Build);

		expect(result.data?.reason).toBe(
			"build: could not spawn the agent: no preset set for project ABC: run bb gaffer-bb settings set --project ABC --preset <name>",
		);
		expect(setup.spawned).toHaveLength(0);
	});

	it("spawns once in the worktree and attaches the thread", async () => {
		const setup = fakeAgentPorts();

		const result = await run(setup, EffectName.Build);

		expect(setup.spawned).toHaveLength(1);
		expect(setup.spawned[0]).toMatchObject({
			projectId: "bb-project-1",
			worktreePath: "/work/abc-1",
			hostId: "host-1",
		});
		expect(setup.spawned[0]?.prompt).toContain("ABC-1 · Add sum");
		expect(result.data?.threadId).toBe("thread-1");
		expect(setup.store.listTaskThreads(setup.task.id)).toHaveLength(1);
	});

	it("steers the live thread with the reason on re-entry", async () => {
		const setup = fakeAgentPorts();
		await run(setup, EffectName.Build);

		const again = await run(setup, EffectName.Build, {
			threadId: "thread-1",
			reason: "tests failed",
		});

		expect(setup.spawned).toHaveLength(1);
		expect(setup.sent).toHaveLength(1);
		expect(setup.sent[0]?.text).toContain("tests failed");
		expect(again.data?.reason).toBeNull();
	});

	it("replays without a second spawn or comment", async () => {
		const setup = fakeAgentPorts();
		const context = fakeContext(dataOf(setup.task.id));
		const effect = agentRoutes(setup.ports)[EffectName.Build];

		await effect?.run(context);
		await effect?.run(context.rerun());

		expect(setup.spawned).toHaveLength(1);
		expect(setup.comments).toEqual(["Gaffer: dispatched to haiku-demo"]);
	});

	it("goes to verify at once when the agent is already idle", async () => {
		const setup = fakeAgentPorts();
		const spawn = setup.ports.agents.spawn;
		setup.ports.agents.spawn = async (input) => {
			const threadId = await spawn(input);
			setup.infos.set(threadId, { status: "idle", deleted: false });

			return threadId;
		};

		const result = await run(setup, EffectName.Build);

		expect(result.goto).toBe(StageName.Verifying);
		expect(result.data?.threadId).toBe("thread-1");
	});

	it("stops the thread and parks the task when attach fails", async () => {
		const setup = fakeAgentPorts();
		setup.ports.store.attachThread = () => {
			throw new Error("db locked");
		};

		const result = await run(setup, EffectName.Build);

		expect(setup.stopped).toEqual(["thread-1"]);
		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toContain("db locked");
	});

	it("spawns again when the old thread is gone", async () => {
		const setup = fakeAgentPorts();

		await run(setup, EffectName.Build, { threadId: "thread-missing" });

		expect(setup.spawned).toHaveLength(1);
	});

	it("parks the task when the preset is missing", async () => {
		const setup = fakeAgentPorts();
		setup.store.deletePreset("haiku-demo");

		const result = await run(setup, EffectName.Build);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.reason).toContain("preset");
	});

	it("parks the task without a worktree", async () => {
		const setup = fakeAgentPorts();

		const result = await agentRoutes(setup.ports)[EffectName.Build]?.run(
			fakeContext({ taskId: setup.task.id, worktreePath: "/work/abc-1" }),
		);

		expect(result?.goto).toBe(StageName.NeedsHuman);
		expect(setup.spawned).toHaveLength(0);
	});
});

describe("rework and rebuild", () => {
	it("rework asks for the latest user comment", async () => {
		const setup = fakeAgentPorts();
		setup.store.addComment({
			taskId: setup.task.id,
			kind: CommentKind.User,
			authorName: "me",
			body: "use const",
		});

		const result = await run(setup, EffectName.Rework);

		expect(result).toEqual({
			goto: StageName.Building,
			data: expect.objectContaining({ reason: "changes requested: use const" }),
		});
	});

	it("rebuild keeps the context and resets attempts", async () => {
		const setup = fakeAgentPorts();

		const result = await run(setup, EffectName.Rebuild, {
			reason: "boom",
			attempts: 2,
		});

		expect(result.goto).toBe(StageName.Building);
		expect(result.data).toMatchObject({
			reason: "rebuild with context: boom",
			attempts: 0,
		});
	});
});

describe("retry", () => {
	it("removes the worktree and clears the build state", async () => {
		const setup = fakeAgentPorts();

		const result = await run(setup, EffectName.Retry, {
			threadId: "thread-1",
			reason: "x",
			attempts: 2,
		});

		expect(setup.git.removeWorktree).toHaveBeenCalledWith(
			"/repo",
			"/work/abc-1",
			expect.anything(),
		);
		expect(result.goto).toBe(StageName.Claiming);
		expect(result.data).toEqual({
			taskId: setup.task.id,
			worktreePath: "/work/abc-1",
			branch: "abc-1",
			reason: null,
			review: null,
			attempts: 0,
			aiReviewRound: null,
		});
	});
});

describe("retry cleanup", () => {
	it("stops threads first and falls back to the linked project's path", async () => {
		const setup = fakeAgentPorts();
		const stop = vi.fn(async () => {});
		setup.ports.threads.stopTaskThreads = stop;

		await run(setup, EffectName.Retry);

		expect(stop).toHaveBeenCalledWith(setup.task.id);
		expect(setup.git.removeWorktree).toHaveBeenCalledWith(
			"/repo",
			"/work/abc-1",
			expect.anything(),
		);
	});

	it("removes the worktree from the claimed repo without reading settings", async () => {
		const setup = fakeAgentPorts();
		const settings = vi.fn(setup.ports.settings);
		setup.ports.settings = settings;

		await run(setup, EffectName.Retry, { repoPath: "/claimed" });

		expect(setup.git.removeWorktree).toHaveBeenCalledWith(
			"/claimed",
			"/work/abc-1",
			expect.anything(),
		);
		expect(settings).not.toHaveBeenCalled();
	});

	it("notes that there is no repository to remove the worktree from", async () => {
		const setup = fakeAgentPorts();
		setup.ports.projects.locate = async () => ({
			key: "ABC-1",
			prefix: "ABC",
			repoPath: null,
		});

		const result = await run(setup, EffectName.Retry);

		expect(result.goto).toBe(StageName.Claiming);
		expect(setup.git.removeWorktree).not.toHaveBeenCalled();
		expect(setup.comments[0]).toContain(
			"worktree remove failed: no repository",
		);
	});

	it("notes a failed removal and still starts over", async () => {
		const setup = fakeAgentPorts();
		vi.mocked(setup.git.removeWorktree).mockResolvedValue(false);

		const result = await run(setup, EffectName.Retry);

		expect(result.goto).toBe(StageName.Claiming);
		expect(setup.comments[0]).toContain("worktree remove failed");
	});
});

describe("investigate", () => {
	it("spawns a read-only investigator and stays in the stage", async () => {
		const setup = fakeAgentPorts();

		const result = await run(setup, EffectName.Investigate, {
			reason: "stuck",
		});

		expect(result.goto).toBeUndefined();
		expect(setup.spawned[0]?.model).toBe("claude-opus-5-5");
		expect(setup.spawned[0]?.prompt).toContain("Do not change files");
		expect(setup.store.listTaskThreads(setup.task.id)).toHaveLength(1);
	});

	it("does not hand the project runbook to the investigator; the builder gets it", async () => {
		const setup = fakeAgentPorts();

		setup.ports.settings = () => ({ ...fakeSettings, runbook: "Run make dev" });
		await run(setup, EffectName.Investigate, { reason: "stuck" });
		await run(setup, EffectName.Build);

		expect(setup.spawned[0]?.prompt).not.toContain("Project runbook");
		expect(setup.spawned[1]?.prompt).toContain(
			"## Project runbook\n\nRun make dev",
		);
	});

	it("says why when settings cannot be read", async () => {
		const setup = fakeAgentPorts();
		setup.ports.settings = notSet;

		const result = await run(setup, EffectName.Investigate);

		expect(result.goto).toBeUndefined();
		expect(setup.spawned).toHaveLength(0);
		expect(setup.comments).toEqual([
			"Gaffer: investigate: settings of project ABC are not set",
		]);
	});

	it("reports a failed spawn as a comment", async () => {
		const setup = fakeAgentPorts();
		setup.store.deletePreset("haiku-demo");

		await run(setup, EffectName.Investigate);

		expect(setup.comments[0]).toContain("investigate:");
	});
});

describe("stopTaskThreads", () => {
	it("stops only the running attached threads", async () => {
		const setup = fakeAgentPorts();
		const attach = (threadId: string, liveStatus: LiveStatus) =>
			setup.store.attachThread({
				taskId: setup.task.id,
				threadId,
				presetName: "haiku-demo",
				title: "t",
				liveStatus,
			});

		attach("thr-working", LiveStatus.Working);
		attach("thr-idle", LiveStatus.Idle);
		attach("thr-done", LiveStatus.Completed);

		await stopTaskThreads(setup.ports).stopTaskThreads(setup.task.id);

		expect(setup.stopped).toEqual(["thr-working"]);
	});

	it("never stops a reference thread, even one marked running", async () => {
		const setup = fakeAgentPorts();
		const attach = (threadId: string, presetName: string) =>
			setup.store.attachThread({
				taskId: setup.task.id,
				threadId,
				presetName,
				title: "t",
				liveStatus: LiveStatus.Working,
			});

		attach("thr-builder", "haiku-demo");
		attach("thr-user-session", REFERENCE_PRESET);

		await stopTaskThreads(setup.ports).stopTaskThreads(setup.task.id);

		expect(setup.stopped).toEqual(["thr-builder"]);
	});
});

describe("AI review rounds start over with a new cycle", () => {
	it.each([
		["rework", EffectName.Rework],
		["rebuild", EffectName.Rebuild],
		["retry", EffectName.Retry],
	])("%s clears the round counter", async (_name, effect) => {
		const setup = fakeAgentPorts();
		const result = await run(setup, effect, { aiReviewRound: 2 });

		expect(result.data?.aiReviewRound).toBeNull();
	});
});

describe("agent params", () => {
	const context = (setup: ReturnType<typeof fakeAgentPorts>) =>
		fakeContext(dataOf(setup.task.id, { reason: "boom" }));

	it("build goes to the given stage when the agent is already idle", async () => {
		const setup = fakeAgentPorts();
		const spawn = setup.ports.agents.spawn;
		setup.ports.agents.spawn = async (input) => {
			const threadId = await spawn(input);
			setup.infos.set(threadId, { status: "idle", deleted: false });

			return threadId;
		};

		const effect = buildEffect(setup.ports, { finished: "qa" });

		expect((await effect.run(context(setup))).goto).toBe("qa");
	});

	it.each([
		["rework", reworkEffect],
		["rebuild", rebuildEffect],
		["retry", retryEffect],
	])("%s goes to the given stage", async (_name, factory) => {
		const setup = fakeAgentPorts();
		const effect = factory(setup.ports, { stage: "custom" });

		expect((await effect.run(context(setup))).goto).toBe("custom");
	});
});
