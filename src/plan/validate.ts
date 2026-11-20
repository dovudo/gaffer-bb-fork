import { overlapErrors } from "./overlap.js";
import { proposedPlan } from "./schema.js";
import type { Checked, PlanTask } from "./types.js";

// The first dependency cycle as `a -> b -> a`, or null. Refs that do not exist are skipped.
export const findCycle = (tasks: readonly PlanTask[]): string | null => {
	const deps = new Map(tasks.map((task) => [task.ref, task.dependsOn]));
	const state = new Map<string, "open" | "done">();
	const path: string[] = [];

	const visit = (ref: string): string | null => {
		if (state.get(ref) === "done") {
			return null;
		}

		if (state.get(ref) === "open") {
			return [...path.slice(path.indexOf(ref)), ref].join(" -> ");
		}

		state.set(ref, "open");
		path.push(ref);

		for (const next of deps.get(ref) ?? []) {
			const found = deps.has(next) ? visit(next) : null;

			if (found) {
				return found;
			}
		}

		path.pop();
		state.set(ref, "done");

		return null;
	};

	for (const task of tasks) {
		const found = visit(task.ref);

		if (found) {
			return found;
		}
	}

	return null;
};

const linkErrors = (tasks: readonly PlanTask[]): string[] => {
	const errors: string[] = [];
	const refs = new Set<string>();

	for (const task of tasks) {
		if (refs.has(task.ref)) {
			errors.push(`ref "${task.ref}" is used by more than one task`);
		}

		refs.add(task.ref);
	}

	for (const task of tasks) {
		const seen = new Set<string>();

		for (const dep of task.dependsOn) {
			if (dep === task.ref) {
				errors.push(`task "${task.ref}" depends on itself`);
			} else if (!refs.has(dep)) {
				errors.push(
					`task "${task.ref}" depends on "${dep}", which is not a ref`,
				);
			} else if (seen.has(dep)) {
				errors.push(`task "${task.ref}" lists "${dep}" twice`);
			}

			seen.add(dep);
		}
	}

	return errors;
};

// The whole contract of a proposed plan: shape, unique refs, known dependencies, no cycle, at most
// `maxTasks` tasks, and no two tasks that change the same area without a dependency between them (ADR 0078).
// Every problem is returned, so the planner can fix them in one go.
export const validatePlan = (input: unknown, maxTasks: number): Checked => {
	const parsed = proposedPlan.safeParse(input);

	if (!parsed.success) {
		return {
			ok: false,
			errors: parsed.error.issues.map(
				(issue) => `${issue.path.join(".") || "plan"}: ${issue.message}`,
			),
		};
	}

	const { tasks } = parsed.data;
	const errors = linkErrors(tasks);

	if (tasks.length > maxTasks) {
		errors.push(`${tasks.length} tasks; at most ${maxTasks} are allowed`);
	}

	const cycle = errors.length === 0 ? findCycle(tasks) : null;

	if (cycle) {
		errors.push(`dependency cycle: ${cycle}`);
	}

	if (errors.length === 0) {
		errors.push(...overlapErrors(tasks));
	}

	return errors.length === 0
		? { ok: true, plan: parsed.data }
		: { ok: false, errors };
};

// Tasks with their dependencies before them; the plan is acyclic, so this always lists every task.
export const inOrder = (tasks: readonly PlanTask[]): PlanTask[] => {
	const placed = new Set<string>();
	const ordered: PlanTask[] = [];

	while (ordered.length < tasks.length) {
		const ready = tasks.filter(
			(task) =>
				!placed.has(task.ref) && task.dependsOn.every((dep) => placed.has(dep)),
		);

		if (ready.length === 0) {
			throw new Error("the plan has a dependency cycle");
		}

		for (const task of ready) {
			placed.add(task.ref);
			ordered.push(task);
		}
	}

	return ordered;
};
