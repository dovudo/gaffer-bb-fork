import type { Engine } from "../engine/index.js";
import type { Git } from "../git/index.js";
import type { ImportService } from "../import/service.js";
import type { IntakeService } from "../intake/service.js";
import type { SetupPorts } from "../setup/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";
import type { PinnedSpec } from "../versions/index.js";

// What the board handlers use from the outside; the engine is null while the core starts.
export type BoardPorts = {
	store: Store;
	engine: () => Engine | null;
	threads: Threads;
	git: Git;
	// Git on the project's machine (settings.machineId); absent is `git`.
	gitFor?: (projectId: string) => Git;
	// Publishes gaffer-changed after a write the engine did not announce.
	changed: () => void;
	// Tells the watcher a write was already announced, so it does not publish it again.
	settled: () => void;
	sleep: (ms: number) => Promise<void>;
	warn: (message: string) => void;
	// The linked bb project's default source path, or null (ADR 0027).
	sourcePath: SetupPorts["sourcePath"];
	// The host ids of the sources of a bb project; absent skips the source checks of project link (ADR 0049).
	sourceHosts?: (bbProjectId: string, signal: AbortSignal) => Promise<string[]>;
	// bb host names by id, for showing a project's machine; absent shows the id.
	hostNames?: () => Promise<ReadonlyMap<string, string>>;
	// "Triage unfinished threads" (ADR 0041); absent refuses the import RPCs.
	imports?: ImportService;
	// The New task interview (ADR 0051); absent refuses the intake RPCs.
	intake?: IntakeService;
};

// A task's readable pin and the stage id it is in (pinnedStage).
export type PinnedStage = { pinned: PinnedSpec; stageId: string };

export const PERSON = "You";
