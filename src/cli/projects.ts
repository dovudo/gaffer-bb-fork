import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { detail, reply, table } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { projectCreate } from "./project-create.js";
import { projectLink } from "./project-link.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

export const projectCommands = (deps: CliDeps) => ({
	"project create": projectCreate(deps),
	"project link": projectLink(deps),
	"project list": cliCommand({
		summary: "List projects",
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const projects = deps.store.listProjects();
				const rows = projects.map((item) => [
					item.prefix,
					item.name,
					item.bbProjectId ?? "-",
				]);
				const text = table(
					["PREFIX", "NAME", "BB PROJECT"],
					rows,
					"No projects.",
				);

				return reply(input.options.json, { projects }, text);
			}),
	}),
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
