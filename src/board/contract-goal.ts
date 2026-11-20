import { z } from "zod";
import { GoalPrAct } from "./goal-act-kind.js";
import { identifier } from "./inputs.js";

export { GoalPrAct };

const result = z.object({ ok: z.boolean(), message: z.string().nullable() });

export const goalContract = {
	goalBranchSet: {
		input: z
			.object({ key: identifier, branch: z.string().trim().min(1).max(250) })
			.strict(),
		output: result,
	},
	goalPrAct: {
		input: z.object({ key: identifier, act: z.enum(GoalPrAct) }).strict(),
		output: result,
	},
};
