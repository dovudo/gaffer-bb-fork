import { describe, expect, it, vi } from "vitest";
import { effectsOf, KANBAN } from "../../src/blocks/index.js";
import { storeProjects, taskSettings } from "../../src/effects/index.js";
import { type BoardData, EffectName, StageName } from "../../src/flow/index.js";
import { openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeContext } from "../fakes/context.js";
import { fakeGit } from "../fakes/git.js";
import { fakePorts } from "../fakes/ports.js";

// Three projects in one real store: A and B configured differently, C never configured.
const setup = () => {
	const store = openStore();
	const threads = fakeThreads();
	const git = fakeGit();
	const comments: string[] = [];
	const taskOf = (prefix: string) => {
		const project = store.createProject({
			prefix,
			name: prefix,
			bbProjectId: "bb1",
		});

		return {
			project,
			task: store.createTask({ projectId: project.id, title: "t" }),
		};
	};
	const projects = { a: taskOf("A"), b: taskOf("B"), c: taskOf("C") };

	store.updateSettings(projects.a.project.id, {
		base: "dev",
		presetName: "p",
		verify: [{ name: "lint", run: "npm run lint" }],
	});
	store.updateSettings(projects.b.project.id, {
		presetName: "p",
		verify: [{ name: "tests", run: "npm test" }],
	});

	const ports = fakePorts({
		store,
		git,
		agents: threads.threads,
		settings: taskSettings(store),
		projects: storeProjects(store, async () => "/repo"),
		comment: (_taskId, body) => comments.push(body),
	});
	const effects = effectsOf(ports, KANBAN);
	const run = async (name: EffectName, data: BoardData) => {
		const result = await effects[name]?.run(fakeContext(data));

		return { goto: result?.goto, data: result?.data?.(data) };
	};

	return { git, threads, comments, projects, run };
};

const claimed = (taskId: string): BoardData => ({
	taskId,
	repoPath: "/repo",
	worktreePath: "/wt",
	branch: "gaffer/x-1",
	threadId: "thread-1",
});

describe("settings per project", () => {
	it("claims, verifies and merges each project with its own settings", async () => {
		const { git, projects, run } = setup();

		await run(EffectName.Claim, { taskId: projects.a.task.id });
		await run(EffectName.Verify, claimed(projects.a.task.id));

		expect(git.ensureWorktree).toHaveBeenCalledWith(
			"/repo",
			expect.stringMatching(/A-1$/),
			"gaffer/a-1",
			"dev",
			expect.anything(),
		);
		expect(vi.mocked(git.run).mock.calls.map(([command]) => command)).toEqual([
			"npm run lint",
		]);

		vi.mocked(git.run).mockClear();
		const merged = await run(EffectName.Merge, claimed(projects.b.task.id));

		expect(vi.mocked(git.run).mock.calls.map(([command]) => command)).toEqual([
			"npm test",
		]);
		expect(git.rebaseOnto).toHaveBeenCalledWith(
			"/wt",
			"main",
			expect.anything(),
		);
		expect(merged.data).toMatchObject({ mergedBranch: "main" });
	});

	it("parks every effect of an unconfigured project before any git, check or agent call", async () => {
		const { git, threads, projects, run } = setup();
		const taskId = projects.c.task.id;
		const get = vi.spyOn(threads.threads, "get");
		const results = [
			await run(EffectName.Claim, { taskId }),
			await run(EffectName.Build, claimed(taskId)),
			await run(EffectName.Verify, claimed(taskId)),
			await run(EffectName.Merge, claimed(taskId)),
		];

		for (const result of results) {
			expect(result.goto).toBe(StageName.NeedsHuman);
			expect(result.data?.reason).toContain(
				"settings of project C are not set: run bb gaffer-bb settings set --project C",
			);
			expect(result.data?.review).toBeUndefined();
		}

		for (const call of Object.values(git)) {
			expect(call).not.toHaveBeenCalled();
		}

		expect(get).not.toHaveBeenCalled();
		expect(threads.spawned).toHaveLength(0);
	});
});
