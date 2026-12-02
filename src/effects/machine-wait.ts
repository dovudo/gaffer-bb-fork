import type { Result } from "gaffer";
import type { BoardData, MachineWait } from "../flow/index.js";
import type { Ports } from "./ports.js";
import type { Run } from "./say.js";
import { checkUnreachable, stepUnreachable } from "./verify-lost.js";

const MINUTE = 60_000;

// The pause before the next try of one outage, by the tries that lost the link so far: at once once the machine
// is back, then 1, 2, 4 and 8 minutes, then every 15 (a machine that drops its link again and again).
const BACKOFF_MINUTES = [0, 1, 2, 4, 8, 15];

export const backoffOf = (tries: number) =>
	(BACKOFF_MINUTES[Math.min(Math.max(tries, 1), BACKOFF_MINUTES.length) - 1] ??
		15) * MINUTE;

// A step or check whose whole failure is a host call that never got an answer (src/remote/client.ts).
export const linkLost = (message: string) =>
	stepUnreachable(message) || checkUnreachable(message);

// The machine a lost host call names: `machine <id>: <error>`.
export const hostOf = (message: string) =>
	/machine (\S+?): /.exec(message)?.[1] ?? null;

export const nowOf = (ports: Ports) => (ports.now ?? Date.now)();

// The results that mean "wait for the machine", so machineAware tells them from every other outcome.
const waits = new WeakSet<Result<BoardData>>();

export const isMachineWait = (result: Result<BoardData>) => waits.has(result);

// The effect lost the link to the project's machine: the task stays in its stage with `machineWait`, nothing is
// counted as an attempt and no comment is written (the engine writes one per outage, ADR 0087). The start of an
// outage is kept across its tries in one stage visit.
export const waitForMachine = async (
	ports: Ports,
	run: Run,
	why: string,
): Promise<Result<BoardData>> => {
	const at = await run.step("machine lost", async () => nowOf(ports));
	const { enteredAt } = run.task;
	const kept = run.task.data.machineWait;
	// Only a wait of this stage visit (or one carried into it) is the same outage; a task moved meanwhile starts anew.
	const before =
		kept && (kept.visit === null || kept.visit === enteredAt) ? kept : null;
	const tries = (before?.tries ?? 0) + 1;
	const wait: MachineWait = {
		hostId: hostOf(why) ?? before?.hostId ?? "unknown",
		since: before?.since ?? at,
		lastAt: at,
		tries,
		nextAt: at + backoffOf(tries),
		why,
		visit: enteredAt,
		told: before?.told ?? false,
	};
	const result: Result<BoardData> = {
		data: (latest) => ({ ...latest, machineWait: wait }),
	};

	waits.add(result);

	return result;
};
