import { attemptMarks } from "./attempts.js";
import { describe } from "./describe.js";
import type { RawEvent, TimelineGroup, TimelineItem } from "./types.js";

const SKIPPED = new Set(["merge-range", "retry"]);

const sameAsPrevious = (
	previous: TimelineItem | undefined,
	item: TimelineItem,
) =>
	previous !== undefined &&
	previous.title === item.title &&
	previous.actor === item.actor &&
	previous.detail === item.detail &&
	previous.runId === item.runId;

export const buildTimeline = (history: readonly RawEvent[]) => {
	const groups: TimelineGroup[] = [{ attempt: 0, items: [], threadId: null }];
	const marks = attemptMarks(history);

	history.forEach((raw, index) => {
		const mark = marks[index];

		if (!mark) {
			return;
		}
		if (mark.opens) {
			groups.push({ attempt: mark.attempt, items: [], threadId: null });
		}
		if (SKIPPED.has(raw.event) || mark.rebuildFailure) {
			return;
		}

		const described = describe(raw);
		const item: TimelineItem = {
			at: raw.at,
			...described,
			title:
				raw.event === "attempt-failed"
					? `Attempt ${Math.max(mark.attempt, 1)} failed`
					: described.title,
		};
		const group = groups[groups.length - 1];

		if (!group) {
			return;
		}

		group.threadId ??= item.threadId;

		if (!sameAsPrevious(group.items.at(-1), item)) {
			group.items.push(item);
		}
	});

	return groups.filter((group) => group.items.length > 0);
};

export const lastRunRef = (history: readonly RawEvent[]) => {
	const raw = [...history].reverse().find((entry) => entry.event === "run");

	if (!raw) {
		return null;
	}

	const { threadId, runId } = describe(raw);

	return { threadId, runId };
};

export const lastStopReason = (history: readonly RawEvent[]) => {
	for (let index = history.length - 1; index >= 0; index -= 1) {
		const raw = history[index];

		if (raw?.event === "claimed") {
			return null;
		}
		if (
			(raw?.event === "needs-human" || raw?.event === "broken-deps") &&
			raw.detail
		) {
			return raw.detail;
		}
	}

	return null;
};
