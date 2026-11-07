import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { realScripts, type ScriptRequest } from "../../src/script/index.js";
import { controlSocket } from "../support/control-socket.js";

// The script's own child joins the control socket and waits; only a group kill ends it.
const HOLD = `import { spawn } from "node:child_process";
spawn(process.execPath, ["-e", "require('node:net').connect(process.env.SOCKET); setInterval(() => {}, 1000)"], { stdio: "ignore" });
setInterval(() => {}, 1000);
`;

let dir = "";

const request = (patch: Partial<ScriptRequest>): ScriptRequest => ({
	program: { command: "true" },
	cwd: dir,
	env: {},
	timeoutMs: 20_000,
	maxBytes: 8192,
	...patch,
});

const signal = () => new AbortController().signal;

beforeEach(async () => {
	dir = await realpath(await mkdtemp(path.join(tmpdir(), "gaffer-script-")));
	await mkdir(path.join(dir, "fx"));
	await writeFile(
		path.join(dir, "fx/hello.mjs"),
		'console.log("hi", process.cwd(), process.env.SECRET_X ?? "-")',
	);
	await writeFile(path.join(dir, "fx/hold.mjs"), HOLD);
});

afterEach(async () => {
	vi.unstubAllEnvs();
	await rm(dir, { recursive: true, force: true });
});

describe("realScripts", () => {
	it("runs a script with the plugin's node in the cwd and a clean env", async () => {
		vi.stubEnv("SECRET_X", "leak");
		const result = await realScripts.run(
			request({ program: { scriptPath: path.join(dir, "fx/hello.mjs") } }),
			signal(),
		);

		expect(result).toMatchObject({
			started: true,
			code: 0,
			timedOut: false,
			stdout: { text: `hi ${dir} -\n` },
		});
	}, 30_000);

	it("reports a bash exit code and stderr apart", async () => {
		const result = await realScripts.run(
			request({ program: { command: "echo out; echo boom >&2; exit 5" } }),
			signal(),
		);

		expect(result).toMatchObject({
			code: 5,
			stdout: { text: "out\n" },
			stderr: { text: "boom\n" },
		});
	}, 30_000);

	it("kills the whole group on a timeout", async () => {
		const control = await controlSocket(dir);
		const running = realScripts.run(
			request({
				program: { scriptPath: path.join(dir, "fx/hold.mjs") },
				env: { SOCKET: control.socketPath },
				timeoutMs: 5000,
			}),
			signal(),
		);

		const socket = await control.connection(0);
		expect(await running).toMatchObject({
			started: true,
			timedOut: true,
			signal: "SIGKILL",
		});
		await control.closed(socket);
		await control.stop();
	}, 30_000);

	it("kills the whole group on an abort and rejects", async () => {
		const control = await controlSocket(dir);
		const controller = new AbortController();
		const result = realScripts.run(
			request({
				program: { scriptPath: path.join(dir, "fx/hold.mjs") },
				env: { SOCKET: control.socketPath },
			}),
			controller.signal,
		);

		const socket = await control.connection(0);
		controller.abort(new Error("canceled"));

		await expect(result).rejects.toThrow("canceled");
		await control.closed(socket);
		await control.stop();
	}, 30_000);

	it("reports a missing working directory as not started", async () => {
		const result = await realScripts.run(
			request({ cwd: path.join(dir, "gone") }),
			signal(),
		);

		expect(result).toMatchObject({
			started: false,
			error: expect.stringContaining("could not start bash"),
		});
	}, 30_000);

	it("tells whether a path exists", async () => {
		expect(await realScripts.exists(path.join(dir, "fx/hello.mjs"))).toBe(true);
		expect(await realScripts.exists(path.join(dir, "fx/none.mjs"))).toBe(false);
	});
});
