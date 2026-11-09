import type { Effect } from "gaffer";
import type { BoardData } from "../flow/index.js";
import { StageName } from "../flow/index.js";
import type { Ports } from "./ports.js";

export const DEFAULT_QUESTION = "The agent asked a question";

// A builder agent's question (CLI `ask`, or a pending interaction in its thread) parks the task in
// needs_human with the question as the reason. The question travels in data.question, written under the
// project key just before this effect is called; the effect consumes it.
export const askEffect = (_ports: Ports): Effect<BoardData> => ({
	run: async () => ({
		data: (latest) => ({
			...latest,
			reason: latest.question?.trim() || DEFAULT_QUESTION,
			question: null,
		}),
		goto: StageName.NeedsHuman,
	}),
});
