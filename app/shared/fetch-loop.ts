import type { FetchLoop, FetchLoopHandlers } from "./query-types.js";

export const messageOf = (cause: unknown) =>
	cause instanceof Error ? cause.message : String(cause);

// Every fetch takes a ticket when it starts. A response is applied only while its ticket
// is still the newest; a stale one is dropped, and the loop fetches again only if a
// request came in meanwhile.
export const createFetchLoop = <Value>(
	handlers: FetchLoopHandlers<Value>,
): FetchLoop => {
	let seq = 0;
	let fetching = false;
	let wanted = false;

	const begin = () => {
		seq += 1;

		return seq;
	};

	const run = async () => {
		while (wanted) {
			wanted = false;

			const ticket = begin();

			try {
				const value = await handlers.fetch();

				if (handlers.hold?.()) {
					break;
				}
				if (ticket === seq) {
					handlers.apply(value);
				}
			} catch (cause) {
				handlers.fail(cause, ticket === seq);
			}
		}

		fetching = false;
		handlers.idle?.();
	};

	return {
		request() {
			wanted = true;

			if (fetching) {
				return;
			}

			fetching = true;
			void run();
		},
		begin,
		isCurrent: (ticket) => ticket === seq,
		get fetching() {
			return fetching;
		},
	};
};
