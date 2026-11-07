import { cliCommand } from "@get-bb/plugin-sdk";
import { versionEntry } from "../versions/index.js";
import { guarded } from "./errors.js";
import { historyTable } from "./flow-history-rows.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";
import type { FlowHistory } from "./types-flow.js";

// Reads only the store, so it works while the engine starts.
export const flowHistory = ({ store }: CliDeps) =>
	cliCommand({
		summary: "List the flow versions of a project",
		description:
			"TASKS counts all tasks pinned to a version, done and canceled included.",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const project = pickProject(store, input.options.project, ctx);
				const history: FlowHistory = {
					project,
					versions: store.listFlowVersions(project.id).map(versionEntry),
					pins: store.taskPins(project.id),
				};

				return reply(
					input.options.json,
					history,
					historyTable(history.versions, history.pins),
				);
			}),
	});
