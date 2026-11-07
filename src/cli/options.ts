import type {
	PluginCliBooleanOption,
	PluginCliEnumOption,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";
import { PRIORITIES } from "./parse.js";

export const JSON_OPTION = {
	type: "boolean",
	description: "Emit machine-readable JSON",
} satisfies PluginCliBooleanOption;

export const PROJECT_OPTION = {
	type: "string",
	placeholder: "prefix-or-id",
	description:
		"Project prefix such as ABC or its id, never a bb project id; run `bb gaffer-bb project list`",
} satisfies PluginCliStringOption;

export const KEY_HELP = "Task key such as ABC-12 (case-insensitive) or its id";

export const LABELS_OPTION = {
	type: "string",
	repeatable: true,
	split: ",",
	placeholder: "name",
	description: "Label name; repeat the flag or pass a comma-separated list",
} satisfies PluginCliStringOption;

export const PRIORITY_OPTION = {
	type: "enum",
	values: PRIORITIES,
	description: "Task priority",
} satisfies PluginCliEnumOption;

export const DESCRIPTION_FILE_OPTION = {
	type: "string",
	placeholder: "path",
	description:
		"Read the description from this UTF-8 file on the invoking machine",
} satisfies PluginCliStringOption;
