import type { Serialize } from "./types.js";

// Kept on globalThis, so a plugin reload shares the old instance's chain.
declare global {
	var gafferBbSerialize: Serialize | undefined;
}

// A keyed promise chain (ADR 0019). Not re-entrant: work must not wait on its own key.
export const serialized = (): Serialize => {
	const tails = new Map<string, Promise<void>>();

	return (key, work) => {
		const result = (tails.get(key) ?? Promise.resolve()).then(work);
		const tail = result.then(
			() => {},
			() => {},
		);
		tails.set(key, tail);
		void tail.then(() => {
			if (tails.get(key) === tail) {
				tails.delete(key);
			}
		});

		return result;
	};
};

export const sharedSerialize = (): Serialize => {
	globalThis.gafferBbSerialize ??= serialized();

	return globalThis.gafferBbSerialize;
};
