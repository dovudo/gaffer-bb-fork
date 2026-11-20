// The owner's rules in the owner's words (ADR 0077): the proposal after an answer, the notes on a card and the
// comment of a decision Gaffer took by a rule.

export const MAX_RULE_TEXT = 300;
export const RULE_OFFER = "Не спрашивать о таком?";
export const RULES_BUTTON = "Правила";
export const ALL_PROJECTS = "Все проекты";

const clipped = (text: string) =>
	text.length > MAX_RULE_TEXT
		? `${text.slice(0, MAX_RULE_TEXT - 1).trimEnd()}…`
		: text;

// The briefer's proposed rule, else a plain one from the question asked and the option picked.
export const ruleProposal = (
	proposed: string | null,
	question: string,
	label: string,
) =>
	clipped(
		proposed?.trim() ||
			`Когда задача спрашивает «${question.replace(/[?？]\s*$/, "")}», выбирать «${label}».`,
	);

export const ruleNumber = (id: number) => `№${id}`;

export const scopeLabel = (projectName: string | null) =>
	projectName === null ? ALL_PROJECTS : `Только ${projectName}`;

// Why Gaffer asks after all though a rule covered the stop; null when it does not.
export const ruleNote = (
	outcome: { ruleId: number; kind: string; reason: string | null } | null,
) => {
	if (!outcome) {
		return null;
	}

	const rule = `Правило ${ruleNumber(outcome.ruleId)}`;

	switch (outcome.kind) {
		case "hard":
			return `${rule} подходит, но такое Gaffer всегда спрашивает.`;
		case "loop":
			return `${rule} уже применялось и не помогло.`;
		case "failed":
			return `${rule} не сработало: ${outcome.reason ?? "причина не записана"}.`;
		default:
			return null;
	}
};

// The system comment of a decision by a rule.
export const ruleComment = (id: number, text: string, label: string) =>
	`Gaffer: решил сам по правилу ${ruleNumber(id)} «${text}»: ${label}`;

// The muted line of the task's last decision by a rule.
export const ruleUseLine = (use: {
	ruleId: number;
	optionLabel: string;
	ruleText: string | null;
}) =>
	`Gaffer решил сам по правилу ${ruleNumber(use.ruleId)}${use.ruleText ? ` «${use.ruleText}»` : ""}: ${use.optionLabel}`;
