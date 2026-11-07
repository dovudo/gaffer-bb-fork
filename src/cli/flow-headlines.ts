import { ApplyMode } from "../versions/index.js";
import { drainNote } from "./flow-hints.js";

export const versionName = (version: number | null): string =>
	version === null ? "the built-in kanban" : `version ${version}`;

const withDrain = (headline: string, prefix: string, mode: ApplyMode) =>
	mode === ApplyMode.Drain ? `${headline}; ${drainNote(prefix)}` : headline;

export const applyHeadline = (
	prefix: string,
	version: number,
	mode: ApplyMode,
): string =>
	withDrain(
		`Applied flow version ${version} to ${prefix} (${mode})`,
		prefix,
		mode,
	);

export const rollbackHeadline = (
	prefix: string,
	target: number | null,
	version: number,
	mode: ApplyMode,
): string =>
	withDrain(
		`Rolled back ${prefix} to ${versionName(target)} as version ${version} (${mode})`,
		prefix,
		mode,
	);
