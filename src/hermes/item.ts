import type { HermesLink } from "../store/index.js";
import type { HermesDeps } from "./deps.js";
import { reviewItem } from "./schema.js";
import type { HermesItem } from "./types.js";

const MAX_TITLE = 200;

// The stored card of a link; a row written by another version that no longer parses reads as none.
export const itemOf = (link: HermesLink): HermesItem | null => {
	try {
		const checked = reviewItem.safeParse(JSON.parse(link.item));

		return checked.success ? checked.data : null;
	} catch {
		return null;
	}
};

export const titleOf = (item: HermesItem) => {
	const title =
		item.title.trim() || item.goal.trim() || `Hermes ${item.sessionId}`;

	return title.length > MAX_TITLE ? `${title.slice(0, MAX_TITLE - 1)}…` : title;
};

// Keeps what a review read at `readAt` says of a card, unless the owner acted from Gaffer at or after that read
// (then the read may be older than what Gaffer knows). Returns whether it was kept.
export const remember = (
	deps: Pick<HermesDeps, "store" | "now">,
	link: HermesLink,
	item: HermesItem,
	readAt: number,
) => {
	if (link.actedAt !== null && link.actedAt >= readAt) {
		return false;
	}

	deps.store.setHermesItem(link.sessionId, JSON.stringify(item), deps.now());

	const task = deps.store.getTaskById(link.taskId);

	if (task && task.title !== titleOf(item)) {
		deps.store.updateTask(task.id, { title: titleOf(item) });
	}

	return true;
};
