import type { ContractStore } from "../contract/index.js";
import type { Git } from "../git/index.js";
import type { ModelChoice } from "../import/index.js";
import type { Store } from "../store/index.js";
import type { Threads } from "../threads/index.js";

export type IntakeStore = ContractStore &
	Pick<
		Store,
		| "getProject"
		| "getPreset"
		| "listProjects"
		| "assertNotArchived"
		| "getSettings"
		| "updateSettings"
		| "settingsConfigured"
		| "getTaskByKey"
		| "getIntakeSession"
		| "getIntakeByThread"
		| "listIntakeSessions"
		| "createIntakeSession"
		| "patchIntakeSession"
	>;

// What the interview needs from the outside; the server wires bb, the engine and the board into it.
export type IntakeDeps = {
	store: IntakeStore;
	threads: Pick<
		Threads,
		"spawn" | "send" | "stop" | "get" | "catalog" | "resolveHostId"
	>;
	// Deletes the thread in bb after a discard; failure is only a warning.
	removeThread: (threadId: string) => Promise<void>;
	// Git on the project's machine.
	gitFor: (projectId: string) => Git;
	// The linked bb project's default source path, or null.
	sourcePath: (
		bbProjectId: string,
		signal: AbortSignal,
	) => Promise<string | null>;
	models: () => Promise<ModelChoice[]>;
	// A backlog task, as the board's `create` makes it. Starts nothing.
	createTask: (input: {
		tracker: string;
		title: string;
		description: string;
		// The task's own preset (ADR 0090); absent runs on the project's.
		preset?: string;
	}) => Promise<{ id: string; key: string }>;
	// A goal through the planner path (`planCreate`).
	createGoal: (input: {
		tracker: string;
		goal: string;
		notes: string;
		title: string;
	}) => Promise<{ key: string }>;
	// What a project's flow can do (planning, git); absent or undefined means "unknown": nothing is refused.
	capabilities?: (
		projectId: string,
	) => { planning: boolean; git: boolean } | undefined;
	changed: () => void;
	warn: (message: string) => void;
	newId: () => string;
};
