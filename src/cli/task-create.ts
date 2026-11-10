import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { reply } from "./format.js";
import {
	DESCRIPTION_FILE_OPTION,
	JSON_OPTION,
	LABELS_OPTION,
	PRIORITY_OPTION,
	PROJECT_OPTION,
} from "./options.js";
import { parsePriority } from "./parse.js";
import { pickProject, resolveTask } from "./resolve.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";
import { taskView } from "./view.js";

export const taskCreate = (deps: CliDeps) =>
	cliCommand({
		summary: "Create a task in the backlog",
		unexpectedPositionalHint: "the task title belongs in --title <title>.",
		options: {
			project: PROJECT_OPTION,
			title: {
				type: "string",
				required: true,
				aliases: ["name"],
				description: "Task title",
			},
			description: {
				type: "string",
				placeholder: "markdown",
				aliases: ["body"],
				description: "Markdown description",
			},
			"description-file": DESCRIPTION_FILE_OPTION,
			priority: PRIORITY_OPTION,
			label: LABELS_OPTION,
			parent: {
				type: "string",
				placeholder: "key",
				description: "Parent task key",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const { store } = deps;
				const { options } = input;
				const project = pickProject(store, options.project, ctx);

				store.assertNotArchived(project.id);

				const parent = options.parent && resolveTask(store, options.parent);
				const created = store.createTask({
					projectId: project.id,
					title: options.title,
					description: await textOf(
						deps,
						ctx,
						options.description,
						options["description-file"],
					),
					priority: options.priority && parsePriority(options.priority),
					parentTaskId: parent ? parent.id : undefined,
				});

				for (const name of options.label) {
					store.addLabel(created.id, name);
				}

				deps.changed();
				const text = `Created ${created.key}  ${created.title}`;

				return reply(options.json, { task: taskView(store, created) }, text);
			}),
	});
