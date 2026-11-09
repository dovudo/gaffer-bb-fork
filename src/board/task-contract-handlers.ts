import { readStored, saveDraft } from "../contract/index.js";
import { requireTaskByKey } from "./detail.js";
import type { BoardPorts } from "./types.js";

const viewOf = (ports: BoardPorts, taskId: string) => {
	const stored = readStored(ports.store, taskId);

	return (
		stored && {
			...stored.contract,
			approvedAt: stored.approvedAt,
			updatedAt: stored.updatedAt,
		}
	);
};

export const taskContractHandlers = (ports: BoardPorts) => ({
	contractGet: async (input: { key: string }) =>
		viewOf(ports, requireTaskByKey(ports, input.key).id) ?? null,
	contractSave: async (input: { key: string; contract: unknown }) => {
		const task = requireTaskByKey(ports, input.key);
		const saved = saveDraft(ports.store, task.id, input.contract);

		if (!saved.ok) {
			throw new Error(`Gaffer: invalid contract: ${saved.errors.join("; ")}`);
		}

		ports.changed();

		const view = viewOf(ports, task.id);

		if (!view) {
			throw new Error(`Gaffer: the contract of ${input.key} was not saved`);
		}

		return view;
	},
});
