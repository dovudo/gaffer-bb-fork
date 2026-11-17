import { cliCommand } from "@get-bb/plugin-sdk";
import { waitingOn } from "../deps/index.js";
import {
	pinnedActions,
	pinResolver,
	readState,
	taskPinned,
} from "../engine/index.js";
import { guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import { showText } from "./show-text.js";
import { withShownReason } from "./shown-reason.js";
import type { CliDeps } from "./types.js";

export const taskShow = (deps: CliDeps) =>
	cliCommand({
		summary: "Show a task with its engine state, threads and comments",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: { json: JSON_OPTION },
		run: (input) =>
			guarded(async () => {
				const { store } = deps;
				const task = resolveTask(store, input.positionals.key);
				const engine = deps.engine();
				const pinned = taskPinned(store, pinResolver(store, engine), task);
				const state = engine ? await readState(engine, task.id) : null;
				const shown = {
					task,
					labels: store.listTaskLabels(task.id),
					engine: state && withShownReason(state, pinned.ok),
					comments: store.listComments(task.id),
					threads: store.listTaskThreads(task.id),
					waiting: waitingOn(store, task.id).keys,
				};

				return reply(
					input.options.json,
					shown,
					showText(shown, pinnedActions(pinned, task.stage)),
				);
			}),
	});
