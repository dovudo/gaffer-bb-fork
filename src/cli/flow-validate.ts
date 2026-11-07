import { cliCommand } from "@get-bb/plugin-sdk";
import { applyChecks } from "../engine/index.js";
import { applyWarnings } from "../versions/index.js";
import { engineOf } from "./engine-guard.js";
import { guarded } from "./errors.js";
import { VALIDATE_HINT } from "./flow-hints.js";
import { issuesFail, specFileOf } from "./flow-input.js";
import { FILE_HELP } from "./flow-options.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";
import type { FlowValidated } from "./types-flow.js";

export const flowValidate = (deps: CliDeps) =>
	cliCommand({
		summary: "Check a flow spec file without storing it",
		positionals: [{ name: "file", description: FILE_HELP, required: true }],
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const project = pickProject(deps.store, input.options.project, ctx);
				const value = await specFileOf(deps, ctx, input.positionals.file);
				const checked = applyChecks(engineOf(deps), project.id, value);

				if ("issues" in checked) {
					return issuesFail(checked.issues, "invalid_spec", VALIDATE_HINT);
				}

				const warnings = applyWarnings(checked.spec);
				const validated: FlowValidated = { project, valid: true, warnings };

				return reply(
					input.options.json,
					validated,
					["valid", ...warnings].join("\n"),
				);
			}),
	});
