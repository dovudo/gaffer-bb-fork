import { useRpc } from "@get-bb/plugin-sdk/app";
import { type ReactNode, useCallback, useState } from "react";
import type { rpcContract } from "../../src/board/index.js";
import {
	healthBlocking,
	healthLines,
	reviewerNotice,
} from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";
import { HealthPanel } from "./health-panel.js";
import { ReviewerFix } from "./reviewer-fix.js";
import { usePolled } from "./use-polled.js";

// One thing that is wrong, as the notices line shows it: one sentence, red when it stops tasks, and what opens
// under it.
export type Notice = {
	id: string;
	text: string;
	blocking: boolean;
	detail: ReactNode;
};

// The engine and the project machines (ADR 0076): a notice while something is in trouble.
const useHealthNotice = (): Notice | null => {
	const rpc = useRpc<typeof rpcContract>();
	const read = useCallback(() => rpc.call("health", {}), [rpc]);
	const { value } = usePolled(read);
	const lines = value ? healthLines(value) : [];

	return value === null || lines.length === 0
		? null
		: {
				id: "health",
				text: lines.join(" · "),
				blocking: healthBlocking(value),
				detail: <HealthPanel view={value} />,
			};
};

// A reviewer that is down (ADR 0076): what is wrong, what to do, and «Проверить снова».
const useReviewerNotice = (): Notice | null => {
	const rpc = useRpc<typeof rpcContract>();
	const read = useCallback(() => rpc.call("reviewers", {}), [rpc]);
	const { value, setValue } = usePolled(read);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const notice = value ? reviewerNotice(value) : null;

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

	return notice === null
		? null
		: {
				id: "reviewer",
				text: notice.title,
				blocking: notice.both,
				detail: (
					<ReviewerFix
						fix={notice.fix}
						error={error}
						busy={busy}
						probe={() => void probe()}
					/>
				),
			};
};

// Every notice that has something to say now, the health of the engine first; a notice with no words is none, so
// the strip is never drawn empty (phase E).
export const useNotices = (): Notice[] =>
	[useHealthNotice(), useReviewerNotice()].filter(
		(notice): notice is Notice => notice !== null && notice.text.trim() !== "",
	);
