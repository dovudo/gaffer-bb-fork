import { spawn } from "node:child_process";
import { STOPPED } from "./failure.js";

export type CliOutput = { exitCode: number; stdout: string; stderr: string };

// `bb hermes <args>`, the only way Gaffer talks to the Hermes plugin (ADR 0071). The port is the seam the tests
// replace with recorded output.
export type HermesCli = (
	args: readonly string[],
	timeoutMs: number,
) => Promise<CliOutput>;

const MAX_OUTPUT = 2_000_000;

// The CLI must not look like a call from an agent thread: Hermes refuses writes from threads unless the owner
// allowed them, and the plugin server is not a thread.
const THREAD_ENV = ["BB_THREAD_ID", "BB_PROJECT_ID", "BB_ENVIRONMENT_ID"];

export const cliEnv = (env: NodeJS.ProcessEnv) =>
	Object.fromEntries(
		Object.entries(env).filter(([name]) => !THREAD_ENV.includes(name)),
	);

// The bb binary: `BB_CLI` when bb set it, else `bb` on PATH.
export const realHermesCli =
	(env: NodeJS.ProcessEnv): HermesCli =>
	(args, timeoutMs) =>
		new Promise((resolve) => {
			const child = spawn(env.BB_CLI ?? "bb", ["hermes", ...args], {
				env: cliEnv(env),
				stdio: ["ignore", "pipe", "pipe"],
				timeout: timeoutMs,
			});
			let stdout = "";
			let stderr = "";

			child.stdout.on("data", (chunk: Buffer) => {
				stdout = (stdout + chunk.toString()).slice(0, MAX_OUTPUT);
			});
			child.stderr.on("data", (chunk: Buffer) => {
				stderr = (stderr + chunk.toString()).slice(-MAX_OUTPUT);
			});
			child.on("error", (error) =>
				resolve({ exitCode: 127, stdout, stderr: String(error) }),
			);
			child.on("close", (code, signal) =>
				resolve({
					exitCode: signal ? STOPPED : (code ?? STOPPED),
					stdout,
					stderr: signal ? `${stderr}\nstopped by ${signal}` : stderr,
				}),
			);
		});
