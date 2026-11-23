import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { type BoardData, StageName } from "../flow/index.js";
import { buildEffect } from "./build.js";
import { workdirEffect } from "./workdir.js";

describe("workdir", () => {
	it("makes <worktreeRoot>/<key> on the task's machine and marks the task as having no git", async () => {
		const setup = fakeAgentPorts();
		const run = vi.fn(async () => ({
			ok: true,
			code: 0,
			stdout: "",
			output: "",
		}));

		setup.ports.git.run = run;

		const data: BoardData = { taskId: setup.task.id, threadId: "old" };
		const result = await workdirEffect(setup.ports, { next: "working" }).run(
			fakeContext(data),
		);

		expect(run).toHaveBeenCalledWith(
			`mkdir -p '/wt/${setup.task.key}'`,
			"/",
			expect.anything(),
		);
		expect(result.goto).toBe("working");
		expect(result.data?.(data)).toEqual({
			taskId: setup.task.id,
			worktreePath: `/wt/${setup.task.key}`,
			noGit: true,
			attempts: 0,
			reason: null,
		});
	});

	it("waits for the machine when the link to it is lost (ADR 0087)", async () => {
		const setup = fakeAgentPorts();

		setup.ports.git.run = vi.fn(async () => ({
			ok: false,
			code: null,
			stdout: "",
			output: "machine host_a: Host is not connected",
		}));

		const data: BoardData = { taskId: setup.task.id };
		const result = await workdirEffect(setup.ports, { next: "working" }).run(
			fakeContext(data),
		);

		expect(result.goto).toBeUndefined();
		expect(result.data?.(data).machineWait?.hostId).toBe("host_a");
	});

	it("parks the task when the directory cannot be made", async () => {
		const setup = fakeAgentPorts();

		setup.ports.git.run = vi.fn(async () => ({
			ok: false,
			code: 1,
			stdout: "",
			output: "Permission denied",
		}));

		const result = await workdirEffect(setup.ports, { next: "working" }).run(
			fakeContext({ taskId: setup.task.id }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: setup.task.id }).reason).toBe(
			"workdir failed: Permission denied",
		);
	});

	it("build runs an agent in a directory without a branch, with plain rules", async () => {
		const setup = fakeAgentPorts();
		const data: BoardData = {
			taskId: setup.task.id,
			worktreePath: "/wt/ABC-1",
			noGit: true,
		};

		await buildEffect(setup.ports, { finished: "check" }).run(
			fakeContext(data),
		);

		expect(setup.spawned[0]?.worktreePath).toBe("/wt/ABC-1");
		expect(setup.spawned[0]?.prompt).toContain("do not create git commits");
		expect(setup.spawned[0]?.prompt).not.toContain(
			"commit your changes on branch",
		);
	});

	it("build still refuses a git task without a branch", async () => {
		const setup = fakeAgentPorts();
		const result = await buildEffect(setup.ports, { finished: "check" }).run(
			fakeContext({ taskId: setup.task.id, worktreePath: "/wt/ABC-1" }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(setup.spawned).toHaveLength(0);
	});
});
