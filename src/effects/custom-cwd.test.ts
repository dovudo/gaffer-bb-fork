import { describe, expect, it, vi } from "vitest";
import { fakeContext } from "../../test/fakes/context.js";
import { customPorts } from "../../test/fakes/custom-ports.js";
import { fakePorts, fakeSettings } from "../../test/fakes/ports.js";
import type { BoardData } from "../flow/index.js";
import { customCwd } from "./custom-cwd.js";
import type { Ports } from "./ports.js";

const located = (repoPath: string | null) => ({
	locate: vi.fn(async () => ({ key: "ABC-1", prefix: "ABC", repoPath })),
});

const read = (ports: Ports, data: BoardData) =>
	customCwd(ports, fakeContext(data), fakeSettings);

describe("custom cwd", () => {
	it("uses the claimed repo and the store's key without locate", async () => {
		const { ports, taskId } = customPorts();
		const projects = located("/never");

		expect(
			await read({ ...ports, projects }, { taskId, repoPath: "/claimed" }),
		).toEqual({
			root: "/claimed",
			cwd: "/claimed",
			worktree: null,
			key: "ABC-1",
			prefix: "ABC",
		});
		expect(projects.locate).not.toHaveBeenCalled();
	});

	it("returns task not found when the claimed task is gone", async () => {
		expect(await read(fakePorts(), { taskId: "t1", repoPath: "/r" })).toEqual({
			error: "task t1 not found",
		});
	});

	it("locates the repo, then falls back to the settings", async () => {
		expect(
			await read(fakePorts(), { taskId: "t1", worktreePath: "/wt/ABC-1" }),
		).toEqual({
			root: "/repo",
			cwd: "/wt/ABC-1",
			worktree: "/wt/ABC-1",
			key: "ABC-1",
			prefix: "ABC",
		});
		expect(
			await read(fakePorts({ projects: located(null) }), { taskId: "t1" }),
		).toMatchObject({ root: "/fallback", cwd: "/fallback" });
	});

	it("returns claim's message when there is no repository", async () => {
		const ports = fakePorts({ projects: located(null) });
		const run = fakeContext({ taskId: "t1" });

		expect(
			await customCwd(ports, run, { ...fakeSettings, repoPath: null }),
		).toEqual({
			error:
				"project ABC has no repository: set a source path on its linked bb project or run bb gaffer-bb settings set --project ABC --repo-path <path>",
		});
	});

	it("returns a locate error", async () => {
		const ports = fakePorts({
			projects: {
				locate: async () => {
					throw new Error("task t1 not found");
				},
			},
		});

		expect(await read(ports, { taskId: "t1" })).toEqual({
			error: "task t1 not found",
		});
	});

	it("rethrows a locate error once the step is aborted", async () => {
		const controller = new AbortController();
		const ports = fakePorts({
			projects: {
				locate: async () => {
					controller.abort();
					throw new Error("canceled");
				},
			},
		});
		const run = {
			...fakeContext({ taskId: "t1" }),
			step: <Result>(
				name: string,
				work: (signal: AbortSignal, key: string) => Promise<Result>,
			) => work(controller.signal, name),
		};

		await expect(customCwd(ports, run, fakeSettings)).rejects.toThrow(
			"canceled",
		);
	});
});
