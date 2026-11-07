import type { FlowDraft } from "../../src/board/ui.js";
import { keepPolling, nextIdleStreak } from "../../src/ui/index.js";
import { messageOf } from "../shared/index.js";

const POLL_MS = 2000;

// useDraft's last answer, tagged with its poll run (`<threadId>#<round>`).
export interface Polled {
	key: string;
	result: FlowDraft | null;
	streak: number;
	error: string | null;
}

// Calls `fetch` now and every 2 s while keepPolling; an RPC error stops it. Returns the stop function,
// after which nothing is reported.
export const pollDraft = (
	fetch: () => Promise<FlowDraft>,
	report: (
		result: FlowDraft | null,
		streak: number,
		error: string | null,
	) => void,
): (() => void) => {
	let active = true;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let streak = 0;

	const poll = async () => {
		try {
			const result = await fetch();

			if (active) {
				streak = nextIdleStreak(result, streak);
				report(result, streak, null);
				timer = keepPolling(result, streak)
					? setTimeout(() => void poll(), POLL_MS)
					: undefined;
			}
		} catch (cause) {
			if (active) {
				report(null, streak, messageOf(cause));
			}
		}
	};

	void poll();

	return () => {
		active = false;
		clearTimeout(timer);
	};
};
