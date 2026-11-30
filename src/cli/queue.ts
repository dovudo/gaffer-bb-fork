import { cliCommand } from "@get-bb/plugin-sdk";
import { readQueue } from "../focus/index.js";
import { guarded } from "./errors.js";
import { focusOf } from "./focus-source.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { queueText } from "./queue-text.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

export const queueCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "List what waits for you, as the Focus view shows it",
		description:
			"Decisions first (longest-waiting first), then start questions, each with the card's facts, its question and numbered choices; `decide <KEY> <n>` runs one. The JSON (`items`, `counts`) is a contract for voice and automation clients (ADR 0094). Without --project every project's.",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const address = input.options.project;
				const project =
					address === undefined
						? undefined
						: resolveProject(deps.store, address);
				const queue = await readQueue(focusOf(deps), project?.id);

				return reply(input.options.json, queue, queueText(queue));
			}),
	});
