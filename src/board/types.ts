import type { BacklogReviewService } from "../backlog-review/index.js";
import type { DigestService } from "../digest/index.js";
import type { Engine } from "../engine/index.js";
import type { EngineHealthView } from "../engine-health/index.js";
import type { Git } from "../git/index.js";
import type { HermesService } from "../hermes/index.js";
import type { IntakeService } from "../intake/service.js";
import type { MachineLocks } from "../machine-lock/index.js";
import type { Manager } from "../manager/index.js";
import type { ProjectHealth } from "../project-health/index.js";
import type { QueueConfig } from "../queue/index.js";
import type { ReviewerHealth } from "../reviewer-health/index.js";
import type { SetupPorts } from "../setup/index.js";
import type { Store } from "../store/index.js";
import type { SyncService } from "../sync/index.js";
import type { Threads } from "../threads/index.js";
import type { TriageService } from "../triage/index.js";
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
	// Who waits for a machine's heavy-step lock (ADR 0088); absent shows no such line.
	locks?: MachineLocks;
	// The bb projects the user has, as bb lists them; absent refuses `bbProjects` (ADR 0058).
	bbProjects?: () => Promise<BbProjectSource[]>;
	// Project health with bb (ADR 0058); absent leaves `health` off the `projects` list.
	health?: ProjectHealth;
	// The queue's global limit from the plugin settings (ADR 0059); absent reads as the default.
	queueLimits?: () => Promise<QueueConfig>;
	// The clock of the 30 s bb project list cache; absent is Date.now.
	now?: () => number;
	// One-click triage (ADR 0063); absent refuses the triage RPCs.
	triage?: TriageService;
	// The New task interview (ADR 0051); absent refuses the intake RPCs.
	intake?: IntakeService;
	// Hermes cards mirrored into Gaffer (ADR 0071); absent reads no card and refuses their actions.
	hermes?: HermesService;
	// Sync boards (ADR 0073); absent refuses the Inbox RPCs.
	sync?: SyncService;
	// «Сводка» (ADR 0074); absent refuses the digest RPCs.
	digest?: DigestService;
	// The manager's one thread (ADR 0081); absent refuses the manager RPCs.
	manager?: Manager;
	// The weekly backlog review (ADR 0079); absent refuses its RPCs.
	backlogReview?: BacklogReviewService;
	// Reviewers that are down (ADR 0076); absent reads as nobody down.
	reviewers?: Pick<ReviewerHealth, "view" | "probe">;
	// The engine's and the project machines' health (ADR 0076); absent refuses `health`.
	engineHealth?: () => Promise<EngineHealthView>;
	// Who the board's writes are said to be by; absent is the person (PERSON). An owner rule's decision runs the
	// card's own handlers as Gaffer (ADR 0077).
	actor?: string;
};

// One bb project as the SDK lists it, trimmed to what Gaffer shows.
export type BbProjectSource = {
	id: string;
	name: string;
	sources: { hostId: string; path: string; isDefault: boolean }[];
};

// A task's readable pin and the stage id it is in (pinnedStage).
export type PinnedStage = { pinned: PinnedSpec; stageId: string };

export const PERSON = "You";
