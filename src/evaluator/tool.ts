import { z } from "zod";
import { type ContractReader, readContract } from "../contract/index.js";
import type { Store } from "../store/index.js";
import {
	EVALUATOR_PRESET,
	type RoundContext,
	VERDICT_TOOL,
	type Verdict,
} from "./types.js";
import { judge } from "./validate.js";

export type VerdictStore = ContractReader &
	Pick<
		Store,
		"getThread" | "getVerdictData" | "saveVerdictBody" | "listOwnerQuestions"
	>;

export type Submitted =
	| { ok: true; verdict: Verdict }
	| { ok: false; error: string };

const roundContext = z.strictObject({
	round: z.number().int().min(1),
	pivoted: z.boolean(),
	stalled: z.number().int().min(0).optional(),
	majorDrift: z.number().int().min(0).optional(),
	maxRounds: z.number().int().min(1).optional(),
});

export const contextText = (context: RoundContext): string =>
	JSON.stringify(context);

const refused = (error: string): Submitted => ({ ok: false, error });

// The evaluator's tool call. Only the evaluator thread the task waits on may answer; a stale thread of an earlier
// round, a builder or a person's own thread is refused. A report that breaks the rules (done with a failed
// criterion, a continue that names no criterion, a bad wait) is refused with every problem listed, so the
// evaluator fixes it in the same thread. A good report is stored and the effect applies it (ADR 0052).
export const submitVerdict = (
	store: VerdictStore,
	threadId: string,
	input: unknown,
	now: number,
): Submitted => {
	const link = store.getThread(threadId);
	const armed = link && store.getVerdictData(link.taskId);

	if (!link || link.presetName !== EVALUATOR_PRESET) {
		return refused("this thread is not evaluating any task");
	}

	if (!armed || armed.threadId !== threadId) {
		return refused(
			"the evaluation of this task is not waiting for this thread",
		);
	}

	const before = readContract(store, link.taskId);
	const context = roundContext.safeParse(JSON.parse(armed.context));

	if (!before || !context.success) {
		return refused("the task has no contract to judge");
	}

	const judged = judge(
		before,
		input,
		context.data,
		now,
		store.listOwnerQuestions(link.taskId),
	);

	if (!judged.ok) {
		return refused(
			`The verdict was not accepted. Fix these and call ${VERDICT_TOOL} again:\n- ${judged.errors.join("\n- ")}`,
		);
	}

	store.saveVerdictBody(link.taskId, threadId, JSON.stringify(judged.verdict));

	return { ok: true, verdict: judged.verdict };
};
