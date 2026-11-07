import { fail } from "./errors.js";
import type { CliDeps } from "./types.js";

export const engineOf = ({ engine }: CliDeps) =>
	engine() ??
	fail(
		"the Gaffer engine is starting",
		"engine_starting",
		"retry in a few seconds; see `bb gaffer-bb status`",
	);

export const refused = (reason: string) =>
	fail(
		reason,
		"refused",
		"run `bb gaffer-bb show <key>` to see the allowed actions",
	);
