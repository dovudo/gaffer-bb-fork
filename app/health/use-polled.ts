import { useRealtime } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";

const POLL_MS = 30_000;

// A read fetched on mount, on gaffer-changed and every 30 s (the engine may be down, so no event comes); a
// failed read keeps the last value.
export const usePolled = <Value>(read: () => Promise<Value>) => {
	const [value, setValue] = useState<Value | null>(null);

	const refresh = useCallback(async () => {
		try {
			setValue(await read());
		} catch {
			// The next poll tries again.
		}
	}, [read]);

	useEffect(() => {
		void refresh();

		const timer = setInterval(() => void refresh(), POLL_MS);

		return () => clearInterval(timer);
	}, [refresh]);
	useRealtime("gaffer-changed", () => void refresh());

	return { value, setValue, refresh };
};
