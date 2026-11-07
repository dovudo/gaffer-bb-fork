import { useRpc } from "@get-bb/plugin-sdk/app";
import { useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { canRecheck } from "../../src/ui/index.js";
import { type Polled, pollDraft } from "./poll-draft.js";
import type { DraftPoll } from "./types.js";

// An RPC error stops polling too, and offers Check again.
const recheckable = (polled: Polled) =>
	polled.error !== null ||
	(polled.result !== null && canRecheck(polled.result, polled.streak));

// Polls flowDraft every 2 s while keepPolling (stops after IDLE_POLLS idle results in a row, on Done, on
// Failed and on unmount); recheck resets the streak. A null threadId polls nothing.
export const useDraft = (
	trackerId: string,
	threadId: string | null,
): DraftPoll => {
	const rpc = useRpc<typeof rpcContract>();
	const [round, setRound] = useState(0);
	const [polled, setPolled] = useState<Polled | null>(null);
	const key = threadId === null ? null : `${threadId}#${round}`;

	useEffect(() => {
		if (key === null || threadId === null) {
			return;
		}

		return pollDraft(
			() => rpc.call("flowDraft", { trackerId, threadId }),
			(result, streak, error) => setPolled({ key, result, streak, error }),
		);
	}, [rpc, trackerId, threadId, key]);

	const current = polled?.key === key ? polled : null;

	return {
		result: current?.result ?? null,
		error: current?.error ?? null,
		canRecheck: current !== null && recheckable(current),
		recheck: () => setRound((value) => value + 1),
	};
};
