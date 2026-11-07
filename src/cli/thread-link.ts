import type {
	PluginCliContext,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";
import { cliCommand } from "@get-bb/plugin-sdk";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

const THREAD_OPTION = {
	type: "string",
	placeholder: "thread-id",
	aliases: ["thread-id"],
	description: "Thread id; defaults to the invoking thread",
} satisfies PluginCliStringOption;

const threadIdOf = (option: string | undefined, ctx: PluginCliContext) =>
	option ??
	ctx.threadId ??
	fail("missing --thread", "missing_required", "pass --thread <thread-id>");

export const threadLinkCommands = ({ store, threads, changed }: CliDeps) => ({
	attach: cliCommand({
		summary: "Attach an existing agent thread to a task",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: { thread: THREAD_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const task = resolveTask(store, input.positionals.key);
				const threadId = threadIdOf(input.options.thread, ctx);

				await threads.get(threadId).catch(() => {
					fail(`thread not found: ${threadId}`, "thread_not_found");
				});
				const thread = store.attachThread({
					taskId: task.id,
					threadId,
					presetName: "attached",
					title: `Thread ${threadId}`,
				});
				changed();

				return reply(
					input.options.json,
					{ thread },
					`Attached ${threadId} to ${task.key}`,
				);
			}),
	}),
	detach: cliCommand({
		summary: "Detach an agent thread from a task",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: { thread: THREAD_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const task = resolveTask(store, input.positionals.key);
				const threadId = threadIdOf(input.options.thread, ctx);

				if (store.getThread(threadId)?.taskId !== task.id) {
					fail(`${threadId} is not attached to ${task.key}`, "not_attached");
				}

				store.detachThread(threadId);
				changed();

				return reply(
					input.options.json,
					{ threadId },
					`Detached ${threadId} from ${task.key}`,
				);
			}),
	}),
});
