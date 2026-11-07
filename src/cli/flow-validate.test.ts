import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { securityReviewEdit } from "../../test/fixtures/security-review.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { cliSpec } from "./index.js";

const validate = ["flow", "validate", "flow.json"];
const ctx = { cwd: "/work" };
const fresh = versionedClis();
const fileOf = (text: string) => ({ "/work/flow.json": text });

describe("flow validate", () => {
	it("accepts the kanban spec without storing it", async () => {
		const cli = fresh(fileOf(JSON.stringify(KANBAN_SPEC)));
		const text = await cli.run(validate, ctx);
		const json = await cli.json(validate, ctx);

		expect(text.stdout).toBe("valid");
		expect(json.body).toMatchObject({ valid: true, warnings: [] });
		expect(cli.store.listFlowVersions(cli.project.id)).toEqual([]);
		expect(cli.published).toEqual([]);
	});

	it("warns about a custom stage", async () => {
		const spec = securityReviewEdit(KANBAN_SPEC);
		const cli = fresh(fileOf(JSON.stringify(spec)));
		const text = await cli.run(validate, ctx);

		expect(text.stdout).toMatch(
			/^valid\nstages\.security_review: not a built-in stage/u,
		);
	});

	it("fails with invalid_json for a file that is not JSON", async () => {
		const cli = fresh(fileOf("{"));

		expect((await cli.json(validate, ctx)).body).toMatchObject({
			error: { code: "invalid_json" },
		});
	});

	it("says the engine is starting when it is not built", async () => {
		const base = createTestCli({ "/work/flow.json": "{}" });
		const registration = cliSpec({
			store: base.store,
			engine: () => null,
			threads: base.threads,
			readFile: async () => "{}",
			changed: () => {},
			engineStatus: () => ({ ready: false, message: null }),
		});
		const result = await registration.run([...validate, "--json"], ctx);

		expect(JSON.parse(result.stdout ?? "null")).toMatchObject({
			error: { code: "engine_starting" },
		});
	});
});
