import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { reply, table } from "./format.js";
import { JSON_OPTION } from "./options.js";
import { openTasks } from "./project-state.js";
import type { CliDeps } from "./types.js";

export const projectList = (deps: CliDeps) =>
	cliCommand({
		summary: "List projects",
		description:
			"Shows each project's state (active or archived), its health with bb (ok, bb_missing, no_source_on_machine, unknown, or hermes for the Hermes project) and its open tasks. Archived projects are listed only with --all.",
		options: {
			all: {
				type: "boolean",
				description: "Include archived projects",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const listed = input.options.all
					? deps.store.listProjects()
					: deps.store.listActiveProjects();
				const projects = await Promise.all(
					listed.map(async (item) => ({
						...item,
						state: item.archivedAt ? "archived" : "active",
						health: (await deps.health?.of(item)) ?? null,
						openTasks: openTasks(deps.store, item.id),
					})),
				);
				const rows = projects.map((item) => [
					item.prefix,
					item.name,
					item.state,
					item.health?.state ?? "-",
					item.openTasks,
					item.bbProjectId ?? "-",
				]);
				const text = table(
					["PREFIX", "NAME", "STATE", "HEALTH", "OPEN", "BB PROJECT"],
					rows,
					"No projects.",
				);

				return reply(input.options.json, { projects }, text);
			}),
	});
