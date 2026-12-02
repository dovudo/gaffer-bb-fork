import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { DecidedData, InboxData } from "../../src/board/ui.js";
import { decidedLine } from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";

// The Inbox (ADR 0073): fetched on mount and on gaffer-changed; each action shows what it did in `notice`.
export const useInbox = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [inbox, setInbox] = useState<InboxData | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	// A sync asked here; the server's `running` only shows once the Inbox is read again.
	const [syncing, setSyncing] = useState(false);

	const refresh = useCallback(async () => {
		try {
			setInbox(await rpc.call("inbox", {}));
		} catch {
			// No sync on this server: the section stays hidden.
			setInbox(null);
		}
	}, [rpc]);

	useEffect(() => {
		void refresh();
	}, [refresh]);
	useRealtime("gaffer-changed", () => void refresh());

	const act = async (call: () => Promise<DecidedData | InboxData>) => {
		setBusy(true);
		setNotice(null);

		try {
			const result = await call();

			if ("items" in result) {
				setInbox(result);
			} else {
				setNotice(decidedLine(result));
				await refresh();
			}
		} catch (cause) {
			setNotice(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return {
		inbox,
		notice,
		busy,
		syncing,
		sync: async () => {
			setSyncing(true);
			await act(() => rpc.call("inboxSync", {}));
			setSyncing(false);
		},
		accept: (identifiers: string[], projectId: string | null) =>
			act(() => rpc.call("inboxAccept", { identifiers, projectId })),
		acceptStarted: (projectId: string | null) =>
			act(() => rpc.call("inboxAcceptStarted", { projectId })),
		dismiss: (identifiers: string[]) =>
			act(() => rpc.call("inboxDismiss", { identifiers })),
	};
};

export type InboxState = ReturnType<typeof useInbox>;
