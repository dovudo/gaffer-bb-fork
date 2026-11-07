import type { Settle } from "./types-child.js";

// Passes on only the first resolve or reject, calling `cleanup` just before it; later calls
// are ignored. `cleanup` runs at settle time, so it may call a stop function assigned later.
export const settleOnce = (settle: Settle, cleanup: () => void): Settle => {
	let settled = false;

	const once =
		<Value>(pass: (value: Value) => void) =>
		(value: Value) => {
			if (settled) {
				return;
			}

			settled = true;
			cleanup();
			pass(value);
		};

	return { resolve: once(settle.resolve), reject: once(settle.reject) };
};
