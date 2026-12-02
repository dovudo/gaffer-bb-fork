import type { ModelChoice } from "../../src/import/index.js";
import { type IntakeDeps, intakeService } from "../../src/intake/index.js";
import type { Store } from "../../src/store/index.js";
import { openStore } from "../../src/store/test-db.js";
import { fakeThreads } from "../../src/threads/index.js";
import { fakeGit } from "./git.js";

export type WorldOptions = {
	// An existing store (and its first project) instead of a fresh one.
	store?: Store;
	bbProjectId?: string | null;
	configured?: boolean;
	repoPath?: string | null;
};

// The interview over an in-memory store, fake threads and a fake git: everything the service touches is
// recorded, nothing leaves the process. Tests script failures through `fail`.
export const intakeWorld = (options: WorldOptions = {}) => {
	const store = options.store ?? openStore();
	const project =
		options.store?.listProjects()[0] ??
		store.createProject({
			prefix: "ABC",
			name: "Demo",
			...(options.bbProjectId === null
				? {}
				: { bbProjectId: options.bbProjectId ?? "bb-1" }),
		});

	if (options.configured !== false) {
		store.updateSettings(project.id, {
			worktreeRoot: "/wt",
			repoPath: null,
		});
	}

	const fake = fakeThreads();
	const git = fakeGit();
	const state = {
		models: [
			{ provider: "claude-code", model: "claude-opus-5-5" },
		] as ModelChoice[],
		sourcePath: options.repoPath === undefined ? "/repo" : options.repoPath,
		ids: 0,
		changes: 0,
		// What each project's flow can do; a project not listed is "unknown" and refuses nothing.
		capabilities: {} as Record<string, { planning: boolean; git: boolean }>,
		fail: {
			spawn: null as string | null,
			removeThread: false,
			sourcePath: null as string | null,
		},
	};
	const removed: string[] = [];
	const tasks: { tracker: string; title: string; description: string }[] = [];
	const goals: {
		tracker: string;
		goal: string;
		notes: string;
		title: string;
	}[] = [];
	const warnings: string[] = [];
	const deps: IntakeDeps = {
		store,
		threads: {
			...fake.threads,
			spawn: async (input) => {
				if (state.fail.spawn) {
					throw new Error(state.fail.spawn);
				}

				return fake.threads.spawn(input);
			},
		},
		removeThread: async (threadId) => {
			if (state.fail.removeThread) {
				throw new Error("bb refused to delete");
			}

			removed.push(threadId);
		},
		gitFor: () => git,
		capabilities: (projectId) => state.capabilities[projectId],
		sourcePath: async () => {
			if (state.fail.sourcePath) {
				throw new Error(state.fail.sourcePath);
			}

			return state.sourcePath;
		},
		models: async () => state.models,
		createTask: async (input) => {
			tasks.push(input);

			const created = store.createTask({
				projectId: input.tracker,
				title: input.title,
				description: input.description,
				...(input.preset === undefined ? {} : { presetOverride: input.preset }),
			});

			return { id: created.id, key: created.key };
		},
		createGoal: async (input) => {
			goals.push(input);

			return { key: "ABC-99" };
		},
		changed: () => {
			state.changes += 1;
		},
		warn: (message) => warnings.push(message),
		newId: () => {
			state.ids += 1;

			return `i${state.ids}`;
		},
	};

	return {
		store,
		project,
		fake,
		git,
		state,
		removed,
		tasks,
		goals,
		warnings,
		deps,
		service: intakeService(deps),
		// A new process over the same database and the same bb threads.
		restart: () => intakeService(deps),
	};
};

export type IntakeWorld = ReturnType<typeof intakeWorld>;
