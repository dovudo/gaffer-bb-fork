import type { Ports } from "./ports.js";
import { type Run, say } from "./say.js";
import { needsHuman } from "./shared.js";

// A command on the project's machine that never got an answer: the host call failed (src/remote/client.ts
// writes `machine <id>: <error>`) on the connection, so its result says nothing about the task.
const CONNECTION =
	"(Host is not connected|is not connected|Timed out waiting for command result|Cannot use a pool|HTTP 50[0234]|ECONNRESET|ECONNREFUSED|socket hang up|unreachable)";

// A check's whole output is the host call's error: one line, from its first character. A test that prints
// such a line among its own output still counts as a failed check.
const CHECK = new RegExp(`^machine \\S+: [^\\n]*${CONNECTION}[^\\n]*$`, "i");

// A git step as gitOut throws it: `git <args>: machine <id>: <error>`.
const STEP = new RegExp(`^[^\\n]*: machine \\S+: [^\\n]*${CONNECTION}`, "i");

// Any message that says the host call never got an answer (the link log counts these, ADR 0076).
export const connectionLost = (message: string) =>
	new RegExp(CONNECTION, "i").test(message);

export const checkUnreachable = (output: string) => CHECK.test(output.trim());

export const stepUnreachable = (message: string) => STEP.test(message);

// A lost connection to the project's machine is not a failed attempt: the task parks with a reason the engine
// retries as an outage (src/ui/needs-you-ask.ts), and the attempts stay as they were.
export const lost = async (ports: Ports, run: Run, why: string) => {
	const reason = `verify did not run: ${why}`;

	await say(ports, run, `${reason} (not counted as an attempt)`);

	return needsHuman(reason);
};
