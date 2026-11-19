import { cycleText } from "./deps.js";

export const plainCycles = (text: string) =>
	text.replace(/dependency cycle: ([^;]+)/g, (_match, chain: string) =>
		cycleText(chain.trim().split(" -> ")),
	);

const STOP_TITLES: [RegExp[], string][] = [
	[[/conflict/i, /rebas|merge/i], "Merge failed: conflict with main"],
	[[/waits for .* remove one Depends-on line/], "The dependencies form a loop"],
	[[/Depends-on|depends on/], "A dependency is broken"],
	[[/attempts failed/], "Every attempt failed"],
	[[/asked for changes \d+ times/], "Too many change requests"],
	[[/^verify failed after rebasing/], "Checks failed after updating from main"],
	[[/^verify failed/], "The project's checks failed"],
	[[/^verify did not run/], "The checks could not reach the project's machine"],
	[[/^push to/], "Push to main was rejected"],
	[[/branch moved after review/], "The branch changed after your review"],
];

export const explainStop = (stored: string) => {
	const body = plainCycles(stored);
	const found = STOP_TITLES.find(([patterns]) =>
		patterns.every((pattern) => pattern.test(body)),
	);

	return { title: found?.[1] ?? "Gaffer stopped and needs you", body };
};

// The reason as the banner's paragraphs: its "; "-joined parts, or the whole text when it carries several
// lines (a check's output in a code block must stay in one piece).
export const reasonParts = (body: string): string[] =>
	body.includes("\n") ? [body] : body.split("; ");

export const showsConflictActions = (
	ledger: { conflictStop?: number | null } | null | undefined,
) => !!ledger?.conflictStop;
