import { cliCommand } from "@get-bb/plugin-sdk";
import { prefixFor } from "../project-manage/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION } from "./options.js";
import type { CliDeps } from "./types.js";

export const projectCreate = ({ store, changed }: CliDeps) =>
	cliCommand({
		summary: "Create a project",
		unexpectedPositionalHint: "the project name belongs in --name <name>.",
		options: {
			name: { type: "string", required: true, description: "Project name" },
			prefix: {
				type: "string",
				placeholder: "PREFIX",
				description:
					"Task key prefix: uppercase letters and digits, starts with a letter, at most 10 (derived from --name when omitted)",
			},
			"bb-project": {
				type: "string",
				placeholder: "proj_id",
				aliases: ["link-bb-project"],
				description:
					"bb project id (proj_...) the agents run in; defaults to the invoking project",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const name = input.options.name;
				const picked = prefixFor(name, input.options.prefix);

				if (!picked.ok) {
					return fail(picked.message, "invalid_value", "use A-Z and 0-9");
				}

				const { prefix } = picked;

				const bbProjectId = input.options["bb-project"] ?? ctx.projectId;
				const project = store.createProject({ prefix, name, bbProjectId });
				changed();

				return reply(
					input.options.json,
					{ project },
					`Created project ${project.prefix}  ${project.name}`,
				);
			}),
	});
