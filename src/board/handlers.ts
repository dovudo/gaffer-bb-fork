import { setupHandlers } from "../setup/index.js";
import { buildActions } from "./actions.js";
import { specActionHandlers } from "./actions-flow.js";
import { closeActions } from "./close-actions.js";
import { readHandlers } from "./reads.js";
import { stubHandlers } from "./stubs.js";
import type { BoardPorts } from "./types.js";
import { writeHandlers } from "./writes.js";

export const boardHandlers = (ports: BoardPorts) => ({
	...readHandlers(ports),
	...writeHandlers(ports),
	...buildActions(ports),
	...specActionHandlers(ports),
	...closeActions(ports),
	...stubHandlers(ports),
	...setupHandlers(ports),
});
