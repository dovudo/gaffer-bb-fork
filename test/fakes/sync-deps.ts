import type { Store } from "../../src/store/index.js";
import {
	linearClient,
	type SyncDeps,
	syncService,
} from "../../src/sync/index.js";
import { fakeLinear, type IssueNode, TEST_KEY } from "./linear.js";

// The sync service over a real store and the fake Linear; tasks are made with the store's plain create (the
// board's create is in the sim). `key` null is a missing key file.
export const syncDeps = (
	store: Store,
	options: { issues?: IssueNode[]; teamProjects?: string } = {},
) => {
	const linear = fakeLinear(options.issues);
	const kv = new Map<string, unknown>();
	const clock: { now: number; key: string | null } = {
		now: 1_000_000,
		key: TEST_KEY,
	};
	const warns: string[] = [];
	const deps: SyncDeps = {
		store,
		linear: linearClient(linear.http, async () => clock.key),
		kv: {
			get: async <T>(key: string) => kv.get(key) as T | undefined,
			set: async (key, value) => {
				kv.set(key, value);
			},
		},
		teamProjects: async () => options.teamProjects ?? "TRA=TP",
		createTask: async (input) => {
			const task = store.createTask({
				projectId: input.projectId,
				title: input.title,
				description: input.description,
				priority: input.priority,
			});

			for (const label of input.labels) {
				store.addLabel(task.id, label);
			}

			return { id: task.id, key: task.key };
		},
		now: () => clock.now,
		warn: (message) => warns.push(message),
		changed: () => {},
	};

	return { deps, linear, clock, warns, service: syncService(deps) };
};
