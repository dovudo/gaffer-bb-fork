import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../../src/board/index.js";
import { messageOf } from "../../shared/index.js";

/** «Разобрать заново»: the briefer writes this stop's brief again; the panel reloads when it lands (ADR 0069). */
export const useBriefAgain = (taskKey: string | undefined) => {
	const rpc = useRpc<typeof rpcContract>();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const run = () => {
		if (!taskKey || busy) {
			return;
		}

		setBusy(true);
		setError(null);
		rpc
			.call("briefAgain", { key: taskKey })
			.catch((cause: unknown) => setError(messageOf(cause)))
			.finally(() => setBusy(false));
	};

	return { busy, error, run };
};
