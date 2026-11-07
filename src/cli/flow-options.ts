import type {
	PluginCliEnumOption,
	PluginCliStringOption,
} from "@get-bb/plugin-sdk";
import { ApplyMode } from "../versions/index.js";
import { JSON_OPTION, PROJECT_OPTION } from "./options.js";
import { MODES } from "./parse.js";

export const FILE_HELP = "Flow spec JSON file on the invoking machine";

export const VERSION_HELP =
	"Version from `bb gaffer-bb flow history`, or builtin";

export const MODE_OPTION = {
	type: "enum",
	values: MODES,
	default: ApplyMode.Drain,
	description:
		"drain: existing tasks stay on their version; migrate: move them now",
} satisfies PluginCliEnumOption;

export const BASE_OPTION = {
	type: "string",
	required: true,
	placeholder: "N|builtin",
	description: "The version from the same `flow show --json` response",
} satisfies PluginCliStringOption;

// Rollback's base comes from `flow history`, which still works when the latest version is corrupt.
export const ROLLBACK_BASE_OPTION = {
	...BASE_OPTION,
	description: "The active VERSION from `bb gaffer-bb flow history`",
} satisfies PluginCliStringOption;

export const ROLLBACK_OPTIONS = {
	project: PROJECT_OPTION,
	base: ROLLBACK_BASE_OPTION,
	mode: MODE_OPTION,
	json: JSON_OPTION,
};
