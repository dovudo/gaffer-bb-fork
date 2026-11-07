import { messageOf, type QueryStore } from "../../shared/index.js";

/**
 * Runs a detail-returning write under a ticket on `key`: its detail is published only while
 * the ticket is the newest, but its error always comes back.
 */
export const runDetailCall = async <Config, Value>(
	store: Pick<QueryStore<Config, Value>, "begin" | "commit">,
	key: string,
	call: () => Promise<Value>,
): Promise<string | null> => {
	const ticket = store.begin(key);

	try {
		store.commit(ticket, await call());

		return null;
	} catch (cause) {
		return messageOf(cause);
	}
};

/** True when a Mark merged refusal is one that force skips. */
export const markMergedOffersForce = (message: string | null) =>
	message !== null && /\bpass (?:--sha or )?--force\b/.test(message);
