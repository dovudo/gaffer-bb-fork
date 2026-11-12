import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { TriageRunData } from "../../src/board/contract-triage.js";
import type { rpcContract } from "../../src/board/index.js";
import { triageRunning } from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";

const POLL_MS = 3000;

// The last triage run: fetched on mount and on gaffer-changed, and every 3 s while it goes.
export const useTriageRun = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [run, setRun] = useState<TriageRunData | null>(null);
	const [error, setError] = useState<string | null>(null);

	const refresh = useCallback(async () => {
		try {
			setRun(await rpc.call("triageRun", {}));
			setError(null);
		} catch (cause) {
			setError(messageOf(cause));
		}
	}, [rpc]);

	useEffect(() => {
		void refresh();
	}, [refresh]);
	useRealtime("gaffer-changed", () => void refresh());

	const running = triageRunning(run);

	useEffect(() => {
		if (!running) {
			return;
		}

		const timer = setInterval(() => void refresh(), POLL_MS);

		return () => clearInterval(timer);
	}, [running, refresh]);

	return { run, error, refresh, running };
};
