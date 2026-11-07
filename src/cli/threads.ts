import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { reply, table } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import { threadLinkCommands } from "./thread-link.js";
import type { CliDeps } from "./types.js";

export const threadCommands = (deps: CliDeps) => {
	const { store } = deps;

	return {
		...threadLinkCommands(deps),
		threads: cliCommand({
			summary: "List the agent threads attached to a task",
			positionals: [{ name: "key", description: KEY_HELP, required: true }],
			options: { json: JSON_OPTION },
			run: (input) =>
				guarded(async () => {
					const task = resolveTask(store, input.positionals.key);
					const list = store.listTaskThreads(task.id);
					const rows = list.map((item) => [
						item.threadId,
						item.liveStatus,
						item.presetName,
						item.title,
					]);
					const text = table(
						["THREAD", "STATUS", "PRESET", "TITLE"],
						rows,
						"No attached threads.",
					);

					return reply(input.options.json, { threads: list }, text);
				}),
		}),
	};
};
