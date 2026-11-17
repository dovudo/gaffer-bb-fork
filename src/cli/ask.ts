import { cliCommand } from "@get-bb/plugin-sdk";
import { askPerson, isBuilderOf } from "../autonomy/index.js";
import {
	parseBrief,
	recordBlockingQuestion,
	recordBuilderQuestion,
} from "../owner-questions/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import { ASK_BRIEF_OPTIONS } from "./ask-options.js";
import { engineOf, refused } from "./engine-guard.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// The agent's reply when its question went to the queue (ADR 0057); the plan's wording.
export const NON_BLOCKING_REPLY =
	"Recorded; keep working on everything that does not depend on the answer; the answer will arrive as a message or in your next round's start prompt";

// The agent's way to escalate a blocker (ADR 0045). Only the task's builder thread may call it, for its own
// task: the invoking thread must be the core task's threadId and attached to the task.
export const askCommand = (deps: CliDeps) =>
	cliCommand({
		summary:
			"Ask a person a blocking question about the task (builder threads)",
		description:
			"Writes the question as a comment, moves the task to needs_human with the question as the reason and waits for a person; the answer arrives in this thread. Use it only for a blocker: missing access or secrets, an irreversible action outside the working copy, contradictory requirements. With --non-blocking the question only goes to the owner's queue and the task keeps running: continue with everything that does not depend on the answer. Write the question for the owner in Russian; give --context (what happened), 2-3 --option values with their consequences and --recommend with --why, so the owner can answer with one click.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			question: {
				type: "string",
				placeholder: "text",
				aliases: ["message", "text"],
				required: true,
				description:
					"The question, one clear paragraph (up to 2000 characters, longer text is cut)",
			},
			"non-blocking": {
				type: "boolean",
				description:
					"Record the question in the owner's queue without parking the task; the answer arrives as a message or in the next round's start prompt",
			},
			...ASK_BRIEF_OPTIONS,
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const question = input.options.question?.trim();

				if (!question) {
					return fail("the question must not be blank", "invalid_value");
				}

				const parsed = parseBrief({
					options: input.options.option,
					recommend: input.options.recommend,
					why: input.options.why,
					context: input.options.context,
				});

				if (!parsed.ok) {
					return fail(parsed.reason, "invalid_value");
				}

				const task = resolveTask(deps.store, input.positionals.key);
				const { threadId } = ctx;
				const link = threadId ? deps.store.getThread(threadId) : undefined;

				if (
					!threadId ||
					link?.taskId !== task.id ||
					link.presetName === REFERENCE_PRESET
				) {
					return fail(
						`ask works only from a builder thread of ${task.key}`,
						"not_builder_thread",
						"the invoking thread is not attached to this task as its builder",
					);
				}

				const engine = engineOf(deps);

				if (!(await isBuilderOf(engine, task, threadId))) {
					return fail(
						`${threadId} is not the builder thread of ${task.key}`,
						"not_builder_thread",
						"only the thread that builds the task may ask",
					);
				}

				if (input.options["non-blocking"]) {
					const recorded = recordBuilderQuestion(
						deps.store,
						task,
						question,
						threadId,
						parsed.brief,
					);

					if (!recorded.ok) {
						return fail(recorded.reason, "too_many_questions");
					}

					deps.changed();

					return reply(
						input.options.json,
						{
							ok: true,
							key: task.key,
							questionId: recorded.question.id,
							blocking: false,
						},
						NON_BLOCKING_REPLY,
					);
				}

				const asked = await askPerson(engine, task, question, {
					comment: `Agent question: ${question}`,
					authorName: threadId,
					threadId,
				});

				if (!asked.ok) {
					return refused(asked.reason);
				}

				const recorded = recordBlockingQuestion(
					deps.store,
					task.id,
					question,
					parsed.brief,
				);

				deps.changed();

				return reply(
					input.options.json,
					{ ok: true, key: task.key, questionId: recorded.id },
					`${task.key}: question sent to a person. Stop now and wait: the answer arrives in this thread.`,
				);
			}),
	});
