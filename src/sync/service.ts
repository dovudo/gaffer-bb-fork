import { decider } from "./decide.js";
import type { SyncDeps } from "./deps.js";
import { type Inbox, inboxItems } from "./inbox.js";
import { broken } from "./linear/failure.js";
import { partOf, type SyncPart } from "./part.js";
import { syncLinear } from "./pass.js";
import { LAST_SYNC, type SyncRecord } from "./record.js";
import { LinearStateType, SYNC_EVERY_MS } from "./types.js";
import { taskLink } from "./view.js";

// Sync boards (ADR 0073): one sync with Linear at a time, whoever asks (the triage button, «Синхронизировать»,
// the background tick); the Inbox's view and decisions.
export const syncService = (deps: SyncDeps) => {
	let running: Promise<SyncRecord> | null = null;
	let lastTry: number | null = null;
	const decisions = decider(deps);

	const once = async (): Promise<SyncRecord> => {
		const at = deps.now();
		const result = await syncLinear(deps).catch((error: unknown) => ({
			ok: false as const,
			failure: broken(error instanceof Error ? error.message : String(error)),
		}));
		const record: SyncRecord = result.ok
			? { at, counts: result.value, failure: null }
			: { at, counts: null, failure: result.failure };

		await deps.kv.set(LAST_SYNC, record);

		return record;
	};

	const run = (): Promise<SyncRecord> => {
		lastTry = deps.now();
		running ??= once().finally(() => {
			running = null;
			// An Inbox read on this sees the sync over and its record, failed ones too.
			deps.changed();
		});

		return running;
	};

	return {
		run,
		// From the engine's pass: starts a sync when none ran for SYNC_EVERY_MS and returns at once.
		tick: () => {
			if (
				running ||
				(lastTry !== null && deps.now() - lastTry < SYNC_EVERY_MS)
			) {
				return;
			}

			void run().then((record) => {
				if (record.failure) {
					deps.warn(`linear sync: ${record.failure.message}`);
				}
			});
		},
		triage: async (part: SyncPart, save: () => Promise<void>) => {
			const record = await run().catch(
				(error: unknown): SyncRecord => ({
					at: deps.now(),
					counts: null,
					failure: broken(
						error instanceof Error ? error.message : String(error),
					),
				}),
			);

			Object.assign(part, partOf(record));
			await save();
		},
		inbox: async (): Promise<Inbox> => ({
			items: await inboxItems(deps),
			last: (await deps.kv.get<SyncRecord>(LAST_SYNC)) ?? null,
			running: running !== null,
		}),
		accept: decisions.accept,
		dismiss: decisions.dismiss,
		acceptStarted: async (projectId: string | null) =>
			decisions.accept(
				(await inboxItems(deps))
					.filter((item) => item.stateType === LinearStateType.Started)
					.map((item) => item.identifier),
				projectId,
			),
		linkOf: (taskId: string) => taskLink(deps.store.syncItemOfTask(taskId)),
	};
};

export type SyncService = ReturnType<typeof syncService>;
