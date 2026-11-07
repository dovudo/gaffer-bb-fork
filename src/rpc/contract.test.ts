import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { PingOutput } from "./contract.js";
import { version } from "./version.js";

describe("ping contract", () => {
	it("accepts ok with a version", () => {
		expect(PingOutput.parse({ ok: true, version: "0.1.0" })).toEqual({
			ok: true,
			version: "0.1.0",
		});
	});

	it("rejects ok false and a missing version", () => {
		expect(PingOutput.safeParse({ ok: false, version: "0.1.0" }).success).toBe(
			false,
		);
		expect(PingOutput.safeParse({ ok: true }).success).toBe(false);
	});
});

describe("version", () => {
	it("matches package.json", () => {
		const pkg = z
			.object({ version: z.string() })
			.parse(JSON.parse(readFileSync("package.json", "utf8")));

		expect(version).toBe(pkg.version);
	});
});
