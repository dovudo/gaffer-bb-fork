import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { reply, table } from "./format.js";
import { liveStages, stageOfTask } from "./live-stage.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { parseStage, STAGES } from "./parse.js";
import { resolveProject } from "./resolve.js";
import type { CliDeps } from "./types.js";
import { taskView } from "./view.js";

export const taskList = ({ store, engine }: CliDeps) =>
	cliCommand({
		summary: "List and filter tasks",
		options: {
			project: PROJECT_OPTION,
			stage: {
				type: "enum",
				values: STAGES,
				aliases: ["status"],
				description: "Keep only tasks in this stage",
			},
			search: {
				type: "string",
				placeholder: "query",
				aliases: ["query", "q"],
				description: "Match title and description text",
			},
			limit: {
				type: "integer",
				min: 1,
				max: 500,
				default: 100,
				description: "Most rows to return",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const { options } = input;
				const project =
					options.project && resolveProject(store, options.project);
				const stages = await liveStages({ engine });
				const wanted = options.stage ? parseStage(options.stage) : null;
				// Filtered by the engine's stage, not the stored one, so a task in ai_review is not listed as needs_human.
				const found = store
					.listTasks({
						...(project ? { projectId: project.id } : {}),
						...(options.search ? { search: options.search } : {}),
					})
					.filter((task) => !wanted || stageOfTask(stages, task) === wanted);
				const tasks = found.slice(0, options.limit);
				const rows = tasks.map((task) => [
					task.key,
					stageOfTask(stages, task),
					task.priority,
					task.title,
				]);
				const text = table(
					["KEY", "STAGE", "PRIORITY", "TITLE"],
					rows,
					"No tasks.",
				);

				return reply(
					options.json,
					{
						tasks: tasks.map((task) => ({
							...taskView(store, task),
							stage: stageOfTask(stages, task),
						})),
						total: found.length,
					},
					text,
				);
			}),
	});
