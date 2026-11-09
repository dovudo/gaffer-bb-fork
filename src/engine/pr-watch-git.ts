import type { Ports } from "../effects/index.js";
import type { Git } from "../git/index.js";

// The git port of the machine where the task's project lives; without routing, this machine's.
export const routedGit =
	(ports: Ports) =>
	(taskId: string): Git =>
		(ports.route ? ports.route(taskId) : ports).git;
