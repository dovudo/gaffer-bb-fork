import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { detail, reply } from "./format.js";
import { liveStages, stageOfTask } from "./live-stage.js";
import { JSON_OPTION } from "./options.js";
import type { CliDeps } from "./types.js";

export const statusCommand = ({ store, engine, engineStatus }: CliDeps) =>
	cliCommand({
		summary: "Show the engine state and task counts",
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const state = engineStatus();
				const live = await liveStages({ engine });
				const counts: Record<string, number> = {};

				for (const task of store.listTasks()) {
					const stage = stageOfTask(live, task);

					counts[stage] = (counts[stage] ?? 0) + 1;
				}

				const stages = Object.entries(counts).map(
					([stage, count]) => `${stage}=${count}`,
				);
				const text = detail([
					[
						"Engine",
						state.ready
							? "ready"
							: `starting (${state.message ?? "no message"})`,
					],
					["Projects", store.listProjects().length],
					["Tasks", stages.join(" ") || "none"],
				]);

				return reply(
					input.options.json,
					{ engine: state, tasks: counts },
					text,
				);
			}),
	});
