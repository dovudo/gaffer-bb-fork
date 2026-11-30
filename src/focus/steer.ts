import { runInstruct } from "../ui/index.js";
import { writesOf } from "./decide.js";
import { findWait } from "./find.js";
import { Refusal, type Refused } from "./refusal.js";
import type { FocusSource } from "./types.js";

// «Дать указание» of a decision's card (runInstruct: a Review task goes back with the words, a Hermes task gets
// them as its reply, the card's answer box takes them), else «Поправить курс»: a comment that reaches the agent.
export const steerTask = async (
	source: FocusSource,
	task: { key: string; projectId: string },
	text: string,
): Promise<Refused | null> => {
	const { row, entry } = await findWait(source, task);

	if (!row) {
		return {
			refusal: Refusal.Unknown,
			message: `${task.key} is not on the board`,
		};
	}

	const said = entry?.model
		? await runInstruct(writesOf(source, entry), row, entry.model, text)
		: await source.writes(row).comment(text);

	return said === null ? null : { refusal: Refusal.Refused, message: said };
};
