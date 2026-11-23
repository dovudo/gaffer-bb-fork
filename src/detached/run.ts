import type { Exec, ExecResult } from "../git/index.js";
import { parseReply } from "./parse.js";
import { DETACHED_SCRIPT } from "./script.js";
import { type Detached, type DetachedCheck, ReplyKind } from "./types.js";

enum Mode {
	Start = "start",
	Force = "force",
	Poll = "poll",
	Kill = "kill",
}

// A run that died without an exit code is started again this many times (the machine rebooted, the process was killed).
const MAX_RESTARTS = 2;

export const UNREADABLE =
	"the check's answer on the machine could not be read: ";

export const STOPPED =
	"the check stopped on the machine without an exit code (killed, or the machine restarted)";

const failed = (output: string): ExecResult => ({
	ok: false,
	code: null,
	stdout: "",
	output,
});

type Call = (mode: Mode, signal?: AbortSignal) => Promise<ExecResult>;

const loop = async (
	call: Call,
	check: DetachedCheck,
	detached: Detached,
	signal?: AbortSignal,
): Promise<ExecResult> => {
	const polls = (ms: number) => Math.max(1, Math.ceil(ms / detached.pollMs));
	let mode = Mode.Start;
	let lost = 0;
	let restarts = 0;
	let busy = 0;

	for (;;) {
		const result = await call(mode, signal);
		const reply = result.ok ? parseReply(result.stdout) : null;

		if (!reply) {
			// A call the machine never answered: the run goes on there; ask again, up to the patience.
			if (
				!result.ok &&
				result.code === null &&
				++lost < polls(detached.patienceMs)
			) {
				await detached.sleep(detached.pollMs, signal);
				continue;
			}

			// The script ran but its answer is not readable: never a pass.
			return result.ok
				? failed(`${UNREADABLE}${result.stdout.slice(0, 500)}`)
				: result;
		}

		lost = 0;

		switch (reply.kind) {
			case ReplyKind.Exit:
				return {
					ok: reply.code === 0,
					code: reply.code,
					stdout: "",
					output: reply.output,
				};
			case ReplyKind.Killed:
				return failed(`${reply.output}\ntimed out`);
			case ReplyKind.Gone:
				if (++restarts > MAX_RESTARTS) {
					return failed(STOPPED);
				}

				mode = Mode.Start;
				continue;
			case ReplyKind.Busy:
				mode = ++busy >= polls(2 * check.timeoutMs) ? Mode.Force : Mode.Start;
				break;
			case ReplyKind.Running:
				mode = reply.seconds * 1000 >= check.timeoutMs ? Mode.Kill : Mode.Poll;
				break;
			case ReplyKind.Started:
				mode = Mode.Poll;
				break;
		}

		if (mode !== Mode.Kill) {
			await detached.sleep(detached.pollMs, signal);
		}
	}
};

// Runs a check detached on the machine and polls it (ADR 0089): a dropped link or an engine restart attaches to the
// same run (same name and HEAD) instead of starting over, and never starts a second copy while one is alive. An
// abort (a person stopped the task) stops the run on the machine too.
export const detachedRun = async (
	exec: Exec,
	check: DetachedCheck,
	detached: Detached,
	signal?: AbortSignal,
): Promise<ExecResult> => {
	const call: Call = (mode, callSignal) =>
		exec(
			"bash",
			[
				"-c",
				DETACHED_SCRIPT,
				"gaffer-check",
				mode,
				check.name,
				String(check.maxBytes),
				check.command,
			],
			check.cwd,
			callSignal,
		);

	try {
		return await loop(call, check, detached, signal);
	} catch (error) {
		if (signal?.aborted) {
			await call(Mode.Kill).catch(() => null);
		}

		throw error;
	}
};
