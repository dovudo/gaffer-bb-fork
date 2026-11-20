import { plainProblems } from "../briefer/plain.js";
import { KEY_PATTERN } from "../briefer/plain-rules.js";

// Code the owner should not have to read in a question Hermes wrote: text in backticks, a file path or file name
// with its line numbers, a dotted or snake_case name. Ticket ids stay: Hermes names its tasks by them.
const CODE: readonly RegExp[] = [
	/`[^`]*`?/g,
	/[~.\w-]*[A-Za-z][\w.-]*\/[\w./-]+(?::\d+(?:[-–]\d+)?)?/g,
	/\b[\w-]+(?:\.[\w-]+)*\.(?:ts|tsx|js|mjs|cjs|json|md|py|sql|ya?ml|sh|css|html|toml|lock|txt|csv|env)(?::\d+(?:[-–]\d+)?)?\b/gi,
	/\b[A-Za-z_]\w*\.[A-Za-z_]\w*(?:\.\w+)*(?::\d+(?:[-–]\d+)?)?\b/g,
	/\b[A-Za-z0-9]+_[A-Za-z0-9_]+\b/g,
];

// A preposition left with nothing after it once the code is gone: «проверкой в ?» → «проверкой?».
const DANGLING =
	/\s+(?:в|во|на|из|с|со|к|ко|по|для|у|о|об|от|при|про|над|под)(?=\s*(?:[?.!,:;)]|$))/giu;

const tidy = (text: string) =>
	text
		.replace(/\(\s*\)/g, "")
		.replace(DANGLING, "")
		.replace(/\s+([?.!,:;)])/g, "$1")
		.replace(/\s{2,}/g, " ")
		.trim();

// The text as the owner should read it (ADR 0071 cards, the briefer's plain check of ADR 0069): unchanged when it
// passes the check (ticket ids allowed), else with the code taken out; `cleaned` says the original differs.
export const plainCleaned = (
	text: string,
): { text: string; cleaned: boolean } => {
	const masked = text.replace(KEY_PATTERN, " ");

	if (plainProblems("text", masked, new Set()).length === 0) {
		return { text, cleaned: false };
	}

	const next = tidy(
		CODE.reduce((left, pattern) => left.replace(pattern, " "), text),
	);

	return next === "" || next === text.trim()
		? { text, cleaned: false }
		: { text: next, cleaned: true };
};
