import { overlap } from "../touches/index.js";
import type { PlanTask } from "./types.js";

// Every ref a task waits for, directly or through others.
const upstream = (tasks: readonly PlanTask[], ref: string): Set<string> => {
	const deps = new Map(tasks.map((task) => [task.ref, task.dependsOn]));
	const seen = new Set<string>();
	const next = [...(deps.get(ref) ?? [])];

	while (next.length > 0) {
		const one = next.pop();

		if (one !== undefined && !seen.has(one)) {
			seen.add(one);
			next.push(...(deps.get(one) ?? []));
		}
	}

	return seen;
};

// Two tasks that change the same area may not run side by side (ADR 0078): one must wait for the other.
export const overlapErrors = (tasks: readonly PlanTask[]): string[] => {
	const errors: string[] = [];
	const above = new Map(
		tasks.map((task) => [task.ref, upstream(tasks, task.ref)]),
	);

	tasks.forEach((left, index) => {
		for (const right of tasks.slice(index + 1)) {
			const shared = overlap(left.touches, right.touches);
			const chained =
				above.get(left.ref)?.has(right.ref) ||
				above.get(right.ref)?.has(left.ref);

			if (shared && !chained) {
				errors.push(
					`tasks "${left.ref}" and "${right.ref}" both change ${shared}: add a dependency (the later one depends on the earlier) and say so in the summary`,
				);
			}
		}
	});

	return errors;
};
