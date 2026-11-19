import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";

// The English copies of the pinned flows (claude-sol v6, ops v2), and the copies whose labels name a verb and
// its object (claude-sol v9, ops v5): only labels and titles may differ, every id, stage, effect, action and
// parameter stays identical, so a running task and its history are not affected.
const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const text = (name: string) =>
	readFileSync(
		new URL(`../../flows-proposed/${name}`, import.meta.url),
		"utf8",
	);
const WORDING = new Set(["label", "title"]);
const withoutWording = (value: unknown): unknown => {
	if (Array.isArray(value)) {
		return value.map(withoutWording);
	}

	if (value && typeof value === "object") {
		return Object.fromEntries(
			Object.entries(value).map(([key, inner]) => [
				key,
				WORDING.has(key) ? null : withoutWording(inner),
			]),
		);
	}

	return value;
};

describe.each([
	["claude-sol.v6.flow.json", "claude-sol.v7.flow.json"],
	["ops.v2.flow.json", "ops.v3.flow.json"],
	["claude-sol.v8.flow.json", "claude-sol.v9.flow.json"],
	["ops.v4.flow.json", "ops.v5.flow.json"],
])("flows-proposed/%s -> %s", (pinned, english) => {
	it("is accepted by flow validate", async () => {
		const cli = fresh({ "/work/flow.json": text(english) });
		const json = await cli.json(validate, ctx);

		expect(json.body).toMatchObject({ valid: true });
	});

	it("has no Cyrillic text", () => {
		expect(text(english)).not.toMatch(/[А-Яа-яЁё]/);
	});

	it("differs from the pinned flow only in labels and titles", () => {
		expect(withoutWording(JSON.parse(text(english)))).toEqual(
			withoutWording(JSON.parse(text(pinned))),
		);
		expect(text(english)).not.toBe(text(pinned));
	});
});
