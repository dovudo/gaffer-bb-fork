import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import type { Settings } from "../settings/index.js";
import { claimEffect } from "./claim.js";
import type { Ports } from "./ports.js";

// Today's routes.
const claim = (ports: Ports) =>
	claimEffect(ports, { next: StageName.Building });

const data = { taskId: "t1" };

const withSettings = (patch: Partial<Settings>) => () => ({
	...fakeSettings,
	...patch,
});

describe("claim", () => {
	it("starts fresh: no old thread, no used attempts", async () => {
		const result = await claim(fakePorts()).run(fakeContext(data));
		const next = result.data?.({ taskId: "t1", threadId: "old", attempts: 2 });

		expect(next?.attempts).toBe(0);
		expect(next).not.toHaveProperty("threadId");
	});

	it("makes the worktree and goes to building", async () => {
		const git = fakeGit();
		const ports = fakePorts({ git });

		const result = await claim(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.Building);
		expect(git.ensureWorktree).toHaveBeenCalledWith(
			"/repo",
			"/wt/ABC-1",
			"gaffer/abc-1",
			"main",
			expect.anything(),
		);
		expect(result.data?.({ taskId: "t1" })).toEqual({
			taskId: "t1",
			repoPath: "/repo",
			worktreePath: "/wt/ABC-1",
			branch: "gaffer/abc-1",
			baseSha: "abc1234567",
			attempts: 0,
			aiReviewRound: null,
			reason: null,
		});
		expect(ports.comment).toHaveBeenCalledWith(
			"t1",
			expect.stringContaining("created worktree"),
		);
	});

	it("falls back to the settings repo path", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			projects: {
				locate: async () => ({ key: "X-2", prefix: "X", repoPath: null }),
			},
		});

		await claim(ports).run(fakeContext(data));

		expect(git.revParse).toHaveBeenCalledWith(
			"main",
			"/fallback",
			expect.anything(),
		);
	});

	it("parks a task whose project has no repository, naming the project", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: withSettings({ repoPath: null }),
			projects: {
				locate: async () => ({ key: "X-2", prefix: "X", repoPath: null }),
			},
		});

		const result = await claim(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"claim failed: project X has no repository: set a source path on its linked bb project or run bb gaffer-bb settings set --project X --repo-path <path>",
		);
		expect(git.ensureWorktree).not.toHaveBeenCalled();
	});

	it("parks the task before any git call when settings cannot be read", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: () => {
				throw new Error("settings of project ABC are not set");
			},
		});

		const result = await claim(ports).run(fakeContext(data));

		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			"claim failed: settings of project ABC are not set",
		);
		expect(git.ensureWorktree).not.toHaveBeenCalled();
	});

	it("uses the project's base and worktree root", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: withSettings({ base: "dev", worktreeRoot: "/other" }),
		});

		await claim(ports).run(fakeContext(data));

		expect(git.ensureWorktree).toHaveBeenCalledWith(
			"/repo",
			"/other/ABC-1",
			"gaffer/abc-1",
			"dev",
			expect.anything(),
		);
	});

	it("runs the install command in the worktree", async () => {
		const git = fakeGit();
		const ports = fakePorts({
			git,
			settings: withSettings({ install: "npm ci" }),
		});

		await claim(ports).run(fakeContext(data));

		expect(git.run).toHaveBeenCalledWith(
			"npm ci",
			"/wt/ABC-1",
			expect.anything(),
		);
	});

	it.each([
		[
			"install",
			{
				run: vi.fn(async () => ({
					ok: false,
					code: 1,
					stdout: "",
					output: "no network",
				})),
			},
			"install failed: no network",
		],
		[
			"worktree",
			{
				ensureWorktree: vi.fn(async () => {
					throw new Error("bad base");
				}),
			},
			"bad base",
		],
	])("parks the task when %s fails", async (_name, overrides, message) => {
		const ports = fakePorts({
			git: fakeGit(overrides),
			settings: withSettings({ install: "npm ci" }),
		});

		const result = await claim(ports).run(fakeContext(data));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: "t1" }).reason).toBe(
			`claim failed: ${message}`,
		);
	});
});

describe("claim params", () => {
	it("goes to the stage given as next", async () => {
		const effect = claimEffect(fakePorts(), { next: "custom" });

		expect((await effect.run(fakeContext(data))).goto).toBe("custom");
	});
});
