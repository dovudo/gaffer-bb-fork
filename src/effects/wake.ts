import type { Effect } from "gaffer";
import { type BoardData, waitOverText } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import type { WakeParams } from "./types.js";

// The wait is over (ADR 0053): the wait data goes, the builder is told what to check, and the task goes to the
// stage whose build starts a new round on a fresh thread. Pressed by hand ("check now") or called by the
// engine's waker; both do the same. The waiting stage has no thread of its own to steer.
export const wakeEffect = (
	ports: Ports,
	{ stage }: WakeParams,
): Effect<BoardData> => ({
	run: async (run) => {
		const { waitFor } = run.task.data;

		await say(
			ports,
			run,
			`the wait is over${waitFor ? ` (${waitFor})` : ""}: the agent checks again in a new round`,
		);

		return {
			data: ({ waitUntil: _until, waitFor: _for, ...latest }) => ({
				...latest,
				evalNext: waitOverText(waitFor),
				reason: null,
			}),
			goto: stage,
		};
	},
});
