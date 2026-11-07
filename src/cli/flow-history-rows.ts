import type { TaskPin } from "../store/index.js";
import type { VersionEntry } from "../versions/index.js";
import { table } from "./format.js";

const countOf = (pins: TaskPin[], id: number | null): number =>
	pins.filter((pin) => pin.flowVersionId === id).length;

const stateOf = (active: boolean, issue: string | null): string =>
	[active ? "active" : "", issue === null ? "" : `invalid: ${issue}`]
		.filter((part) => part !== "")
		.join("; ");

// Builtin first; TASKS includes closed tasks (ADR 0030).
export const historyTable = (
	versions: VersionEntry[],
	pins: TaskPin[],
): string => {
	const latest = versions.at(-1)?.id ?? null;
	const builtin = [
		"builtin",
		"",
		countOf(pins, null),
		stateOf(latest === null, null),
	];
	const stored = versions.map((entry) => [
		entry.version,
		entry.createdAt,
		countOf(pins, entry.id),
		stateOf(entry.id === latest, entry.issue),
	]);

	return table(
		["VERSION", "CREATED", "TASKS", "STATE"],
		[builtin, ...stored],
		"",
	);
};
