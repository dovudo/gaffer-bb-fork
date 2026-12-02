import { useState } from "react";
import { messageOf } from "../shared/index.js";
import type { Step } from "./types.js";

// One write of the card at a time: `busy` names it, a refusal stays shown, and `done` runs after a write that
// went through (the next task is selected). `run` resolves true when it went through.
export const useStep = (done: () => void) => {
	const [busy, setBusy] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);

	const run = async (name: string, step: () => Step): Promise<boolean> => {
		setBusy(name);
		setError(null);

		try {
			const refused = await step();

			setError(refused);

			if (refused === null) {
				done();
			}

			return refused === null;
		} catch (cause) {
			setError(messageOf(cause));

			return false;
		} finally {
			setBusy(null);
		}
	};

	return { busy, error, run };
};
