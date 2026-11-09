import { type ApplyItem, DEFAULT_DAYS } from "../import/index.js";
import type { ImportService } from "../import/service.js";
import { isAllTracker } from "./all-tracker.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): ImportService => {
	if (!ports.imports) {
		throw new Error("Gaffer: triage of unfinished threads is unavailable");
	}

	return ports.imports;
};

// Each item names a real project; "all" and unknown ids are refused before anything is created.
const checked = (ports: BoardPorts, items: readonly ApplyItem[]) => {
	for (const item of items) {
		if (isAllTracker(item.tracker) || !ports.store.getProject(item.tracker)) {
			throw new Error(
				`Gaffer: pick a project for ${item.threadId} (not "All projects")`,
			);
		}
	}

	return items;
};

export const importHandlers = (ports: BoardPorts) => ({
	importScan: async (input: { days?: number | undefined }) =>
		need(ports).scan(input.days ?? DEFAULT_DAYS),
	importAnalyze: async (input: { days?: number | undefined }) =>
		need(ports).analyse(input.days ?? DEFAULT_DAYS),
	importRun: async () => need(ports).last(),
	importApply: async (input: { items: ApplyItem[] }) => {
		const applied = await need(ports).apply(checked(ports, input.items));

		ports.changed();

		return applied;
	},
	importStart: async (input: { keys: string[] }) => {
		const result = await need(ports).start(input.keys);

		ports.changed();

		return result;
	},
});
