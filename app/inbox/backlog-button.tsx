import { useRpc } from "@get-bb/plugin-sdk/app";
import { useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { reviewRunLine } from "../../src/ui/index.js";
import { Button, messageOf } from "../shared/index.js";

// «Проверить бэклог» in the Backlog lane's header (ADR 0079): starts the backlog review now and says what it did.
export const BacklogReviewButton = () => {
	const rpc = useRpc<typeof rpcContract>();
	const [busy, setBusy] = useState(false);
	const [line, setLine] = useState<string | null>(null);

	const run = async () => {
		setBusy(true);

		try {
			setLine(reviewRunLine(await rpc.call("backlogReviewRun", {})));
		} catch (cause) {
			setLine(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return (
		<span className="flex min-w-0 items-center gap-2">
			<Button tone="ghost" loading={busy} onClick={() => void run()}>
				Проверить бэклог
			</Button>
			{line && (
				<span
					className="min-w-0 truncate text-[11px] text-muted-foreground"
					title={line}
				>
					{line}
				</span>
			)}
		</span>
	);
};
