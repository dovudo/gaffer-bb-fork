import { cliCommand } from "@get-bb/plugin-sdk";
import { steerTask } from "../focus/index.js";
import { fail, guarded } from "./errors.js";
import { focusOf } from "./focus-source.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { refuseOwnAgent } from "./own-agent.js";
import { resolveTask } from "./resolve.js";
import type { CliDeps } from "./types.js";

// «Дать указание» / «Поправить курс» of the Focus view (ADR 0094).
export const steerCommand = (deps: CliDeps) =>
	cliCommand({
		summary:
			"Give a task's agent an instruction, as Focus «Дать указание» does",
		description:
			"For a task that waits for your decision the words go as the Focus card sends them: a Review task goes back with them, a Hermes task gets them as your reply, an open question is answered with them; any other task gets them as a comment its live agent thread receives. Agent threads of the task cannot use this command.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			text: {
				type: "string",
				placeholder: "text",
				required: true,
				aliases: ["message"],
				description: "What to tell the agent",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const text = input.options.text.trim();

				refuseOwnAgent(deps.store, ctx, task, "instructions");

				if (text === "") {
					return fail("text must not be blank", "invalid_value");
				}

				const refused = await steerTask(focusOf(deps), task, text);

				if (refused) {
					return fail(refused.message, refused.refusal);
				}

				return reply(
					input.options.json,
					{ ok: true, key: task.key },
					`${task.key}: instruction sent`,
				);
			}),
	});
