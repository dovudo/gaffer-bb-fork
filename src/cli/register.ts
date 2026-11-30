import { type BbPluginApi, defineCli } from "@get-bb/plugin-sdk";
import { getRuntime, isReady } from "../core/index.js";
import { CHANGED_CHANNEL } from "../engine/index.js";
import { actionCommands } from "./actions.js";
import { answerCommand } from "./answer.js";
import { askCommand } from "./ask.js";
import { commentCommand } from "./comments.js";
import { contractCommands } from "./contract.js";
import { decideCommand } from "./decide.js";
import { bbReadFile } from "./files.js";
import { flowCommands } from "./flow.js";
import { goalBranchCommand } from "./goal-branch.js";
import { machineCommands } from "./machine.js";
import { planCreate, planShow } from "./plan.js";
import { presetCommands } from "./presets.js";
import { projectCommands } from "./projects.js";
import { queueCommand } from "./queue.js";
import { ruleCommands } from "./rules.js";
import { settingsCommands } from "./settings.js";
import { statusCommand } from "./status.js";
import { steerCommand } from "./steer.js";
import { taskCommands } from "./task-commands.js";
import { threadCommands } from "./threads.js";
import type { CliBase, CliDeps } from "./types.js";

export const cliSpec = (deps: CliDeps) =>
	defineCli({
		name: "gaffer-bb",
		summary:
			"Create and run Gaffer tasks, comments, presets, settings and flows",
		description:
			"Tasks are addressed by key (ABC-12) or id. --project takes a project prefix or id, never a bb project id (proj_...).",
		commands: {
			status: statusCommand(deps),
			...projectCommands(deps),
			...taskCommands(deps),
			comment: commentCommand(deps),
			...contractCommands(deps),
			ask: askCommand(deps),
			answer: answerCommand(deps),
			queue: queueCommand(deps),
			decide: decideCommand(deps),
			steer: steerCommand(deps),
			...actionCommands(deps),
			plan: planCreate(deps),
			"plan-show": planShow(deps),
			"goal-branch": goalBranchCommand(deps),
			...presetCommands(deps),
			...settingsCommands(deps),
			...flowCommands(deps),
			...threadCommands(deps),
			...machineCommands(deps),
			...ruleCommands(deps),
		},
	});

export const registerCli = (bb: BbPluginApi, base: CliBase) => {
	bb.cli.register(
		cliSpec({
			...base,
			readFile: bbReadFile(bb),
			changed: () => bb.realtime.publish(CHANGED_CHANNEL, {}),
			engineStatus: () => ({ ready: isReady(), message: getRuntime().message }),
		}),
	);
};
