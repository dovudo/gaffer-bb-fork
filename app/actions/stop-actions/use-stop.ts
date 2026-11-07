import { useState } from "react";
import type { StopTarget } from "./types.js";

export const useStop = (onStop: (to: StopTarget) => Promise<string | null>) => {
	const [confirming, setConfirming] = useState<StopTarget | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const run = async (to: StopTarget) => {
		setBusy(true);
		setError(null);

		try {
			const message = await onStop(to);

			setError(message);

			if (message === null) {
				setConfirming(null);
			}
		} finally {
			setBusy(false);
		}
	};

	return { confirming, setConfirming, busy, error, run };
};
