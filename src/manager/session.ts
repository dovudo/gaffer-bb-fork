import { z } from "zod";
import { MANAGER_PRESET } from "./preset.js";
import { managerPrime, refreshMessage } from "./prime.js";
import {
	MANAGER_KEY,
	MANAGER_TITLE,
	type ManagerDeps,
	type ManagerPlace,
	type ManagerThread,
} from "./types.js";

const stored = z.object({ threadId: z.string(), note: z.string().nullable() });

const messageOf = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

const read = async (deps: ManagerDeps) => {
	const parsed = stored.safeParse(await deps.kv.get(MANAGER_KEY));

	return parsed.success ? parsed.data : null;
};

// Deleted, archived or unreadable: the next open starts a new thread.
const alive = async (deps: ManagerDeps, threadId: string) => {
	try {
		return !(await deps.threads.get(threadId)).deleted;
	} catch {
		return false;
	}
};

const start = async (deps: ManagerDeps, place: ManagerPlace) => {
	const hostId = await deps.threads.resolveHostId(null);

	if (!hostId) {
		throw new Error("no connected bb host to run the manager on");
	}

	return deps.spawn({
		projectId: place.projectId,
		preset: MANAGER_PRESET,
		title: MANAGER_TITLE,
		prompt: managerPrime(await deps.snapshot(), place),
		workdir: place.workdir,
		hostId,
		...(place.environmentId ? { environmentId: place.environmentId } : {}),
	});
};

// A new thread in its place; when that place cannot start one, in the Personal project without a directory,
// and the panel says so.
const spawn = async (deps: ManagerDeps): Promise<ManagerThread> => {
	const place = await deps.place();
	let thread: ManagerThread;

	try {
		thread = { threadId: await start(deps, place), note: place.note };
	} catch (error) {
		if (place.workdir === null) {
			throw error;
		}

		deps.warn(`manager: ${place.workdir}: ${messageOf(error)}`);

		const note = `Не удалось открыть сессию в ${place.workdir}, она работает в Personal без каталога плагина.`;
		const fallback = { projectId: await deps.personal(), workdir: null, note };

		thread = { threadId: await start(deps, fallback), note };
	}

	await deps.kv.set(MANAGER_KEY, thread);

	return thread;
};

// The manager's one persistent thread (plugin KV `manager:thread`): opened once and reused, a new session
// archives the old thread, «Обновить контекст» sends the board now into it. Calls run one at a time, so two
// quick opens never start two threads.
export const createManager = (deps: ManagerDeps) => {
	let queue: Promise<unknown> = Promise.resolve();
	const serial = <Value>(run: () => Promise<Value>) => {
		const next = queue.then(run, run);

		queue = next.catch(() => {});

		return next;
	};

	const ensure = async (): Promise<ManagerThread> => {
		const known = await read(deps);

		return known && (await alive(deps, known.threadId)) ? known : spawn(deps);
	};

	return {
		open: () => serial(ensure),
		renew: () =>
			serial(async () => {
				const known = await read(deps);

				if (known) {
					await deps.threads.archive(known.threadId).catch((error: unknown) => {
						deps.warn(
							`manager: archive ${known.threadId}: ${messageOf(error)}`,
						);
					});
				}

				return spawn(deps);
			}),
		refresh: () =>
			serial(async () => {
				const thread = await ensure();

				await deps.threads.send(
					thread.threadId,
					refreshMessage(await deps.snapshot()),
				);

				return thread;
			}),
	};
};

export type Manager = ReturnType<typeof createManager>;
