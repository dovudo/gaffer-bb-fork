import { useRpc } from "@get-bb/plugin-sdk/app";
import { useRef, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { messageOf } from "../shared/index.js";
import type { ApplyState } from "./types.js";

// setupApply (ADR 0026), one request at a time; ok calls close, a refusal keeps the preview open; clear
// empties the issues.
export const useApply = (trackerId: string, close: () => void): ApplyState => {
	const rpc = useRpc<typeof rpcContract>();
	const [pending, setPending] = useState(false);
	const [issues, setIssues] = useState<string[]>([]);
	const running = useRef(false);

	const apply = (spec: unknown, baseVersion: number | null) => {
		if (running.current) {
			return;
		}

		running.current = true;
		setPending(true);
		setIssues([]);
		void rpc
			.call("setupApply", { trackerId, spec, baseVersion })
			.then(
				(result) => (result.ok ? close() : setIssues(result.issues)),
				(cause: unknown) => setIssues([messageOf(cause)]),
			)
			.finally(() => {
				running.current = false;
				setPending(false);
			});
	};

	return { pending, issues, apply, clear: () => setIssues([]) };
};
