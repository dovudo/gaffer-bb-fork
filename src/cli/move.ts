import { cliCommand } from "@get-bb/plugin-sdk";
import { requestStage } from "../engine/index.js";
import { engineOf, refused } from "./engine-guard.js";
import { guarded } from "./errors.js";
import { reply } from "./format.js";
import { knownName } from "./known-name.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { STAGES } from "./parse.js";
import { pinnedNames } from "./pinned-names.js";
import { resolveTask } from "./resolve.js";
import { type CliDeps, NameKind } from "./types.js";

export const moveCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Move a task to a stage through the flow rules",
		description:
			"Between two built-in stages a move runs the kanban effect for that pair when the current stage lists it unchanged from kanban. Otherwise it runs the current stage's first own action that goes to the target directly (goto, stopThen or notify). If neither exists, run the named action with `action`; an impossible move is refused. See `flow show` for the stages.",
		positionals: [
			{ name: "key", description: KEY_HELP, required: true },
			{ name: "stage", description: "Target stage", required: true },
		],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const stages = pinnedNames(deps, task)?.stages;
				const target = knownName(
					NameKind.Stage,
					STAGES,
					stages,
				)(input.positionals.stage);
				const result = await requestStage(engineOf(deps), task.id, target);

				return result.ok
					? reply(
							input.options.json,
							{ ok: true, effect: result.effect },
							`${task.key}: moved to ${target} (${result.effect})`,
						)
					: refused(result.message);
			}),
	});
