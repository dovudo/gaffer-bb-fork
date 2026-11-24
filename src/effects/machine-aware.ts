import type { Effect } from "gaffer";
import type { BoardData, MachineWait } from "../flow/index.js";
import { isMachineWait, nowOf } from "./machine-wait.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";

const MINUTE = 60_000;

export const backText = (name: string, wait: MachineWait, at: number) =>
	`сервер ${name} вернулся через ${Math.max(1, Math.round((at - wait.since) / MINUTE))} мин, продолжаю`;

// An effect that may wait for its project's machine (ADR 0087). When a run after a wait gets through (any
// outcome but another wait), it writes the one line that closes the outage and clears `machineWait`.
export const machineAware = (
	ports: Ports,
	effect: Effect<BoardData>,
): Effect<BoardData> => ({
	...effect,
	run: async (run) => {
		const result = await effect.run(run);
		const kept = run.task.data.machineWait;
		const wait =
			kept && (kept.visit === null || kept.visit === run.task.enteredAt)
				? kept
				: null;

		if (!kept || isMachineWait(result)) {
			return result;
		}

		// A wait left over from an earlier visit is only cleared; one of this visit is closed with its line.
		if (wait) {
			const back = await run.step("machine back", async () => ({
				at: nowOf(ports),
				name:
					(await ports.machines?.name(wait.hostId).catch(() => null)) ??
					wait.hostId,
			}));

			await say(ports, run, backText(back.name, wait, back.at));
		}

		return {
			...result,
			data: (latest) => ({
				...(result.data ? result.data(latest) : latest),
				machineWait: null,
			}),
		};
	},
});
