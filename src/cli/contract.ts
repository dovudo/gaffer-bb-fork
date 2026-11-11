import { cliCommand } from "@get-bb/plugin-sdk";
import { contractText, readStored, saveDraft } from "../contract/index.js";
import { REFERENCE_PRESET } from "../store/index.js";
import { fail, guarded } from "./errors.js";
import { reply } from "./format.js";
import { JSON_OPTION, KEY_HELP } from "./options.js";
import { resolveTask } from "./resolve.js";
import { textOf } from "./text.js";
import type { CliDeps } from "./types.js";

const parsedJson = (text: string): unknown => {
	try {
		return JSON.parse(text);
	} catch (error) {
		return fail(
			`the file is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
			"invalid_json",
		);
	}
};

// The editable part of a contract: what `contract set` takes back (no status, no evidence).
const editable = (stored: NonNullable<ReturnType<typeof readStored>>) => ({
	...stored.contract,
	criteria: stored.contract.criteria.map(({ id, text, check, priority }) => ({
		id,
		text,
		check,
		priority,
	})),
});

export const contractCommands = (deps: CliDeps) => ({
	"contract show": cliCommand({
		summary: "Show a task's contract: goal, criteria with status, gates",
		description:
			"The contract says what counts as done. Statuses and evidence are set only by the evaluator. With --draft the JSON has only what `contract set` accepts.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			draft: {
				type: "boolean",
				description: "Print the editable JSON (no status, no evidence)",
			},
			json: JSON_OPTION,
		},
		run: (input) =>
			guarded(async () => {
				const task = resolveTask(deps.store, input.positionals.key);
				const stored = readStored(deps.store, task.id);

				if (!stored) {
					return fail(`${task.key} has no contract`, "no_contract");
				}

				if (input.options.draft) {
					return reply(true, editable(stored), "");
				}

				return reply(
					input.options.json,
					{ contract: stored.contract, approvedAt: stored.approvedAt },
					contractText(task.key, stored),
				);
			}),
	}),
	"contract set": cliCommand({
		summary: "Create or replace a task's contract from a JSON file (owner)",
		description:
			"JSON: {goal, criteria:[{id?, text, check:{kind: command|inspect|owner, how}, priority?: must|want}], gates?, assumptions?, outOfScope?, runbook?}. priority defaults to must; done needs every must passed, a want never blocks it. A criterion you did not change keeps its status and evidence; an edited or new one is pending. A file with status or evidence is refused. Agent threads of the task cannot use this command.",
		positionals: [{ name: "key", description: KEY_HELP, required: true }],
		options: {
			file: {
				type: "string",
				placeholder: "path",
				required: true,
				description:
					"Read the contract JSON from this file on the invoking machine",
			},
			json: JSON_OPTION,
		},
		run: (input, ctx) =>
			guarded(async () => {
				const { store } = deps;
				const task = resolveTask(store, input.positionals.key);
				const link = ctx.threadId ? store.getThread(ctx.threadId) : undefined;

				if (link?.taskId === task.id && link.presetName !== REFERENCE_PRESET) {
					return fail(
						`the contract of ${task.key} is changed by its owner, not by an agent of the task`,
						"owner_only",
						"write what you think is wrong in a comment or under `Needs owner` in PROGRESS.md",
					);
				}

				const text = await textOf(deps, ctx, undefined, input.options.file);
				const saved = saveDraft(store, task.id, parsedJson(text ?? ""));

				if (!saved.ok) {
					return fail(
						`invalid contract: ${saved.errors.join("; ")}`,
						"invalid_contract",
					);
				}

				deps.changed();

				return reply(
					input.options.json,
					{ contract: saved.contract },
					`${task.key}: contract saved (${saved.contract.criteria.length} criteria)`,
				);
			}),
	}),
});
