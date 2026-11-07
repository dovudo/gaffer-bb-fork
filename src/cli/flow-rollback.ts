import { cliCommand } from "@get-bb/plugin-sdk";
import { engineOf } from "./engine-guard.js";
import { guarded } from "./errors.js";
import { rollbackBaseHint, rollbackHint } from "./flow-hints.js";
import { ROLLBACK_OPTIONS, VERSION_HELP } from "./flow-options.js";
import { rollbackInput } from "./flow-rollback-input.js";
import { noopReply, storeRollback } from "./flow-rollback-reply.js";
import {
	activeSpec,
	sameSpec,
	staleBase,
	targetSpec,
} from "./flow-rollback-target.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

// The check order is ADR 0032's.
export const flowRollback = (deps: CliDeps) =>
	cliCommand({
		summary: "Store an earlier flow version again as the next version",
		description:
			"Rolling back to the active spec stores nothing. Drain keeps existing tasks on their version.",
		positionals: [
			{ name: "version", description: VERSION_HELP, required: true },
		],
		options: ROLLBACK_OPTIONS,
		run: (input, ctx) =>
			guarded(async () => {
				const { options } = input;
				const given = options.project;
				const { target, base, mode } = rollbackInput(
					input.positionals.version,
					options,
				);
				const project = pickProject(deps.store, given, ctx);
				const engine = engineOf(deps);
				staleBase(engine, project, base, rollbackBaseHint(given));
				const restored = targetSpec(
					engine,
					project,
					target,
					rollbackHint(given),
				);
				const active = activeSpec(engine, project);

				if (active && sameSpec(active, restored)) {
					return noopReply(options.json, project, target, active.version);
				}

				return storeRollback(
					engine,
					project,
					restored,
					{ target, base, mode },
					given,
					options.json,
				);
			}),
	});
