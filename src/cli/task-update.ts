import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { reply } from "./format.js";
import {
	DESCRIPTION_FILE_OPTION,
	JSON_OPTION,
	KEY_HELP,
	LABELS_OPTION,
	PRIORITY_OPTION,
} from "./options.js";
import { parsePriority } from "./parse.js";
import { resolveTask } from "./resolve.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";
import { taskView } from "./view.js";

export const taskUpdate = (deps: CliDeps) =>
	cliCommand({
		summary: "Update a task's title, description, priority or labels",
		description: "The stage is not changed here: use `move` or `action`.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			title: { type: "string", description: "New title" },
			description: {
				type: "string",
				placeholder: "markdown",
				description: "New description",
			},
			"description-file": DESCRIPTION_FILE_OPTION,
			priority: PRIORITY_OPTION,
			"add-label": { ...LABELS_OPTION, aliases: ["label"] },
			"remove-label": LABELS_OPTION,
			json: JSON_OPTION,
		},
		constraints: [
			{
				kind: "at-least-one",
				options: [
					"title",
					"description",
					"description-file",
					"priority",
					"add-label",
					"remove-label",
				],
			},
		],
		run: (input, ctx) =>
			guarded(async () => {
				const { store } = deps;
				const { options } = input;
				const task = resolveTask(store, input.positionals.key);

				store.updateTask(task.id, {
					title: options.title,
					description: await textOf(
						deps,
						ctx,
						options.description,
						options["description-file"],
					),
					priority: options.priority && parsePriority(options.priority),
				});

				for (const name of options["add-label"]) {
					store.addLabel(task.id, name);
				}

				for (const name of options["remove-label"]) {
					store.removeLabel(task.id, name);
				}

				deps.changed();
				const updated = resolveTask(store, task.id);

				return reply(
					options.json,
					{ task: taskView(store, updated) },
					`Updated ${updated.key}`,
				);
			}),
	});
