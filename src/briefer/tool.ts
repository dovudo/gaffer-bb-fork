import { z } from "zod";
import {
	RuleOutcomeKind,
	ruleOutcomeText,
	type Store,
} from "../store/index.js";
import { BRIEF_TOOL, type BriefContext, MAX_REFUSALS } from "./types.js";
import { judgeBrief } from "./validate.js";

export type BriefToolStore = Pick<
	Store,
	| "getBriefByThread"
	| "refuseBrief"
	| "finishBrief"
	| "failBrief"
	| "getTaskById"
	| "listTasks"
>;

export type Handed = { ok: boolean; text: string };

const context = z.object({
	actions: z.array(z.object({ effect: z.string(), takesText: z.boolean() })),
	rules: z.array(z.number()).default([]),
});

const parseContext = (text: string | null): BriefContext | null => {
	try {
		const parsed = context.safeParse(JSON.parse(text ?? "null"));

		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
};

// The briefer's tool call (ADR 0069). Only the thread writing a running brief may hand one over. A report that
// breaks the rules is refused with every problem listed, twice; the third refusal gives the brief up and the
// decision card stays as it was. A good report is stored as the task's brief for that stop.
export const submitBrief = (
	store: BriefToolStore,
	threadId: string,
	input: unknown,
): Handed => {
	const row = store.getBriefByThread(threadId);
	const task = row && store.getTaskById(row.taskId);
	const checked = row && parseContext(row.context);

	if (!row || !task || !checked) {
		return {
			ok: false,
			text: "This thread is not writing a brief for any task; nothing was recorded. Stop.",
		};
	}

	const keys = new Set(
		store.listTasks({ projectId: task.projectId }).map((item) => item.key),
	);
	const judged = judgeBrief(input, checked, keys);

	if (judged.ok) {
		const applied = judged.brief.appliedRule;

		store.finishBrief(
			threadId,
			JSON.stringify(judged.brief),
			judged.brief.rule,
			applied
				? ruleOutcomeText({
						ruleId: applied.id,
						kind: RuleOutcomeKind.Pending,
						reason: null,
					})
				: null,
		);

		return {
			ok: true,
			text: "Brief recorded. The owner sees it on the task. Stop now; write nothing more.",
		};
	}

	const problems = `- ${judged.errors.join("\n- ")}`;

	if (store.refuseBrief(threadId) > MAX_REFUSALS) {
		store.failBrief(
			row.taskId,
			row.counter,
			`the brief was refused ${MAX_REFUSALS + 1} times:\n${problems}`,
		);

		return {
			ok: false,
			text: `The brief was refused again and is given up; nothing was recorded. Stop now.\n${problems}`,
		};
	}

	return {
		ok: false,
		text: `The brief was not accepted. Fix these and call ${BRIEF_TOOL} again:\n${problems}`,
	};
};
