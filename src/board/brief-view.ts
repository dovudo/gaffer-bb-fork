import { brief } from "../briefer/index.js";
import { BriefState, type TaskBrief } from "../store/index.js";
import type { CoreTask } from "./engine-tasks.js";
import type { BriefView } from "./schema-brief.js";

const parsed = (body: string | null) => {
	try {
		const read = brief.safeParse(JSON.parse(body ?? "null"));

		return read.success ? read.data : null;
	} catch {
		return null;
	}
};

// The brief of the stop the task is at now; a brief of an earlier stop is not shown (ADR 0069).
export const briefViewOf = (
	row: TaskBrief | undefined,
	core: CoreTask | undefined,
): BriefView | null => {
	if (!row || !core || row.counter !== core.counter) {
		return null;
	}

	const body = row.state === BriefState.Ready ? parsed(row.body) : null;
	const state =
		row.state === BriefState.Ready && !body ? BriefState.Failed : row.state;

	return {
		state,
		since: row.waitingSince,
		brief: body,
		error:
			state === BriefState.Failed
				? (row.error ?? "the briefer's report could not be read")
				: null,
	};
};

// The card's one-line question on the board, from a ready brief of the current stop.
export const briefQuestionOf = (
	row: TaskBrief | undefined,
	core: CoreTask | undefined,
) => {
	const question = briefViewOf(row, core)?.brief?.question;

	return question ? { briefQuestion: question } : {};
};
