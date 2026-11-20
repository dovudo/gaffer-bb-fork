import { useRpc } from "@get-bb/plugin-sdk/app";
import { useCallback, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import { reviewerNotice } from "../../src/ui/index.js";
import { Button, messageOf } from "../shared/index.js";
import { usePolled } from "./use-polled.js";

// A plugin-level notice above the board while a reviewer is down (ADR 0076): what is wrong, what to do, and
// «Проверить снова», which probes the reviewer now. Nothing while every reviewer works.
export const ReviewerNotice = () => {
	const rpc = useRpc<typeof rpcContract>();
	const read = useCallback(() => rpc.call("reviewers", {}), [rpc]);
	const { value, setValue } = usePolled(read);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const notice = value ? reviewerNotice(value) : null;

	if (notice === null) {
		return null;
	}

	const probe = async () => {
		setBusy(true);
		setError(null);

		try {
			const next = await rpc.call("reviewersProbe", {});

			setValue(next);

			if (next.down.length > 0) {
				setError("Проверка не прошла: ревьюер всё ещё недоступен.");
			}
		} catch (cause) {
			setError(messageOf(cause));
		} finally {
			setBusy(false);
		}
	};

	return (
		<section
			role="status"
			aria-label="Ревьюер недоступен"
			className={`mx-3 mt-2 flex flex-wrap items-start gap-2 rounded-md border px-3 py-2 text-[13px] ${notice.both ? "border-red-500/40 bg-red-500/10" : "border-amber-400/40 bg-amber-400/10"}`}
		>
			<div className="min-w-0 flex-1 space-y-0.5">
				<p>{notice.title}</p>
				<p className="text-[12px] text-muted-foreground">{notice.fix}</p>
				{error && <p className="text-[12px] text-red-500">{error}</p>}
			</div>
			<Button
				tone="ghost"
				loading={busy}
				disabled={busy}
				onClick={() => void probe()}
			>
				Проверить снова
			</Button>
		</section>
	);
};
