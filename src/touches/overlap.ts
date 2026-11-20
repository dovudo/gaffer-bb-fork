import { UNKNOWN_TOUCHES } from "./types.js";

type Areas = typeof UNKNOWN_TOUCHES | readonly string[];

const GLOB = /[*?[{]/;

type Area = { path: string; glob: boolean };

// `./src/a/` and `src/a` name the same area; a glob keeps only the literal part before its first wildcard.
const areaOf = (pattern: string): Area => {
	const clean = pattern.trim().replace(/^\.\//, "").replace(/^\/+/, "");
	const wildcard = clean.search(GLOB);

	return wildcard === -1
		? { path: clean.replace(/\/+$/, ""), glob: false }
		: { path: clean.slice(0, wildcard), glob: true };
};

// A plain path covers itself and what is under it; a glob covers everything that starts with its literal part.
const within = (path: string, area: Area) =>
	area.glob
		? path.startsWith(area.path)
		: path === area.path || path.startsWith(`${area.path}/`);

// Two globs meet when one literal part starts the other; otherwise one area must hold the other's path.
const meet = (left: Area, right: Area) =>
	left.glob && right.glob
		? left.path.startsWith(right.path) || right.path.startsWith(left.path)
		: within(left.path, right) || within(right.path, left);

// The first pattern of `left` that shares files with one of `right`, or null. Unknown areas never overlap.
// Conservative by design: two globs with a common literal start count as overlapping.
export const overlap = (
	left: Areas | null | undefined,
	right: Areas | null | undefined,
): string | null => {
	if (
		!left ||
		!right ||
		left === UNKNOWN_TOUCHES ||
		right === UNKNOWN_TOUCHES
	) {
		return null;
	}

	const others = right.map(areaOf);

	return (
		left.find((one) => others.some((other) => meet(areaOf(one), other))) ?? null
	);
};
