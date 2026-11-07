import { spawn } from "node:child_process";
import type { Exec } from "./types.js";

const MAX_OUTPUT = 20_000;
const TIMEOUT_MS = 15 * 60_000;

const tail = (text: string, chunk: Buffer) =>
	(text + chunk.toString()).slice(-MAX_OUTPUT);

export const realExec: Exec = (file, args, cwd, signal) =>
	new Promise((resolve, reject) => {
		if (signal?.aborted) {
			reject(signal.reason);

			return;
		}

		const child = spawn(file, args, {
			cwd,
			detached: true,
			env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
		});
		let stdout = "";
		let output = "";
		let timedOut = false;
		const killGroup = () => {
			if (child.pid !== undefined) {
				try {
					process.kill(-child.pid, "SIGKILL");
				} catch {
					// The group is already gone.
				}
			}
		};
		const onAbort = () => {
			killGroup();
			reject(signal?.reason);
		};
		const timer = setTimeout(() => {
			timedOut = true;
			killGroup();
		}, TIMEOUT_MS);
		const finish = () => {
			clearTimeout(timer);
			signal?.removeEventListener("abort", onAbort);
		};

		signal?.addEventListener("abort", onAbort, { once: true });
		child.stdout.on("data", (chunk: Buffer) => {
			stdout = tail(stdout, chunk);
			output = tail(output, chunk);
		});
		child.stderr.on("data", (chunk: Buffer) => {
			output = tail(output, chunk);
		});
		child.on("error", (error) => {
			finish();
			resolve({
				ok: false,
				code: null,
				stdout,
				output: `${output}\n${error.message}`,
			});
		});
		child.on("close", (code) => {
			finish();
			resolve({
				ok: code === 0 && !timedOut,
				code,
				stdout,
				output: timedOut ? `${output}\ntimed out` : output,
			});
		});
	});
