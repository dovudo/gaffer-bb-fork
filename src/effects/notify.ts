import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { say } from "./say.js";
import { goTo } from "./shared.js";
import type { NotifyParams } from "./types.js";

// Says the body as a durable `note: <body>` step, then goes to the stage if one is set.
export const notifyEffect = (
	ports: Ports,
	{ body, stage }: NotifyParams,
): Effect<BoardData> => ({
	run: async (run) => {
		await say(ports, run, body);

		return stage ? goTo(stage) : {};
	},
});
