import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeGit } from "../../test/fakes/git.js";
import { fakePorts } from "../../test/fakes/ports.js";
import { StageName } from "../flow/index.js";
import { openStore } from "../store/test-db.js";
import { mergeEffect } from "./merge.js";

// A merged task keeps the files it changed; a later conflict in its goal names it (ADR 0078).
const world = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "TP", name: "TP" });
	const goal = store.createTask({ projectId: project.id, title: "goal" });
	const child = (title: string) =>
		store.createTask({ projectId: project.id, title, parentTaskId: goal.id });

	return { store, earlier: child("runner"), later: child("fixtures") };
};

const data = (taskId: string) => ({
	taskId,
	repoPath: "/repo",
	worktreePath: "/wt",
	branch: "gaffer/tp",
});
const merge = mergeEffect;
const done = { done: StageName.Done, reverify: StageName.Verifying };

describe("the files a task changed", () => {
	it("are recorded when it merges", async () => {
		const { store, earlier } = world();
		const headOf = vi
			.fn()
			.mockResolvedValueOnce("base0000")
			.mockResolvedValueOnce("merged11");
		const numstat = vi.fn(async () => [
			{ path: "scripts/mail-driver-eval-runner.ts", added: 3, deleted: 1 },
		]);
		const ports = fakePorts({ git: fakeGit({ headOf, numstat }), store });

		await merge(ports, done).run(fakeContext(data(earlier.id)));

		expect(numstat).toHaveBeenCalledWith(
			"/repo",
			"base0000",
			"merged11",
			expect.anything(),
		);
		expect(store.changedFilesOf(earlier.id)).toEqual([
			"scripts/mail-driver-eval-runner.ts",
		]);
	});

	it("name the earlier task of the goal in a later task's conflict", async () => {
		const { store, earlier, later } = world();
		const rebaseOnto = vi.fn(async () => ({
			ok: false as const,
			conflicts: ["scripts/mail-driver-eval-runner.ts"],
			output: "",
		}));
		const ports = fakePorts({ git: fakeGit({ rebaseOnto }), store });

		store.setChangedFiles(earlier.id, ["scripts/mail-driver-eval-runner.ts"]);

		const result = await merge(ports, done).run(fakeContext(data(later.id)));

		expect(result.data?.(data(later.id))).toMatchObject({
			reason: `merge conflict in: scripts/mail-driver-eval-runner.ts (changed by ${earlier.key} of the same goal)`,
		});
	});
});
