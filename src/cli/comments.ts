import { cliCommand } from "@get-bb/plugin-sdk";
import { CommentKind } from "../store/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { notifyThread } from "./notify.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";

export const commentCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Add a comment to a task",
		description:
			"From an agent thread the comment is kind agent; from a person, kind user. A user comment is what `rework` hands to the agent.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			body: {
				type: "string",
				placeholder: "markdown",
				aliases: ["message", "text"],
				description: "Comment markdown; use --body-file for long text",
			},
			"body-file": {
				type: "string",
				placeholder: "path",
				description:
					"Read the comment from this UTF-8 file on the invoking machine",
			},
			author: {
				type: "string",
				placeholder: "name",
				description: "Display name; defaults to the invoking thread or cli",
			},
			notify: {
				type: "boolean",
				description: "Also send the comment to the task's live agent thread",
			},
			json: JSON_OPTION,
		},
		constraints: [{ kind: "exactly-one", options: ["body", "body-file"] }],
		run: (input, ctx) =>
			guarded(async () => {
				const { store } = deps;
				const { options } = input;
				const task = resolveTask(store, input.positionals.key);
				const body = await textOf(
					deps,
					ctx,
					options.body,
					options["body-file"],
				);

				if (!body?.trim()) {
					return fail("comment body must not be blank", "invalid_value");
				}

				const comment = store.addComment({
					taskId: task.id,
					kind: ctx.threadId ? CommentKind.Agent : CommentKind.User,
					authorName: options.author ?? ctx.threadId ?? "cli",
					threadId: ctx.threadId,
					body,
				});
				const notified = options.notify
					? await notifyThread(deps, task, comment)
					: false;

				deps.changed();
				const note =
					options.notify && !notified ? " (no live thread to notify)" : "";

				return reply(
					options.json,
					{ comment, notified },
					`Commented on ${task.key}  ${comment.id}${note}`,
				);
			}),
	});
