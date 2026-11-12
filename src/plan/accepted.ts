import type { Plan } from "./types.js";

// What the planner reads when its plan is accepted. A hint (never a refusal) rides along; without one the
// text is as it always was.
export const acceptedMessage = (plan: Plan, hint: string | null): string => {
	const base = `Plan accepted: ${plan.tasks.length} tasks. A person reviews it now; stop.`;

	return hint
		? `Plan accepted: ${plan.tasks.length} tasks. A person reviews it now.\n\n${hint}\n\nIf you leave the plan as it is, stop.`
		: base;
};
