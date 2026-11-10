import { cliCommand } from "@get-bb/plugin-sdk";
import { answerQuestion, MAX_ANSWER } from "../owner-questions/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// What the person is told about where the answer went (ADR 0057).
const WENT = {
	live: "sent to the agent's live thread",
	resumed: "sent; the task was resumed",
	next_round: "stored; the agent reads it at the start of its next round",
};

// The owner's answer to a question of the queue. Agents of the task never answer their own questions.
export const answerCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Answer a question an agent or the evaluator put to the owner",
		description:
			"Stores the answer. It goes to the task's live agent thread when there is one; for a blocking question of a parked task the task is resumed (as `action <KEY> answer` does); otherwise it is read in the next round's start prompt. Question ids are in `show <KEY>` and the task panel. Agent threads of the task cannot use this command.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			"question-id": {
				type: "integer",
				min: 1,
				max: 1_000_000_000,
				required: true,
				description: "The question's number (#N)",
			},
			text: {
				type: "string",
				placeholder: "text",
				aliases: ["answer", "message"],
				required: true,
				description: `The answer (up to ${MAX_ANSWER} characters, longer text is cut)`,
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const link = ctx.threadId
					? deps.store.getThread(ctx.threadId)
					: undefined;

				if (link?.taskId === task.id && link.presetName !== REFERENCE_PRESET) {
					return fail(
						`questions of ${task.key} are answered by its owner, not by an agent of the task`,
						"owner_only",
						"write what you need in a comment or under `Needs owner` in PROGRESS.md",
					);
				}

				const answered = await answerQuestion(deps, {
					id: input.options["question-id"],
					answer: input.options.text,
					author: ctx.threadId ?? "cli",
					taskId: task.id,
				});

				if (!answered.ok) {
					return fail(answered.reason, "refused");
				}

				return reply(
					input.options.json,
					{
						ok: true,
						key: task.key,
						questionId: answered.question.id,
						delivery: answered.delivery,
						note: answered.note,
					},
					`${task.key}: answer to #${answered.question.id} ${WENT[answered.delivery]}${answered.note ? ` (${answered.note})` : ""}`,
				);
			}),
	});
