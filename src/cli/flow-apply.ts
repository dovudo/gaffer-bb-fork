import { cliCommand } from "@get-bb/plugin-sdk";
import { applyFlowVersion } from "../engine/index.js";
import { engineOf } from "./engine-guard.js";
import { guarded } from "./errors.js";
import { applyHeadline } from "./flow-headlines.js";
import { flowHint, VALIDATE_HINT, versionHint } from "./flow-hints.js";
import { flowVersionOf, specFileOf } from "./flow-input.js";
import { BASE_OPTION, FILE_HELP, MODE_OPTION } from "./flow-options.js";
import { applyReply } from "./flow-result.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { parseMode } from "./parse.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";

// The engine publishes; the CLI never calls changed() (ADR 0030).
export const flowApply = (deps: CliDeps) =>
	cliCommand({
		summary: "Store a flow spec file as the project's next flow version",
		description:
			"Take the spec and --base from one `flow show --json` response. Drain keeps existing tasks on their version.",
		positionals: [{ name: "file", description: FILE_HELP, required: true }],
		options: {
			project: PROJECT_OPTION,
			base: BASE_OPTION,
			mode: MODE_OPTION,
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const { options } = input;
				const given = options.project;
				const project = pickProject(deps.store, given, ctx);
				const spec = await specFileOf(deps, ctx, input.positionals.file);
				const base = flowVersionOf(options.base, "--base", versionHint(given));
				const mode = parseMode(options.mode);
				const result = await applyFlowVersion(
					engineOf(deps),
					project.id,
					spec,
					mode,
					{ latest: base },
				);

				return applyReply(options.json, project, result, {
					headline: (applied) =>
						applyHeadline(project.prefix, applied.version, mode),
					staleHint: flowHint(given),
					refusalHint: VALIDATE_HINT,
					body: (applied) => applied,
				});
			}),
	});
