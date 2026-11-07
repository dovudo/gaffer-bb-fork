import { cliCommand } from "@get-bb/plugin-sdk";
import { guarded } from "./errors.js";
import { detail, reply } from "./format.js";
import { JSON_OPTION } from "./options.js";
import type { CliDeps } from "./types.js";

export const statusCommand = ({ store, engineStatus }: CliDeps) =>
	cliCommand({
		summary: "Show the engine state and task counts",
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const engine = engineStatus();
				const counts: Record<string, number> = {};

				for (const task of store.listTasks()) {
					counts[task.stage] = (counts[task.stage] ?? 0) + 1;
				}

				const stages = Object.entries(counts).map(
					([stage, count]) => `${stage}=${count}`,
				);
				const text = detail([
					[
						"Engine",
						engine.ready
							? "ready"
							: `starting (${engine.message ?? "no message"})`,
					],
					["Projects", store.listProjects().length],
					["Tasks", stages.join(" ") || "none"],
				]);

				return reply(input.options.json, { engine, tasks: counts }, text);
			}),
	});
