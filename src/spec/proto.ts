import { EFFECT_NAME_RULE, STAGE_ID_RULE } from "./schema.js";
import type { Issue } from "./types.js";

const PROTO = "__proto__";

const isObject = (value: unknown): value is object =>
	typeof value === "object" && value !== null;

const hasOwnProto = (value: unknown): boolean =>
	isObject(value) && Object.hasOwn(value, PROTO);

const paramsIssues = (effects: object): Issue[] => {
	const entries: [string, unknown][] = Object.entries(effects);

	return entries.flatMap(([effectName, effect]) =>
		isObject(effect) && "params" in effect && hasOwnProto(effect.params)
			? [
					{
						path: ["effects", effectName, "params", PROTO],
						message: `Unrecognized key: "${PROTO}"`,
					},
				]
			: [],
	);
};

// zod's record drops an own `__proto__` key without running the key schema, and
// JSON.parse creates one. Reported for raw `stages`, `effects` and each effect's
// `params`; anything that is not an object is left to zod.
export const protoIssues = (input: unknown): Issue[] => {
	const issues: Issue[] = [];

	if (!isObject(input)) {
		return issues;
	}

	if ("stages" in input && hasOwnProto(input.stages)) {
		issues.push({ path: ["stages", PROTO], message: STAGE_ID_RULE });
	}

	if ("effects" in input && isObject(input.effects)) {
		if (hasOwnProto(input.effects)) {
			issues.push({ path: ["effects", PROTO], message: EFFECT_NAME_RULE });
		}

		issues.push(...paramsIssues(input.effects));
	}

	return issues;
};
