import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import type { Ports } from "./ports.js";
import { needsHuman } from "./shared.js";
import type { EscalateParams } from "./types.js";

// Parks the task in needs_human with the reason; writes no step.
export const escalateEffect = (
	_ports: Ports,
	{ reason }: EscalateParams,
): Effect<BoardData> => ({
	run: async () => needsHuman(reason),
});
