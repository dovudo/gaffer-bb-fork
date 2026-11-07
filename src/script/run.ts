import { childEnv, launchOf, runtimeEnv, startError } from "./launch.js";
import { listenChild } from "./listen.js";
import { settleOnce } from "./settle.js";
import type { ScriptRequest, ScriptResult } from "./types.js";
import type { Child, ScriptHost } from "./types-child.js";
import { watchChild } from "./watch.js";

// Spawns detached and settles on `close` (ADR 0034). A pre-aborted signal rejects before
// spawn; a spawn throw or an `error` event gives started false; an abort rejects.
export const runWith = (
	host: ScriptHost,
	request: ScriptRequest,
	signal: AbortSignal,
): Promise<ScriptResult> =>
	new Promise((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason);
			return;
		}

		// Replaced by watchChild's cleanup only after a successful spawn.
		let stop: () => void = () => undefined;
		const settle = settleOnce({ resolve, reject }, () => stop());
		const env = {
			...childEnv(host.env, request.env),
			...runtimeEnv(host.env, request.program),
		};
		const { file, args } = launchOf(host, request.program);
		const notStarted = (error: unknown) =>
			settle.resolve({ started: false, error: startError(file, env, error) });

		let child: Child;

		try {
			child = host.spawn(file, args, { cwd: request.cwd, env, detached: true });
		} catch (error) {
			notStarted(error);
			return;
		}

		const onTimeout = listenChild(
			child,
			request.maxBytes,
			settle.resolve,
			notStarted,
		);

		stop = watchChild(host, child, {
			timeoutMs: request.timeoutMs,
			signal,
			onTimeout,
			reject: settle.reject,
		});
	});
