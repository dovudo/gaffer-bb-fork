import { cliCommand } from "@get-bb/plugin-sdk";
import { decideTask } from "../focus/index.js";
import { choiceOf, DECIDE_OPTIONS } from "./decide-options.js";
import { fail, guarded } from "./errors.js";
import { focusOf } from "./focus-source.js";
import { reply } from "./format.js";
import { KEY_HELP } from "./options.js";
import { refuseOwnAgent } from "./own-agent.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// Runs a choice of a task's current wait as the Focus card's button does (ADR 0094); the guards run in the server.
export const decideCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Run choice <n> of what a task asks you, as the Focus card does",
		description:
			"The choices and their numbers are those `queue` lists. Refused, with nothing run: a choice that cannot be taken back without --confirm (the refusal says what it would do), one only the task panel runs, one that goes with an instruction without --text, a task that no longer waits, or --id that no longer matches what it asks. Agent threads of the task cannot use this command.",
		positionals: [
			{ name: "key", description: KEY_HELP, required: true },
			{
				name: "n",
				description: "The choice's number (1-based)",
				required: true,
			},
		],
		options: DECIDE_OPTIONS,
		run: (input, ctx) =>
			guarded(async () => {
				const { options } = input;
				const task = resolveTask(deps.store, input.positionals.key);
				const text = options.text?.trim() ? options.text.trim() : null;

				refuseOwnAgent(deps.store, ctx, task, "decisions");

				const done = await decideTask(focusOf(deps), task, {
					n: choiceOf(input.positionals.n),
					text,
					confirm: options.confirm === true,
					id: options.id ?? null,
				});

				if (!done.ok) {
					return fail(done.message, done.refusal);
				}

				return reply(
					options.json,
					{
						ok: true,
						key: task.key,
						id: done.item.id,
						n: done.choice.n,
						label: done.choice.label,
					},
					`${task.key}: «${done.choice.label}» done`,
				);
			}),
	});
