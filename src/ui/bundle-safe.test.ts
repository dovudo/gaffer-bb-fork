import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The app bundle is built for the browser: a file under src/ui or app must not import src/settings/schema.ts,
// which pulls node:path in (the build then fails with "Could not resolve node:path"). Runtime values the form
// needs live in Node-free files such as src/settings/human-check.ts.
const files = (dir: string): string[] =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
		entry.isDirectory()
			? files(path.join(dir, entry.name))
			: /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)
				? [path.join(dir, entry.name)]
				: [],
	);

describe("the browser bundle", () => {
	it("imports no runtime value from settings/schema", () => {
		const offenders = [...files("src/ui"), ...files("app")].filter((file) =>
			/^import (?!type\b)[^;]*settings\/schema\.js/m.test(
				readFileSync(file, "utf8"),
			),
		);

		expect(offenders).toEqual([]);
	});
});
