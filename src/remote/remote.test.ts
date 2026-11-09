import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { block } from "../blocks/block.js";
import { verifyEffect, verifyParams } from "../effects/index.js";
import type { Ports } from "../effects/ports.js";
import { bindGit } from "../git/index.js";
import { realHost } from "../script/real.js";
import type { ScriptResult } from "../script/types.js";
import {
	type HostCall,
	hostRun,
	portsOn,
	remoteExec,
	remoteMachines,
	remoteScripts,
	shellWords,
} from "./index.js";

const done = (
	stdout: string,
	code: number | null = 0,
	timedOut = false,
): ScriptResult => ({
	started: true,
	code,
	signal: null,
	timedOut,
	stdout: { text: stdout, truncated: false },
	stderr: { text: "", truncated: false },
});

const fakeHost = (reply: ScriptResult | Error = done("")) => {
	const calls: { input: unknown; hostId: string; timeoutMs: number }[] = [];
	const host: HostCall = {
		run: async (input, options) => {
			calls.push({
				input,
				hostId: options.hostId,
				timeoutMs: options.timeoutMs,
			});

			if (reply instanceof Error) {
				throw reply;
			}

			return reply;
		},
		exists: async (path, hostId) =>
			path === "/srv/repo" && hostId === "host_srv",
	};

	return { host, calls };
};

describe("remote exec", () => {
	it("runs the program without a shell on the given machine", async () => {
		const { host, calls } = fakeHost(done("abc123\n"));
		const result = await remoteExec(host, "host_srv")(
			"git",
			["rev-parse", "HEAD"],
			"/srv/repo",
		);

		expect(result).toEqual({
			ok: true,
			code: 0,
			stdout: "abc123\n",
			output: "abc123\n",
		});
		expect(calls[0]).toMatchObject({
			hostId: "host_srv",
			input: {
				program: { file: "git", args: ["rev-parse", "HEAD"] },
				cwd: "/srv/repo",
				env: { GIT_TERMINAL_PROMPT: "0" },
			},
		});
	});

	it("an unreachable machine is a failed command naming the machine", async () => {
		const { host } = fakeHost(new Error("host is not connected"));
		const result = await remoteExec(host, "host_srv")("git", ["status"], "/r");

		expect(result.ok).toBe(false);
		expect(result.output).toBe("machine host_srv: host is not connected");
	});

	it("a non-zero exit and a timeout are failures", async () => {
		const failed = await remoteExec(fakeHost(done("", 1)).host, "h")(
			"git",
			[],
			"/r",
		);
		const slow = await remoteExec(fakeHost(done("x", null, true)).host, "h")(
			"git",
			[],
			"/r",
		);

		expect(failed.ok).toBe(false);
		expect(slow.ok).toBe(false);
		expect(slow.output).toMatch(/timed out$/);
	});

	it("an aborted call rejects", async () => {
		const controller = new AbortController();

		controller.abort(new Error("stopped"));
		await expect(
			remoteExec(fakeHost().host, "h")("git", [], "/r", controller.signal),
		).rejects.toThrow("stopped");
	});
});

describe("remote scripts", () => {
	it("caps a script to what one host call allows and keeps the request", async () => {
		const { host, calls } = fakeHost(done("ok"));
		const result = await remoteScripts(host, "host_srv").run(
			{
				program: { command: "npm test" },
				cwd: "/srv/repo",
				env: { GAFFER_TASK_KEY: "RMT-1" },
				timeoutMs: 3_600_000,
				maxBytes: 8192,
			},
			new AbortController().signal,
		);

		expect(result).toEqual(done("ok"));
		expect(calls[0]?.input).toMatchObject({
			program: { command: "npm test" },
			env: { GAFFER_TASK_KEY: "RMT-1" },
			timeoutMs: 1_770_000,
		});
		expect(calls[0]?.timeoutMs).toBe(1_800_000);
	});

	it("an unreachable machine does not start the script", async () => {
		const result = await remoteScripts(
			fakeHost(new Error("gone")).host,
			"h",
		).run(
			{
				program: { command: "x" },
				cwd: "/r",
				env: {},
				timeoutMs: 1000,
				maxBytes: 10,
			},
			new AbortController().signal,
		);

		expect(result).toEqual({ started: false, error: "machine h: gone" });
	});

	it("checks paths on the machine", async () => {
		const scripts = remoteScripts(fakeHost().host, "host_srv");

		expect(await scripts.exists("/srv/repo")).toBe(true);
		expect(await scripts.exists("/other")).toBe(false);
	});
});

describe("host side", () => {
	it("quotes every word", () => {
		expect(shellWords("git", ["commit", "-m", "it's done"])).toBe(
			"exec 'git' 'commit' '-m' 'it'\\''s done'",
		);
	});

	it("runs a program with arguments and no shell expansion", async () => {
		const result = await hostRun(
			{
				program: { file: "printf", args: ["%s|", "$HOME", "a'b c"] },
				cwd: "/",
				env: {},
				timeoutMs: 10_000,
				maxBytes: 1000,
			},
			new AbortController().signal,
			realHost,
		);

		expect(result).toMatchObject({
			started: true,
			code: 0,
			stdout: { text: "$HOME|a'b c|" },
		});
	});

	it("runs a shell command in the directory with the given env", async () => {
		const result = await hostRun(
			{
				program: { command: 'pwd; echo "$GAFFER_X"' },
				cwd: "/tmp",
				env: { GAFFER_X: "y" },
				timeoutMs: 10_000,
				maxBytes: 1000,
			},
			new AbortController().signal,
			realHost,
		);

		expect(result.started && result.stdout.text).toMatch(/tmp\ny\n$/);
	});
});

describe("ports of a task's machine", () => {
	const machines = () => {
		const { host, calls } = fakeHost(done(""));

		return { machines: remoteMachines(host), calls };
	};

	it("a local project keeps local git and refuses a preset pinned elsewhere", async () => {
		const setup = fakeAgentPorts();
		const routed = portsOn(setup.ports, null, machines().machines);

		expect(routed.git).toBe(setup.ports.git);
		expect(await routed.agents.resolveHostId(null)).toBe("host-1");
		expect(await routed.agents.resolveHostId("host-1")).toBe("host-1");
		await expect(routed.agents.resolveHostId("host_srv")).rejects.toThrow(
			/preset runs on machine host_srv but the project's worktrees are on host-1/,
		);
	});

	it("a remote project gets the machine's git, scripts and agents", async () => {
		const setup = fakeAgentPorts();
		const { machines: remote, calls } = machines();
		const routed = portsOn(setup.ports, "host_srv", remote);

		expect(routed.git).not.toBe(setup.ports.git);
		expect(await routed.agents.resolveHostId(null)).toBe("host_srv");
		await expect(routed.agents.resolveHostId("host-1")).rejects.toThrow(
			/settings set --machine host-1/,
		);
		await routed.git.isDirty("/srv/wt");
		expect(calls[0]).toMatchObject({
			hostId: "host_srv",
			input: { program: { file: "git", args: ["status", "--porcelain"] } },
		});
		expect(remote.git("host_srv")).toBe(routed.git);
		expect(routed.route).toBeUndefined();
	});

	it("a block runs each launch with the ports of its task", async () => {
		const setup = fakeAgentPorts();
		const remoteGit = bindGit(async () => ({
			ok: true,
			code: 0,
			stdout: "0",
			output: "0",
		}));
		const route = vi.fn(
			(_taskId: string): Ports => ({ ...setup.ports, git: remoteGit }),
		);
		const local = vi.spyOn(setup.ports.git, "aheadCount");
		const effect = block(verifyParams, verifyEffect).create(
			{ ...setup.ports, route },
			{ pass: "review", retry: "building" },
		);

		const result = await effect.run(
			fakeContext({ taskId: setup.task.id, worktreePath: "/srv/wt" }),
		);

		expect(route).toHaveBeenCalledWith(setup.task.id);
		expect(local).not.toHaveBeenCalled();
		// The remote git says 0 commits ahead, so verify fails on the remote answer.
		expect(result.data?.({ taskId: setup.task.id }).reason).toMatch(
			/no commits ahead of main/,
		);
	});
});
