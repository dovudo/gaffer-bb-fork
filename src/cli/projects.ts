import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { detail, reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { projectCreate } from "./project-create.js";
import { projectLink } from "./project-link.js";
import { projectList } from "./project-list.js";
import {
	projectArchive,
	projectDelete,
	projectRename,
	projectUnarchive,
} from "./project-manage.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

export const projectCommands = (deps: CliDeps) => ({
	"project create": projectCreate(deps),
	"project link": projectLink(deps),
	"project list": projectList(deps),
	"project archive": projectArchive(deps),
	"project unarchive": projectUnarchive(deps),
	"project rename": projectRename(deps),
	"project delete": projectDelete(deps),
	"project show": cliCommand({
		summary: "Show one project",
		positionals: [
			{
				name: "project",
				description: PROJECT_OPTION.description,
				required: true,
			},
		],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const project = resolveProject(deps.store, input.positionals.project);
				const labels = deps.store.listProjectLabels(project.id);
				const text = detail([
					["Project", `${project.prefix} — ${project.name}`],
					["ID", project.id],
					["BB project", project.bbProjectId ?? "-"],
					["Next task", `${project.prefix}-${project.nextTaskNumber}`],
					["Labels", labels.join(", ") || "-"],
					["Created", project.createdAt],
				]);

				return reply(input.options.json, { project, labels }, text);
			}),
	}),
});
