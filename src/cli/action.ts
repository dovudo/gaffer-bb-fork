import { cliCommand } from "@get-bb/plugin-sdk";
import { checkedCall } from "../engine/index.js";
import { actionPrepare } from "./action-prepare.js";
import { engineOf, refused } from "./engine-guard.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { knownName } from "./known-name.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { EFFECTS } from "./parse.js";
import { pinnedNames } from "./pinned-names.js";
import { resolveTask } from "./resolve.js";
import { type CliDeps, NameKind } from "./types.js";

export const actionCommand = (deps: CliDeps) =>
	cliCommand({
		summary: "Run an action of the task's stage",
		description:
			"Effect: any action the task's stage lists (see `show <key>` Actions). An action that needs a change request takes --comment, written as a user comment; a refusal names the reason.",
		positionals: [
			{ name: "key", description: KEY_HELP, required: true },
			{ name: "effect", description: "Effect name", required: true },
		],
		options: {
			comment: {
				type: "string",
				placeholder: "text",
				description: "The change request of an action that needs one",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const { comment } = input.options;

				if (comment !== undefined && !comment.trim()) {
					return fail("comment must not be blank", "invalid_value");
				}

				const task = resolveTask(deps.store, input.positionals.key);
				const effects = pinnedNames(deps, task)?.effects;
				const effect = knownName(
					NameKind.Effect,
					EFFECTS,
					effects,
				)(input.positionals.effect);
				const request = { comment, threadId: ctx.threadId };
				const result = await checkedCall(
					engineOf(deps),
					task.id,
					effect,
					actionPrepare(deps, task, request),
				);

				return result.ok
					? reply(
							input.options.json,
							{ ok: true, effect },
							`${task.key}: ${effect} done`,
						)
					: refused(result.reason);
			}),
	});
