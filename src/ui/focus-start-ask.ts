// A start question of Focus (ADR 0063, 0093) as one ask: «Начать» accepts the triage proposal (proposalAccept), as
// «Начать выбранные» does; its first sentence is the recommendation.
import type { FocusAsk } from "./focus-choices.js";
import { startLine } from "./focus-start.js";

export const START_QUESTION = "Взять в работу?";

export const startAsk = (proposal: { summary: string }): FocusAsk => ({
	question: START_QUESTION,
	choices: [
		{
			label: "Начать",
			outcome: "Задача уйдёт в работу по предложению разбора.",
			confirm: false,
			open: false,
			text: false,
		},
	],
	recommended: 0,
	why: startLine(proposal.summary) || null,
});
