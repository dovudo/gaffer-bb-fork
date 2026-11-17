// The autonomy rules of a builder thread (ADR 0045). Shared by the seed prompt and bb.agents.configure.
export const BUILDER_ROLE = "builder";
export const DECISIONS_FILE = "DECISIONS.md";
export const PROGRESS_FILE = "PROGRESS.md";

const TASK_KEY = /^[A-Z][A-Z0-9]*-\d+$/;

export const isTaskKey = (value: unknown): value is string =>
	typeof value === "string" && TASK_KEY.test(value);

export const askCommand = (taskKey: string) =>
	`bb gaffer-bb ask ${taskKey} --question "<one clear question>"`;

// A question the work does not wait for (ADR 0057): recorded in the owner's queue, the task goes on.
export const askLaterCommand = (taskKey: string) =>
	`bb gaffer-bb ask ${taskKey} --non-blocking --question "<one clear question>"`;

// How a question to the owner is written, either kind (ADR 0068): the owner answers it on a decision card.
export const OWNER_QUESTION_RULE =
	'Write every question to the owner in Russian, so the owner can decide with one click: one clear question; add `--context "<what happened, at most two sentences>"`, 2 or 3 options, each as `--option "<вариант> :: <что будет, если его выбрать>"`, and the one you would choose as `--recommend <n>` with `--why "<one short reason>"`.';

export const autonomyRules = (taskKey: string) =>
	[
		`Autonomy rules for task ${taskKey}:`,
		"- Do not ask the person questions and do not use interactive question or approval prompts. Inside the task, make a reasonable decision yourself and go on.",
		`- Record every non-trivial decision in ${DECISIONS_FILE} in your working directory (create it if missing; commit it with your work when the task uses git): what was decided, the options, the choice, why.`,
		"- Escalate ONLY a blocker: missing access or secrets; an irreversible action outside the working copy (deleting data, production, money, messages to people); contradictory requirements.",
		`- To escalate run: ${askCommand(taskKey)}. Then stop and end your turn: the task waits for the person and the answer arrives in this thread as a new message.`,
		`- A question that does not stop the rest of the work (a preference, a detail only the person knows) is not a blocker: run ${askLaterCommand(taskKey)}, then keep working on everything that does not depend on the answer. The answer arrives as a message or in your next round's start prompt.`,
		`- ${OWNER_QUESTION_RULE}`,
	].join("\n");

// Sent to the live thread when a person answers its question (the `answer` effect).
export const ANSWER_PREFIX = "answer to your question: ";

// The sections of PROGRESS.md (ADR 0052): the builder's state report, read by the next round and by the evaluator.
export const PROGRESS_SECTIONS = [
	"Done",
	"Evidence",
	"Not done",
	"Next",
	"Waiting for",
	"Needs owner",
	"Ideas (not done)",
] as const;

// The two rules that keep a round narrow, word for word from the plan (docs/plans/autonomy-loop.md, phase 3).
export const NARROW_ROUND_RULE =
	"Work only on the listed criteria. Do not start work that no criterion needs, however useful it looks. Ideas, cleanups and improvements you notice go to the `Ideas (not done)` section of PROGRESS.md, never into the code or the system. If you believe the goal or a criterion is wrong, do not redefine it: write it under `Needs owner` and keep working on the rest.";

export const NEVER_POLL_RULE =
	"never poll in a loop; write `Waiting for: <time or event>` in PROGRESS.md and end your turn";

// The rules of a builder thread whose task has a contract: a loop of rounds judged by an evaluator.
export const progressRules = (taskKey: string) =>
	[
		`Round rules for task ${taskKey} (its definition of done is fixed above):`,
		`- Keep ${PROGRESS_FILE} in your working directory (commit it with your work when the task uses git). For every round add a new block at the end; the evaluator reads the last block, the earlier ones are history. The block starts with the line \`Round N: working on c2, c5\` (N is the round number, then the ids of the criteria you work on) and has the sections: ${PROGRESS_SECTIONS.join(", ")}.`,
		`- You never declare the task finished. Describe the state in ${PROGRESS_FILE}; a separate evaluator on another model checks every criterion on the real system and decides. Saying "done" in chat changes nothing.`,
		`- ${NARROW_ROUND_RULE}`,
		`- For an operation that takes long or an event that comes later: ${NEVER_POLL_RULE}.`,
		"- Never perform an action listed under Gates: prepare everything and write exactly what is left under `Needs owner` in PROGRESS.md (what the person must do, with the command or the link). Under `Needs owner` write nothing else, and write `none` when nothing is left: whatever stands there stops the task for a person. When it is a decision for the owner, write it in Russian as one question with 2 or 3 options, each on its own line as `- <вариант>: <что будет>`, and mark the one you recommend with `(рекомендую: <почему>)`.",
		"- Do not edit the contract and do not set statuses: only the evaluator does.",
	].join("\n");
