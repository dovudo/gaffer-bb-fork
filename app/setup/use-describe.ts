import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { DescribeFlowResult } from "../../src/board/ui.js";
import { messageOf } from "../shared/index.js";
import type { DescribeState } from "./types.js";

// describeFlow for this tracker; a new start replaces the last thread.
export const useDescribe = (trackerId: string): DescribeState => {
	const rpc = useRpc<typeof rpcContract>();
	const [started, setStarted] = useState<DescribeFlowResult | null>(null);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const start = (description: string) => {
		setPending(true);
		setError(null);
		void rpc
			.call("describeFlow", { trackerId, description })
			.then(setStarted, (cause: unknown) => setError(messageOf(cause)))
			.finally(() => setPending(false));
	};

	return { started, pending, error, start };
};
