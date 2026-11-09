import type { Exec, ExecResult } from "../git/index.js";
import type { ScriptRequest, ScriptResult, Scripts } from "../script/index.js";
import {
	HOST_CALL_LIMIT_MS,
	HOST_MARGIN_MS,
	type HostRunInput,
	type HostRunOutput,
} from "./schemas.js";

// The one call this side needs from bb.hosts.experimental_client(...).call, so tests can fake it.
export type HostCall = {
	run: (
		input: HostRunInput,
		options: {
			hostId: string;
			signal?: AbortSignal | undefined;
			timeoutMs: number;
		},
	) => Promise<HostRunOutput>;
	exists: (path: string, hostId: string) => Promise<boolean>;
};

// The local exec's limits (src/git/exec.ts): 15 minutes, the last 20 000 characters.
const EXEC_TIMEOUT_MS = 15 * 60_000;
const EXEC_MAX_BYTES = 20_000;

const callTimeout = (timeoutMs: number) =>
	Math.min(HOST_CALL_LIMIT_MS, timeoutMs + HOST_MARGIN_MS);

const describeFailure = (hostId: string, error: unknown) =>
	`machine ${hostId}: ${error instanceof Error ? error.message : String(error)}`;

// Exec on another machine. A host that cannot be reached resolves ok false, like a program that failed
// to start locally; an abort rejects with the signal's reason.
export const remoteExec =
	(host: HostCall, hostId: string): Exec =>
	async (file, args, cwd, signal): Promise<ExecResult> => {
		if (signal?.aborted) {
			throw signal.reason;
		}

		let result: HostRunOutput;

		try {
			result = await host.run(
				{
					program: { file, args },
					cwd,
					env: { GIT_TERMINAL_PROMPT: "0" },
					timeoutMs: EXEC_TIMEOUT_MS,
					maxBytes: EXEC_MAX_BYTES,
				},
				{ hostId, signal, timeoutMs: callTimeout(EXEC_TIMEOUT_MS) },
			);
		} catch (error) {
			if (signal?.aborted) {
				throw signal.reason;
			}

			const output = describeFailure(hostId, error);

			return { ok: false, code: null, stdout: "", output };
		}

		if (!result.started) {
			return { ok: false, code: null, stdout: "", output: result.error };
		}

		const output = [result.stdout.text, result.stderr.text]
			.filter((text) => text !== "")
			.join("\n");

		return {
			ok: result.code === 0 && !result.timedOut,
			code: result.code,
			stdout: result.stdout.text,
			output: result.timedOut ? `${output}\ntimed out` : output,
		};
	};

// Custom effects on another machine; a script longer than a host call allows is cut to it.
export const remoteScripts = (host: HostCall, hostId: string): Scripts => ({
	run: async (request: ScriptRequest, signal): Promise<ScriptResult> => {
		const timeoutMs = Math.min(
			request.timeoutMs,
			HOST_CALL_LIMIT_MS - HOST_MARGIN_MS,
		);

		try {
			return await host.run(
				{
					program: request.program,
					cwd: request.cwd,
					env: request.env,
					timeoutMs,
					maxBytes: request.maxBytes,
				},
				{ hostId, signal, timeoutMs: callTimeout(timeoutMs) },
			);
		} catch (error) {
			if (signal.aborted) {
				throw signal.reason;
			}

			return { started: false, error: describeFailure(hostId, error) };
		}
	},
	exists: (path) => host.exists(path, hostId),
});
