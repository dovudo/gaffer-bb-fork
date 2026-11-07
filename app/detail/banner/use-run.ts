import { useState } from "react";
import type { Busy } from "./types.js";

/** A failed action keeps its message in the banner, next to the buttons. */
export const useRun = () => {
	const [busy, setBusy] = useState<Busy | null>(null);
	const [error, setError] = useState<string | null>(null);

	const run = async (which: Busy, action: () => Promise<string | null>) => {
		setBusy(which);
		setError(null);

		try {
			setError(await action());
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : String(cause));
		} finally {
			setBusy(null);
		}
	};

	return { busy, error, run };
};
