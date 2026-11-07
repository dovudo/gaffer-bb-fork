import { describe, expect, it } from "vitest";
import { parseFlowSpec } from "./parse.js";
import { protoIssues } from "./proto.js";
import { minimalSpec } from "./test-spec.js";

// The minimal spec as JSON with `entry` inserted after `anchor`; JSON.parse
// makes `__proto__` an own key, which zod's record would drop.
const parsed = (anchor: string, entry: string): unknown =>
	JSON.parse(
		JSON.stringify(minimalSpec()).replace(anchor, `${anchor}${entry},`),
	);

const issuesOf = (input: unknown): string[] => {
	const result = parseFlowSpec(input);

	return "issues" in result ? result.issues : [];
};

describe("protoIssues", () => {
	it("leaves anything that is not an object to zod", () => {
		expect(protoIssues("x")).toEqual([]);
		expect(protoIssues({ stages: 1, effects: null })).toEqual([]);
		expect(protoIssues({ effects: { go: 1, stop: { params: 1 } } })).toEqual(
			[],
		);
	});

	it.each([
		[
			'"stages":{',
			'"__proto__":{"actions":[]}',
			"stages.__proto__: stage id must start with a lowercase letter and use only a-z, 0-9 and _",
		],
		[
			'"effects":{',
			'"__proto__":{"block":"goto","params":{"stage":"todo"},"label":"X"}',
			"effects.__proto__: effect name must start with a lowercase letter and use only letters and digits",
		],
		[
			'"params":{',
			'"__proto__":1',
			'effects.go.params.__proto__: Unrecognized key: "__proto__"',
		],
	])("rejects an own __proto__ key after %s", (anchor, entry, line) => {
		expect(issuesOf(parsed(anchor, entry))).toEqual([line]);
	});
});
