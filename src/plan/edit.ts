import type { Plan } from "./types.js";

export type RemoveResult =
	| { ok: true; plan: Plan }
	| { ok: false; error: string; dependents: string[] };

// A task other tasks depend on is not removed silently. `rewire: false` refuses and names them; `rewire: true`
// removes it and gives its dependents the removed task's own dependencies (they still wait for what it waited for).
export const removeTask = (
	plan: Plan,
	ref: string,
	rewire: boolean,
): RemoveResult => {
	const target = plan.tasks.find((task) => task.ref === ref);

	if (!target) {
		return { ok: false, error: `no task "${ref}" in the plan`, dependents: [] };
	}

	if (plan.tasks.length === 1) {
		return {
			ok: false,
			error: "a plan needs at least one task; ask for a rewrite instead",
			dependents: [],
		};
	}

	const dependents = plan.tasks
		.filter((task) => task.dependsOn.includes(ref))
		.map((task) => task.ref);

	if (dependents.length > 0 && !rewire) {
		return {
			ok: false,
			error: `"${ref}" is a dependency of ${dependents.join(", ")}; remove with rewiring to give them its dependencies`,
			dependents,
		};
	}

	const tasks = plan.tasks
		.filter((task) => task.ref !== ref)
		.map((task) =>
			task.dependsOn.includes(ref)
				? {
						...task,
						dependsOn: [
							...new Set(
								task.dependsOn.flatMap((dep) =>
									dep === ref ? target.dependsOn : [dep],
								),
							),
						],
					}
				: task,
		);

	return { ok: true, plan: { ...plan, tasks } };
};

export type Patch = {
	title?: string | undefined;
	description?: string | undefined;
};

export const editTask = (plan: Plan, ref: string, patch: Patch): Plan => {
	if (!plan.tasks.some((task) => task.ref === ref)) {
		throw new Error(`no task "${ref}" in the plan`);
	}

	return {
		...plan,
		tasks: plan.tasks.map((task) =>
			task.ref === ref
				? {
						...task,
						title: patch.title?.trim() || task.title,
						description: patch.description?.trim() || task.description,
					}
				: task,
		),
	};
};
