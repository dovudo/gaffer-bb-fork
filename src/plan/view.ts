import type { Plan, PlanRecord, PlanTask } from "./types.js";
import { PlanStatus } from "./types.js";

export type PlanItem = PlanTask & {
	// How many tasks sit above it in the dependency chain, for indenting the list.
	depth: number;
	// The task's key once the plan is approved.
	key: string | null;
};

export type PlanView = {
	status: PlanStatus;
	round: number;
	goal: string;
	notes: string;
	feedback: string | null;
	error: string | null;
	model: string | null;
	summary: string | null;
	tasks: PlanItem[];
	// A person may still edit the plan: it is waiting for review.
	editable: boolean;
};

const depthsOf = (plan: Plan): Map<string, number> => {
	const byRef = new Map(plan.tasks.map((task) => [task.ref, task]));
	const depths = new Map<string, number>();

	const depthOf = (ref: string, trail: string[]): number => {
		const known = depths.get(ref);

		if (known !== undefined) {
			return known;
		}

		const task = byRef.get(ref);
		const next = trail.includes(ref) || !task ? [] : task.dependsOn;
		const depth = next.length
			? 1 + Math.max(...next.map((dep) => depthOf(dep, [...trail, ref])))
			: 0;

		depths.set(ref, depth);

		return depth;
	};

	for (const task of plan.tasks) {
		depthOf(task.ref, []);
	}

	return depths;
};

// The plan as the board shows it: tasks in dependency order (roots first, stable inside a level).
export const planView = (
	record: PlanRecord,
	keyOf: (ref: string) => string | null,
): PlanView => {
	const draft = record.draft;
	const depths = draft ? depthsOf(draft) : new Map<string, number>();
	const tasks = (draft?.tasks ?? [])
		.map((task) => ({
			...task,
			depth: depths.get(task.ref) ?? 0,
			key: keyOf(task.ref),
		}))
		.sort((left, right) => left.depth - right.depth);

	return {
		status: record.status,
		round: record.round,
		goal: record.goal,
		notes: record.notes,
		feedback: record.feedback,
		error: record.error,
		model: record.model
			? `${record.model.provider}/${record.model.model}`
			: null,
		summary: draft?.summary ?? null,
		tasks,
		editable: record.status === PlanStatus.Review,
	};
};
