import { fail } from "./errors.js";
import type { NameKind } from "./types.js";

// A built-in name or one the task's stored pin defines, returned unchanged; else fails with invalid_value
// `unknown <kind>: <input>` and the hint `one of: <builtIns>, <defined names not in builtIns>`. With no
// defined extras the output equals today's parse (ADR 0037). Callers pass pinnedNames' stages or effects;
// `defined` undefined (an unreadable pin) returns the input unchanged, so the engine reports the pin's reason.
export const knownName =
	(
		kind: NameKind,
		builtIns: readonly string[],
		defined: readonly string[] | undefined,
	) =>
	(input: string): string => {
		if (defined === undefined) {
			return input;
		}

		const names = [
			...builtIns,
			...defined.filter((name) => !builtIns.includes(name)),
		];

		return names.includes(input)
			? input
			: fail(
					`unknown ${kind}: ${input}`,
					"invalid_value",
					`one of: ${names.join(", ")}`,
				);
	};
