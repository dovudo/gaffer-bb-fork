import { z } from "zod";
import { BriefSize, brief, intakeView } from "../intake/index.js";
import { identifier } from "./inputs.js";

const sessionId = z.object({ id: identifier });
const done = z.strictObject({ ok: z.literal(true) });

// The New task window's interview (ADR 0051). Only intakeApprove creates anything on the board, and only
// in the backlog (a goal goes to the planner); nothing here starts a task.
export const intakeContract = {
	intakeStart: {
		input: z
			.object({
				tracker: identifier,
				text: z.string().trim().min(1).max(50_000),
				// The task's own preset (ADR 0090); absent runs on the project's.
				preset: identifier.optional(),
			})
			.strict(),
		output: z.strictObject({ id: z.string() }),
	},
	intakeState: { input: sessionId.strict(), output: intakeView },
	intakeAnswer: {
		input: sessionId
			.extend({ text: z.string().trim().min(1).max(20_000) })
			.strict(),
		output: done,
	},
	intakeRevise: {
		input: sessionId
			.extend({ comment: z.string().trim().min(1).max(20_000) })
			.strict(),
		output: done,
	},
	intakeApprove: {
		// `acceptRunbook`: the person ticked "Add this to the project runbook" (ADR 0055).
		input: sessionId
			.extend({
				brief,
				acceptRunbook: z.boolean().optional(),
				// "Create in": the project to create the work in, when not the one the interview ran in.
				tracker: identifier.optional(),
			})
			.strict(),
		output: z.strictObject({ key: z.string(), size: z.enum(BriefSize) }),
	},
	intakeDiscard: { input: sessionId.strict(), output: done },
};
