import type {
	PluginCliBooleanOption,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";
import { fail } from "./errors.js";
import { JSON_OPTION } from "./options.js";

// The choice's number as `queue` lists it (1-based).
export const choiceOf = (raw: string) =>
	/^[1-9]\d{0,2}$/.test(raw.trim())
		? Number(raw.trim())
		: fail(`choice must be a number from \`queue\`: ${raw}`, "invalid_value");

export const DECIDE_OPTIONS = {
	text: {
		type: "string",
		placeholder: "text",
		description: "The instruction of a choice that goes with one",
	} satisfies PluginCliStringOption,
	confirm: {
		type: "boolean",
		description: "Run a choice that cannot be taken back",
	} satisfies PluginCliBooleanOption,
	id: {
		type: "string",
		placeholder: "wait-id",
		description:
			"The wait's id from `queue`: refuse if what is asked changed since",
	} satisfies PluginCliStringOption,
	json: JSON_OPTION,
};
