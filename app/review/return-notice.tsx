import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import type { BoardRow } from "../../src/board/ui.js";
import { returnLine } from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";

// The notice on a card the check before Review sent back to work (ADR 0083), with «×» to dismiss it. It stays
// until the task reaches Review again. `relative` paints it above the card's click cover.
export const ReturnNotice = (props: { row: BoardRow }) => {
	const rpc = useRpc<typeof rpcContract>();
	const [error, setError] = useState<string | null>(null);
	const notice = props.row.reviewReturn;

	if (!notice) {
		return null;
	}

	const dismiss = () =>
		rpc
			.call("reviewReturnDismiss", { key: props.row.key })
			.then(() => setError(null))
			.catch((cause: unknown) => setError(messageOf(cause)));

	return (
		<div className="relative flex items-start gap-1 rounded border border-orange-300/60 bg-orange-400/10 px-1.5 py-1 text-[11.5px] leading-snug text-orange-700">
			<span className="flex-1">
				{returnLine(notice)}
				{error && <span className="block text-red-500">{error}</span>}
			</span>
			<button
				type="button"
				aria-label="Скрыть уведомление"
				title="Скрыть уведомление"
				onClick={() => void dismiss()}
				className="rounded px-1 hover:bg-orange-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
			>
				×
			</button>
		</div>
	);
};
