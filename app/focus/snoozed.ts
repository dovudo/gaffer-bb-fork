import { isIdList, liveSnoozes, type StartRow } from "../../src/ui/index.js";
import { readPersisted, usePersistentState } from "../shared/index.js";

// The start questions put off with «Отложить» (ADR 0091), by proposal id, in this browser.
const KEY = "focusSnoozed";

export const readSnoozed = () => readPersisted<string[]>(KEY, [], isIdList);

export const useSnoozed = (rows: readonly StartRow[]) => {
	const [snoozed, setSnoozed] = usePersistentState<string[]>(KEY, [], isIdList);

	return {
		snoozed,
		// Ids whose proposal was decided meanwhile are dropped on the next write.
		snooze: (proposalIds: readonly string[]) =>
			setSnoozed((before) => [...liveSnoozes(before, rows), ...proposalIds]),
		unsnooze: () => setSnoozed([]),
	};
};
