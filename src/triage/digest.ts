import { taskLink } from "../notify/index.js";

const SHOWN = 6;

// One message at the end of a run that left proposals.
export const digestMessage = (keys: readonly string[]) => {
	const shown = keys.slice(0, SHOWN).join(", ");
	const more = keys.length > SHOWN ? ` +${keys.length - SHOWN}` : "";

	return {
		title: `Triage: ${keys.length} unfinished found, proposals wait for you (${shown}${more})`,
		body: `Open the Needs you lane · ${taskLink(keys[0] ?? "")}`,
	};
};
