import { type BoardRow, Column, Stage } from "../../src/board/ui.js";
import type { Approval } from "./types/index.js";

// How long an approved card may sit in review before the board gives up on it.
export const APPROVE_TIMEOUT_MS = 15_000;
export const PAUSED_REASON = "gaffer paused — merge starts on resume";
export const TIMEOUT_REASON = "approval not picked up yet; it stays recorded";
// How long a card stays highlighted after gaffer changed its status.
export const HIGHLIGHT_MS = 1_500;

type Approvals = Readonly<Record<string, Approval>>;

// `rows` with every approved, not refused card shown in Merging until the server moves it. Grouping keys
// on `stage`, so the card gets stage merging as well as column Merging (ADR 0022).
export const withApprovals = (rows: BoardRow[] | null, approvals: Approvals) =>
	rows === null
		? null
		: rows.map((row) =>
				approvals[row.key] !== undefined &&
				approvals[row.key]?.reason === undefined
					? { ...row, stage: Stage.Merging, column: Column.Merging }
					: row,
			);

// Keys of approvals still waiting for the merge; their cards cannot be dragged.
export const lockedKeys = (approvals: Approvals) =>
	new Set(
		Object.keys(approvals).filter(
			(key) => approvals[key]?.reason === undefined,
		),
	);

// `approvals` without the tasks that left review; the same object when none did.
export const pruneApprovals = (
	approvals: Approvals,
	rows: readonly BoardRow[],
) => {
	const stale = Object.keys(approvals).filter(
		(key) => rows.find((row) => row.key === key)?.status !== Stage.Review,
	);

	if (stale.length === 0) {
		return approvals;
	}

	const next = { ...approvals };

	for (const key of stale) {
		delete next[key];
	}

	return next;
};
