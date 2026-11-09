import { createGoal } from "../engine/index.js";
import {
	editTask,
	PlanStatus,
	planView,
	readRecord,
	removeTask,
	updateRecord,
} from "../plan/index.js";
import { requireTaskByKey } from "./detail.js";
import { requireEngine } from "./guard.js";
import type { BoardPorts } from "./types.js";

const viewOf = (ports: BoardPorts, key: string) => {
	const task = requireTaskByKey(ports, key);
	const record = readRecord(ports.store, task.id);

	if (!record) {
		return { task, record: null, view: null };
	}

	const view = planView(record, (ref) => {
		const id = ports.store.planChildId(task.id, ref);

		return (id && ports.store.getTaskById(id)?.key) || null;
	});

	return { task, record, view };
};

const requireView = (ports: BoardPorts, key: string) => {
	const { view } = viewOf(ports, key);

	if (!view) {
		throw new Error(`Gaffer: ${key} has no plan`);
	}

	return view;
};

// Only a plan waiting for review is edited: while it is written or after approval the draft is not the person's.
const editable = (ports: BoardPorts, key: string) => {
	const found = viewOf(ports, key);

	if (!found.record || !found.view) {
		throw new Error(`Gaffer: ${key} has no plan`);
	}

	if (found.record.status !== PlanStatus.Review || !found.record.draft) {
		throw new Error(`Gaffer: the plan of ${key} is not waiting for review`);
	}

	return { ...found, record: found.record, draft: found.record.draft };
};

export const planHandlers = (ports: BoardPorts) => ({
	planCreate: async (input: {
		tracker: string;
		goal: string;
		notes?: string | undefined;
		title?: string | undefined;
	}) => {
		const task = await createGoal(requireEngine(ports), ports.store, {
			projectId: input.tracker,
			goal: input.goal,
			notes: input.notes,
			title: input.title,
		});

		ports.changed();

		return { key: task.key };
	},
	planGet: async (input: { key: string }) => viewOf(ports, input.key).view,
	planEdit: async (input: {
		key: string;
		ref: string;
		title?: string | undefined;
		description?: string | undefined;
	}) => {
		const { task, draft } = editable(ports, input.key);

		updateRecord(ports.store, task.id, (record) => ({
			...record,
			draft: editTask(draft, input.ref, input),
		}));
		ports.changed();

		return requireView(ports, input.key);
	},
	planRemove: async (input: {
		key: string;
		ref: string;
		rewire?: boolean | undefined;
	}) => {
		const { task, draft } = editable(ports, input.key);
		const removed = removeTask(draft, input.ref, input.rewire === true);

		if (!removed.ok) {
			throw new Error(`Gaffer: ${removed.error}`);
		}

		updateRecord(ports.store, task.id, (record) => ({
			...record,
			draft: removed.plan,
		}));
		ports.changed();

		return requireView(ports, input.key);
	},
});
