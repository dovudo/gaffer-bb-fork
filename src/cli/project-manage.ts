import { cliCommand } from "@get-bb/plugin-sdk";
import {
	archiveProject,
	deleteProject,
	renameProject,
	unarchiveProject,
} from "../project-manage/index.js";
import { guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { refused } from "./project-refusal.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

const POSITIONAL = [
	{
		name: "project",
		description: PROJECT_OPTION.description,
		required: true,
	},
] as const;

const manage = (deps: CliDeps) => ({
	store: deps.store,
	engine: deps.engine,
});

export const projectArchive = (deps: CliDeps) =>
	cliCommand({
		summary: "Archive a project",
		description:
			"Hides the project from the board, the pickers and the project chips and refuses new tasks; its tasks are kept and unarchive restores everything. Refused while a task is at work, unless --force.",
		positionals: [...POSITIONAL],
		options: {
			force: {
				type: "boolean",
				description: "Archive although tasks are at work (they keep running)",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const project = resolveProject(deps.store, input.positionals.project);
				const result = await archiveProject(
					manage(deps),
					project,
					input.options.force === true,
				);

				if (!result.ok) {
					return refused(result);
				}

				if (result.changed) {
					deps.changed();
				}

				return reply(
					input.options.json,
					{ project: result.project, changed: result.changed },
					result.changed
						? `Archived project ${project.prefix}`
						: `Project ${project.prefix} is already archived`,
				);
			}),
	});

export const projectUnarchive = (deps: CliDeps) =>
	cliCommand({
		summary: "Restore an archived project",
		positionals: [...POSITIONAL],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const project = resolveProject(deps.store, input.positionals.project);
				const result = unarchiveProject(manage(deps), project);

				if (!result.ok) {
					return refused(result);
				}

				if (result.changed) {
					deps.changed();
				}

				return reply(
					input.options.json,
					{ project: result.project, changed: result.changed },
					result.changed
						? `Restored project ${project.prefix}`
						: `Project ${project.prefix} is not archived`,
				);
			}),
	});

export const projectRename = (deps: CliDeps) =>
	cliCommand({
		summary: "Rename a project",
		description: "Changes the display name; the key prefix stays.",
		positionals: [...POSITIONAL],
		options: {
			name: { type: "string", required: true, description: "New name" },
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const project = resolveProject(deps.store, input.positionals.project);
				const result = renameProject(manage(deps), project, input.options.name);

				if (!result.ok) {
					return refused(result);
				}

				if (result.changed) {
					deps.changed();
				}

				return reply(
					input.options.json,
					{ project: result.project, changed: result.changed },
					`Project ${project.prefix} is named ${result.project.name}`,
				);
			}),
	});

export const projectDelete = (deps: CliDeps) =>
	cliCommand({
		summary: "Delete an archived project that has no tasks",
		description:
			"Removes Gaffer's record of the project (settings, flow versions, labels). Refused unless the project is archived and has no task at all. The bb project is never touched.",
		positionals: [...POSITIONAL],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const project = resolveProject(deps.store, input.positionals.project);
				const result = deleteProject(manage(deps), project);

				if (!result.ok) {
					return refused(result);
				}

				deps.changed();

				return reply(
					input.options.json,
					{ deleted: project.prefix },
					`Deleted project ${project.prefix}`,
				);
			}),
	});
