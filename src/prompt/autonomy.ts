// The autonomy rules of a builder thread (ADR 0042). Shared by the seed prompt and bb.agents.configure.
export const BUILDER_ROLE = "builder";
export const DECISIONS_FILE = "DECISIONS.md";

const TASK_KEY = /^[A-Z][A-Z0-9]*-\d+$/;

export const isTaskKey = (value: unknown): value is string =>
	typeof value === "string" && TASK_KEY.test(value);

export const askCommand = (taskKey: string) =>
	`bb gaffer-bb ask ${taskKey} --question "<one clear question>"`;

export const autonomyRules = (taskKey: string) =>
	[
		`Autonomy rules for task ${taskKey}:`,
		"- Do not ask the person questions and do not use interactive question or approval prompts. Inside the task, make a reasonable decision yourself and go on.",
		`- Record every non-trivial decision in ${DECISIONS_FILE} in your working directory (create it if missing; commit it with your work when the task uses git): what was decided, the options, the choice, why.`,
		"- Escalate ONLY a blocker: missing access or secrets; an irreversible action outside the working copy (deleting data, production, money, messages to people); contradictory requirements.",
		`- To escalate run: ${askCommand(taskKey)}. Then stop and end your turn: the task waits for the person and the answer arrives in this thread as a new message.`,
	].join("\n");

// Sent to the live thread when a person answers its question (the `answer` effect).
export const ANSWER_PREFIX = "answer to your question: ";
