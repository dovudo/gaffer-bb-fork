import type { Store } from "../store/index.js";

export const setLabels = (
	store: Store,
	taskId: string,
	names: readonly string[],
) => {
	const current = store.listTaskLabels(taskId);

	for (const name of current) {
		if (!names.includes(name)) {
			store.removeLabel(taskId, name);
		}
	}

	for (const name of names) {
		if (!current.includes(name)) {
			store.addLabel(taskId, name);
		}
	}
};
