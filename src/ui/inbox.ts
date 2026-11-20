import { LinearStateType } from "../sync/types.js";
import { relativeTime } from "./relative-time.js";

// The Inbox of Sync boards (ADR 0073), as the app reads it (RPC `inbox`); only what the section needs.
type Item = {
	identifier: string;
	stateType: string;
	project: { id: string; prefix: string } | null;
};

type Last = {
	at: number;
	counts: { created: number; pending: number } | null;
	failure: { message: string } | null;
} | null;

export const INBOX_TITLE = "Входящие";

// The line under the header: when Linear was last read and what came of it, or why it failed.
export const inboxSyncLine = (last: Last, running: boolean, now: number) => {
	if (running) {
		return "Linear: синхронизирую…";
	}

	if (last === null) {
		return "Linear: ещё не синхронизирован";
	}

	if (last.failure) {
		return `Linear: ${last.failure.message}`;
	}

	return `Linear: ${relativeTime(last.at, now)}, новых ${last.counts?.created ?? 0}`;
};

// The suggestions «Взять все начатые» takes.
export const startedItems = <Value extends Item>(items: readonly Value[]) =>
	items.filter((item) => item.stateType === LinearStateType.Started);

// Why «В бэклог» cannot go for these suggestions; null when it can. `projectId` is the picker's (null: each
// item's team's project).
export const acceptBlocked = (
	items: readonly Item[],
	projectId: string | null,
): string | null => {
	if (items.length === 0) {
		return "ничего не выбрано";
	}

	const lost = items.filter(
		(item) => projectId === null && item.project === null,
	);

	return lost.length > 0
		? `выберите проект: ${lost.map((item) => item.identifier).join(", ")} не связаны ни с одним проектом`
		: null;
};

// What a decision did, for the toast.
export const decidedLine = (decided: {
	accepted: { key: string }[];
	dismissed: string[];
	failed: { message: string }[];
}) => {
	const parts = [
		decided.accepted.length > 0
			? `в бэклоге: ${decided.accepted.map((item) => item.key).join(", ")}`
			: "",
		decided.dismissed.length > 0 ? `не нужно: ${decided.dismissed.length}` : "",
		decided.failed.length > 0
			? `не вышло: ${decided.failed[0]?.message ?? ""}`
			: "",
	];

	return parts.filter(Boolean).join("; ");
};
