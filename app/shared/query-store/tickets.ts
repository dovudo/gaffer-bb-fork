import { messageOf } from "../fetch-loop.js";
import { type Entry, publish } from "../query-entry/index.js";
import type { QueryTicket } from "../query-types.js";

// The live entry a ticket was taken on, while no newer ticket exists.
export const createTickets = <Context, Value>(
	entries: Map<string, Entry<Context, Value>>,
) => {
	const liveEntry = (ticket: QueryTicket) => {
		const entry = entries.get(ticket.key);

		return entry !== undefined &&
			entry === ticket.entry &&
			entry.loop.isCurrent(ticket.seq)
			? entry
			: undefined;
	};

	return {
		begin(key: string) {
			const entry = entries.get(key);

			// No live entry: a detached ticket that is never current.
			return entry
				? { key, seq: entry.loop.begin(), entry }
				: { key, seq: 0, entry: {} };
		},
		isCurrent: (ticket: QueryTicket) => liveEntry(ticket) !== undefined,
		commit(ticket: QueryTicket, value: Value, error: string | null = null) {
			const entry = liveEntry(ticket);

			if (!entry) {
				return false;
			}

			publish(entry, { value, error, notFound: false });

			return true;
		},
		fail(ticket: QueryTicket, cause: unknown) {
			const entry = liveEntry(ticket);

			if (entry) {
				publish(entry, { ...entry.snapshot, error: messageOf(cause) });
			}
		},
	};
};
