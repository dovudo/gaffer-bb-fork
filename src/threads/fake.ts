import type {
	ProviderModels,
	SpawnInput,
	ThreadInfo,
	Threads,
} from "./types.js";

// In-memory Threads for tests: records every call; `outputs` scripts each thread's reply.
export const fakeThreads = () => {
	const spawned: SpawnInput[] = [];
	const sent: { threadId: string; text: string }[] = [];
	const stopped: string[] = [];
	const archived: string[] = [];
	const unarchived: string[] = [];
	const infos = new Map<string, ThreadInfo>();
	const outputs = new Map<string, string>();
	const pendings = new Map<string, number>();
	// Scripted catalog (provider to models); a provider not listed is not available.
	const catalogs = new Map<string, ProviderModels>();
	// What bb reports as each thread's running token total.
	const tokenTotals = new Map<string, number>();
	const waitings = new Map<string, string | null>();
	// When each thread's newest event was written; a thread not listed has none.
	const lastEvents = new Map<string, number>();

	const threads: Threads = {
		spawn: async (input) => {
			spawned.push(input);
			infos.set(`thread-${spawned.length}`, {
				status: "active",
				deleted: false,
			});

			return `thread-${spawned.length}`;
		},
		send: async (threadId, text) => {
			sent.push({ threadId, text });
		},
		stop: async (threadId) => {
			stopped.push(threadId);
		},
		archive: async (threadId) => {
			archived.push(threadId);

			const info = infos.get(threadId);

			if (info) {
				info.deleted = true;
			}
		},
		unarchive: async (threadId) => {
			unarchived.push(threadId);

			const info = infos.get(threadId);

			if (info) {
				info.deleted = false;
			}
		},
		get: async (threadId) => {
			const info = infos.get(threadId);

			if (!info) {
				throw new Error(`thread not found: ${threadId}`);
			}

			return info;
		},
		output: async (threadId) => outputs.get(threadId) ?? null,
		pending: async (threadId) => pendings.get(threadId) ?? 0,
		catalog: async (provider) =>
			catalogs.get(provider) ?? {
				available: true,
				loadError: null,
				models: ["gpt-6.1-sol", "claude-opus-5-5"],
			},
		tokens: async (threadId) => tokenTotals.get(threadId) ?? null,
		lastEventAt: async (threadId) => lastEvents.get(threadId) ?? null,
		waiting: async (threadId) =>
			waitings.has(threadId) ? { text: waitings.get(threadId) ?? null } : null,
		resolveHostId: async (machineId) => machineId ?? "host-1",
	};

	return {
		threads,
		spawned,
		sent,
		stopped,
		archived,
		unarchived,
		infos,
		outputs,
		pendings,
		catalogs,
		tokenTotals,
		waitings,
		lastEvents,
	};
};
