import { cliCommand } from "@get-bb/plugin-sdk";
import { askPerson, isBuilderOf } from "../autonomy/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import { engineOf, refused } from "./engine-guard.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// The agent's way to escalate a blocker (ADR 0045). Only the task's builder thread may call it, for its own
// task: the invoking thread must be the core task's threadId and attached to the task.
export const askCommand = (deps: CliDeps) =>
	cliCommand({
		summary:
			"Ask a person a blocking question about the task (builder threads)",
		description:
			"Writes the question as a comment, moves the task to needs_human with the question as the reason and waits for a person; the answer arrives in this thread. Use it only for a blocker: missing access or secrets, an irreversible action outside the working copy, contradictory requirements.",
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
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const question = input.options.question?.trim();

				if (!question) {
					return fail("the question must not be blank", "invalid_value");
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

				const asked = await askPerson(engine, task, question, {
					comment: `Agent question: ${question}`,
					authorName: threadId,
					threadId,
				});

				if (!asked.ok) {
					return refused(asked.reason);
				}

				deps.changed();

				return reply(
					input.options.json,
					{ ok: true, key: task.key },
					`${task.key}: question sent to a person. Stop now and wait: the answer arrives in this thread.`,
				);
			}),
	});
