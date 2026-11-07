import { cliCommand } from "@get-bb/plugin-sdk";
import { pinResolver } from "../engine/index.js";
import { fail, guarded } from "./errors.js";
import { showHint } from "./flow-hints.js";
import { reply } from "./format.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { pickProject } from "./resolve.js";
import type { CliDeps } from "./types.js";
import type { FlowShown } from "./types-flow.js";

// pinResolver falls back to the store while the engine starts; the header goes to stderr so
// `> flow.json` keeps only the spec.
export const flowShow = (deps: CliDeps) =>
	cliCommand({
		summary: "Show the active flow spec of a project and its version",
		description:
			"Edit `spec` from one `--json` response and pass its `version` to `flow apply --base` (null → builtin).",
		options: { project: PROJECT_OPTION, json: JSON_OPTION },
		run: (input, ctx) =>
			guarded(async () => {
				const { store } = deps;
				const given = input.options.project;
				const project = pickProject(store, given, ctx);
				const latest = store.latestFlowVersion(project.id);
				const read = pinResolver(store, deps.engine()).ofVersion(
					latest?.id ?? null,
				);

				if (!read.ok) {
					return fail(read.reason, "invalid_version", showHint(given));
				}

				const shown: FlowShown = {
					project,
					version: read.version,
					spec: read.spec,
				};

				if (input.options.json) {
					return reply(true, shown, "");
				}

				const runs =
					read.version === null
						? "the built-in kanban"
						: `version ${read.version}`;

				return {
					exitCode: 0,
					stdout: `${JSON.stringify(read.spec, null, 2)}\n`,
					stderr: `${project.prefix} runs ${runs}\n`,
				};
			}),
	});
