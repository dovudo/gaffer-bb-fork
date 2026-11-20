import { Tone } from "../flow/index.js";
import type { RuleStop } from "./types.js";

// A stage action as the layout gives it.
export const action = (
	effect: string,
	extra: { tone?: Tone; needsComment?: boolean } = {},
) => ({
	effect,
	label: effect,
	tone: extra.tone ?? Tone.Secondary,
	builtIn: false,
	needsComment: extra.needsComment ?? false,
	relabeled: false,
	retoned: false,
});

export const STOP: RuleStop = {
	counter: 3,
	stage: "needs_human",
	reason: "the agent asks which port to use",
	actions: [
		action("answer", { needsComment: true }),
		action("aiRetry"),
		action("markMerged"),
		action("cancel", { tone: Tone.Destructive }),
	],
	busy: false,
	budget: false,
	goal: false,
};

// A brief with two options: answer (0) and markMerged (1), and the rule it names.
export const briefWith = (option: number, ruleId = 1, first = "answer") => ({
	goal: "Цель.",
	now: "Агент спрашивает про порт.",
	question: "Какой порт?",
	options: [
		{
			label: "Ответить: 8080",
			outcome: "Агент продолжит.",
			action: first,
			message: first === "answer" ? "Use port 8080." : "",
		},
		{
			label: "Отметить слитой",
			outcome: "Задача закроется.",
			action: "markMerged",
			message: "",
		},
	],
	recommended: 0,
	why: "Так решено.",
	verified: "",
	details: "",
	stale: false,
	staleReason: "",
	rule: null,
	appliedRule: { id: ruleId, option, why: "Агент снова спрашивает про порт." },
});

// The same brief whose first option, the one the rule picks, runs `effect`.
export const briefActing = (effect: string) => briefWith(0, 1, effect);
