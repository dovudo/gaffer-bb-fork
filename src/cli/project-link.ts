import { cliCommand } from "@get-bb/plugin-sdk";
import { LinkRefusal, linkProject } from "../project-link/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION } from "./options.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

const HINTS: Record<LinkRefusal, string> = {
	[LinkRefusal.BadId]:
		"bb project ids look like proj_abc123; run `bb project list`",
	[LinkRefusal.Unreadable]: "check the id with `bb project list`",
	[LinkRefusal.Busy]: "run `bb gaffer-bb list` to see the tasks",
	[LinkRefusal.EngineStarting]: "see `bb gaffer-bb status`",
	[LinkRefusal.NotFound]: "run `bb gaffer-bb project list`",
};

export const projectLink = (deps: CliDeps) =>
	cliCommand({
		summary: "Link a project to another bb project",
		description:
			"Changes the bb project the project's agents run in. Refused while the project has tasks at work. Warns when the project's machine has no source in the new bb project.",
		options: {
			project: {
				type: "string",
				required: true,
				placeholder: "prefix",
				description: "Project prefix such as ABC or its id",
			},
			"bb-project": {
				type: "string",
				required: true,
				placeholder: "proj_id",
				description: "bb project id (proj_...) the agents run in",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const { options } = input;
				const project = resolveProject(deps.store, options.project);
				const result = await linkProject(
					{
						store: deps.store,
						engine: deps.engine,
						...(deps.machine ? { sourceHosts: deps.machine.sourceHosts } : {}),
					},
					project,
					options["bb-project"],
				);

				if (!result.ok) {
					return fail(result.message, result.code, HINTS[result.code]);
				}

				if (result.changed) {
					deps.changed();
				}

				const line = result.changed
					? `Linked project ${project.prefix} to bb project ${result.project.bbProjectId} (was ${project.bbProjectId ?? "none"})`
					: `Project ${project.prefix} is already linked to bb project ${project.bbProjectId}`;

				return reply(
					options.json,
					{
						project: result.project,
						changed: result.changed,
						warning: result.warning,
					},
					result.warning ? `${line}\nWarning: ${result.warning}` : line,
				);
			}),
	});
