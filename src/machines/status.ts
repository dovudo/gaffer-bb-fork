import type { Machines } from "../engine/index.js";

export type MachineRow = { id: string; name: string; status: string };

// How long one read of bb's machines answers for: the projection pass runs every second.
export const MACHINE_CACHE_MS = 10_000;

// Whether bb sees a machine connected, and its name (ADR 0087), from one cached list. A list that cannot be
// read answers unknown (null) and is tried again on the next call.
export const machineStatus = (input: {
	list: () => Promise<MachineRow[]>;
	now: () => number;
	waitLimitMs: () => Promise<number>;
}): Machines => {
	let cached: { at: number; rows: MachineRow[] } | null = null;
	const rows = async () => {
		const now = input.now();

		if (cached && now - cached.at < MACHINE_CACHE_MS) {
			return cached.rows;
		}

		const listed = await input.list().catch(() => null);

		cached = listed ? { at: now, rows: listed } : null;

		return listed;
	};
	const find = async (hostId: string) =>
		(await rows())?.find((row) => row.id === hostId) ?? null;

	return {
		online: async (hostId) => {
			const list = await rows();

			if (!list) {
				return null;
			}

			const row = list.find((item) => item.id === hostId);

			return row ? row.status === "connected" : null;
		},
		name: async (hostId) => (await find(hostId))?.name ?? null,
		waitLimitMs: input.waitLimitMs,
	};
};
