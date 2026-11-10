import { z } from "zod";
import { EffectName } from "../flow/index.js";
import { derivePrefixOf, PREFIX_PATTERN } from "../project-manage/index.js";
import { Priority, Stage } from "../store/index.js";
import { ApplyMode } from "../versions/index.js";
import { fail } from "./errors.js";

const enumOf = <Value extends string>(
	schema: z.ZodType<Value>,
	name: string,
	values: string[],
) => {
	return (input: string): Value => {
		const parsed = schema.safeParse(input);

		return parsed.success
			? parsed.data
			: fail(
					`unknown ${name}: ${input}`,
					"invalid_value",
					`one of: ${values.join(", ")}`,
				);
	};
};

export const PRIORITIES = Object.values(Priority);
export const STAGES = Object.values(Stage);
export const EFFECTS = Object.values(EffectName);
export const MODES = Object.values(ApplyMode);

export const parsePriority = enumOf(z.enum(Priority), "priority", PRIORITIES);
export const parseStage = enumOf(z.enum(Stage), "stage", STAGES);
export const parseMode = enumOf(z.enum(ApplyMode), "mode", MODES);

// A task key prefix from a project name: uppercase letters and digits, starts with a letter, 10 at most.
export const derivePrefix = (name: string): string =>
	derivePrefixOf(name) ??
	fail(
		"cannot derive a prefix from the name",
		"invalid_value",
		"pass --prefix",
	);

export { PREFIX_PATTERN };
