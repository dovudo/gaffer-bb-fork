import type { ImportPorts } from "../import/index.js";
import type { ProjectRef, TaskSource } from "./types.js";

// bb's side of the import (threads, cards, analyst threads) plus what only Gaffer knows.
export type TriagePorts = ImportPorts & {
	// Gaffer tasks that are open, not running and have an agent thread that stopped (the wiring decides which).
	tasks: () => Promise<TaskSource[]>;
	// A thread as bb says it is now; null when bb does not know it.
	thread: (
		threadId: string,
	) => Promise<{ status: string; updatedAt: number } | null>;
	// Gaffer projects that are not archived.
	projects: () => ProjectRef[];
};
