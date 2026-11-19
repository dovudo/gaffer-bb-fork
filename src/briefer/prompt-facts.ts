import type { BriefFacts } from "./types.js";

const HOUR_MS = 3_600_000;

// "3 d 4 h", "5 h", "under an hour".
export const waitedText = (since: number, now: number) => {
	const hours = Math.floor(Math.max(0, now - since) / HOUR_MS);
	const days = Math.floor(hours / 24);

	if (hours === 0) {
		return "under an hour";
	}

	return days > 0 ? `${days} d ${hours % 24} h` : `${hours} h`;
};

export const contractSection = (facts: BriefFacts) =>
	facts.goal === null
		? ["## Contract", "The task has no contract: its description is the goal."]
		: [
				"## Contract (the definition of done)",
				`Goal: ${facts.goal}`,
				...facts.criteria.map(
					(item) =>
						`- ${item.id} [${item.status}] ${item.text}${item.evidence ? `\n  evidence: ${item.evidence}` : ""}`,
				),
			];

export const stopSection = (facts: BriefFacts) => [
	"## Why it waits",
	facts.parked
		? `Gaffer parked the task for a person. The stop reason: ${facts.reason ?? "(none recorded)"}`
		: `The stage "${facts.stageTitle}" waits for a person to take the result or to say what to do next.`,
	facts.waitingSince === null
		? "It is not known since when it waits."
		: `It has waited ${waitedText(facts.waitingSince, facts.now)} (since ${new Date(facts.waitingSince).toISOString()}).`,
];

export const actionsSection = (facts: BriefFacts) => {
	const open = facts.questions.find((item) => item.answer === null);
	const answers = facts.actions.some(
		(item) => item.effect === "answer" || item.effect === "rework",
	);

	return [
		"## Actions of this stage (an option's `action` is one of these ids)",
		...facts.actions.map(
			(item) =>
				`- ${item.effect} (${item.takesText ? "takes text" : "no text"}): ${item.label} — ${item.does}`,
		),
		...(open && answers
			? [
					`An option whose action is answer or rework also answers the open question #${open.id} with its message.`,
				]
			: []),
	];
};

export const questionsSection = (facts: BriefFacts) => {
	const answered = facts.questions.filter((item) => item.answer !== null);
	const open = facts.questions.filter((item) => item.answer === null);

	return [
		"## The owner's answered questions (decisions: they win over the task text)",
		...(answered.length === 0
			? ["None."]
			: answered.map(
					(item) => `- #${item.id} ${item.question}\n  answer: ${item.answer}`,
				)),
		"## Open questions to the owner",
		...(open.length === 0
			? ["None."]
			: open.map(
					(item) =>
						`- #${item.id} (${item.blocking ? "blocks the task" : "does not block"}) ${item.question}${item.options.length > 0 ? `\n  the asker's options: ${item.options.join(" | ")}` : ""}`,
				)),
	];
};

export const commentsSection = (facts: BriefFacts) => [
	"## The newest comments on the task (oldest first)",
	...(facts.comments.length === 0
		? ["None."]
		: facts.comments.map(
				(item) => `### ${item.author} · ${item.at}\n${item.body}`,
			)),
];

export const workerSection = (facts: BriefFacts) =>
	facts.workerThreadId === null
		? ["## The worker thread", "No agent thread works on this task now."]
		: [
				"## The worker thread",
				`Thread ${facts.workerThreadId}; read more with \`bb thread messages ${facts.workerThreadId} --limit 20\`.`,
				facts.workerTail
					? `Its last message:\n${facts.workerTail}`
					: "Its last message is not readable.",
			];
