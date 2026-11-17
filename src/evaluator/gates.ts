import type { Contract } from "../contract/index.js";
import { PROGRESS_SECTIONS } from "../prompt/autonomy.js";

// What the builder wrote under `Needs owner` in the last round of PROGRESS.md (ADR 0056), or null when it wrote
// nothing (or only "none", also with a remark after it). Whatever is there is work a person must still do: an action the builder did not
// perform because it is gated, or a doubt about the goal.
const ROUND_LINE = /^\s*(?:[#>*\s-]*)round\s+\d+\s*[:.-]/i;
const EMPTY =
	/^(?:none|nothing|n\/a|na|no|nil|empty|-+|—|–|\.+|\(none\)|\(nothing\))\.?$/i;
// "none" with a remark after it: `none (a non-blocking question was sent)`, `Nothing. The rest is done`,
// `n/a - see notes`. A word that goes on as a sentence ("No access to the server") is not one.
const EMPTY_THEN =
	/^(?:none|nothing|n\/a|na|no|nil|empty|-+|—|–)\s*(?:[(.;:,!]|[-—–]\s|$)/i;
const OWNER = "needs owner";
const escaped = (name: string) =>
	name.replace(/[()]/g, "\\$&").replace(/ /g, "\\s+");
// A section heading: `## Needs owner`, `Needs owner:`, `**Needs owner:** text`. A list item is never one.
const HEADING = new RegExp(
	`^\\s*(?:#{1,6}\\s*)?(?:\\*\\*|__)?(${PROGRESS_SECTIONS.map(escaped).join("|")})(?:(?:\\*\\*|__)?\\s*:\\s*(?:\\*\\*|__)?|(?:\\*\\*|__)?\\s*$)(.*)$`,
	"i",
);
const LIST_ITEM = /^\s*(?:[-+]|\*(?!\*)|\d+[.)])\s+/;

const sectionOf = (line: string): { name: string; rest: string } | null => {
	const found = LIST_ITEM.test(line) ? null : HEADING.exec(line);

	return found
		? {
				name: (found[1] ?? "").replace(/\s+/g, " ").toLowerCase(),
				rest: (found[2] ?? "").trim(),
			}
		: null;
};

const bare = (line: string) =>
	line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").trim();

// "none" however it is dressed: `**none**`, `(none)`, `- none.`
const isEmpty = (line: string) =>
	line === "" || EMPTY.test(line.replace(/[*_`]/g, "").trim());

export const neededFromOwner = (progress: string | null): string | null => {
	if (progress === null) {
		return null;
	}

	const lines = progress.split(/\r?\n/);
	const last = lines.reduce(
		(at, line, index) => (ROUND_LINE.test(line) ? index : at),
		0,
	);
	const block = lines.slice(last);
	const found: string[] = [];
	let inside = false;

	for (const line of block) {
		const section = sectionOf(line);

		if (section || /^\s*#{1,6}\s/.test(line)) {
			inside = section?.name === OWNER;

			if (inside && section?.rest) {
				found.push(bare(section.rest));
			}

			continue;
		}

		if (inside) {
			found.push(bare(line));
		}
	}

	const text = found.filter((line) => !isEmpty(line));
	const first = (text[0] ?? "").replace(/[*_`]/g, "").trim();

	return text.length > 0 && !EMPTY_THEN.test(first) ? text.join("\n") : null;
};

// Why a task the evaluator passed still needs a person even though the evaluator did not set `gate`, or null.
// The two cases the code can see for itself: the builder left something under `Needs owner`, or the contract
// has gates and there is no PROGRESS.md to show that none was prepared (ADR 0056).
export const gateFound = (
	contract: Contract,
	progress: string | null,
): string | null => {
	const owner = neededFromOwner(progress);

	if (owner !== null) {
		return `the builder left work for the owner: ${owner.replace(/\s+/g, " ").slice(0, 200)}`;
	}

	return contract.gates.length > 0 && progress === null
		? "the contract has gates and there is no PROGRESS.md showing that none was prepared"
		: null;
};
