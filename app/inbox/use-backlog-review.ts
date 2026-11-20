import { useRealtime, useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useEffect, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BacklogCardView } from "../../src/board/ui.js";
import { messageOf } from "../shared/index.js";

const closedLine = (result: {
	closed: string[];
	failed: { key: string; message: string }[];
}) =>
	[
		result.closed.length > 0 ? `Закрыты: ${result.closed.join(", ")}` : "",
		...result.failed.map((item) => `${item.key} не закрыта: ${item.message}`),
	]
		.filter((line) => line !== "")
		.join("; ");

// The backlog review card (ADR 0079): fetched on mount and on gaffer-changed; hidden without the service.
export const useBacklogReview = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [card, setCard] = useState<BacklogCardView | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const refresh = useCallback(async () => {
		try {
			setCard(await rpc.call("backlogReview", {}));
		} catch {
			setCard(null);
		}
	}, [rpc]);

	useEffect(() => {
		void refresh();
	}, [refresh]);
	useRealtime("gaffer-changed", () => void refresh());

	const act = async (call: () => Promise<string | null>) => {
		setBusy(true);
		setNotice(null);

		try {
			setNotice(await call());
			await refresh();
		} catch (cause) {
			setNotice(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return {
		card,
		notice,
		busy,
		close: (taskIds: string[]) =>
			act(
				async () =>
					closedLine(await rpc.call("backlogReviewClose", { taskIds })) || null,
			),
		keep: (taskIds: string[]) =>
			act(async () => {
				await rpc.call("backlogReviewKeep", { taskIds });

				return null;
			}),
	};
};

export type BacklogReviewState = ReturnType<typeof useBacklogReview>;
