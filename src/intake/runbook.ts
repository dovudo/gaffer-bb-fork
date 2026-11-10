import { RUNBOOK_LIMIT } from "../settings/index.js";

// The text of the heading and body an accepted interview adds to the project runbook (ADR 0055).
export const runbookAddition = (key: string, date: string, text: string) =>
	`## Added by interview ${key} ${date}\n\n${text}`;

// The project runbook with the interview's addition appended, or null when there is nothing to add: the brief
// has no runbook, or the project runbook already contains it (a repeated approval changes nothing).
export const appendedRunbook = (
	current: string | null,
	proposed: string | null,
	key: string,
	date: string,
): string | null => {
	const addition = proposed?.trim();

	if (!addition || current?.includes(addition)) {
		return null;
	}

	const block = runbookAddition(key, date, addition);

	return current?.trim() ? `${current.trimEnd()}\n\n${block}` : block;
};

// Whether the appended runbook still fits the setting; the approval is refused before it creates anything.
export const fitsRunbook = (runbook: string) => runbook.length <= RUNBOOK_LIMIT;
