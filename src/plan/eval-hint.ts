import { involvesEvaluation } from "../prompt/eval-design.js";
import type { Plan } from "./types.js";

const MOVES = [
	{
		name: "a frozen hold-out",
		pattern: /hold-?out|held[- ]out|холдаут|отложенн/,
	},
	{
		name: "a baseline run before the fixes",
		pattern: /baseline|бейзлайн|базов/,
	},
	{
		name: "an offline replay of recorded answers",
		pattern: /replay|переигр|воспроизвед/,
	},
];

const planText = (plan: Plan) =>
	[
		plan.summary,
		...plan.tasks.flatMap((task) => [
			task.title,
			task.description,
			...task.acceptance,
		]),
	]
		.join("\n")
		.toLowerCase();

// A soft hint, never a refusal: the goal is about evaluation but no task mentions a hold-out, a baseline or a
// replay. Null when the goal is not about evaluation or the plan names all three.
export const evalHint = (
	goal: string,
	notes: string,
	plan: Plan,
): string | null => {
	if (!involvesEvaluation(`${goal}\n${notes}`)) {
		return null;
	}

	const text = planText(plan);
	const missing = MOVES.filter((move) => !move.pattern.test(text)).map(
		(move) => move.name,
	);

	return missing.length === 0
		? null
		: `Consider: this goal is about evaluation, and no task mentions ${missing.join(", ")}. To add them, call the tool again with the corrected plan.`;
};
