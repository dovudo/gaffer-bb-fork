import { describe, expect, it } from "vitest";
import { versionedClis } from "../../test/fakes/versioned-cli.js";
import { KANBAN_SPEC } from "../spec/index.js";
import { showHint } from "./flow-hints.js";

const show = ["flow", "show"];
const fresh = versionedClis();

describe("flow show", () => {
	it("shows the built-in kanban of a fresh project", async () => {
		const cli = fresh();
		const text = await cli.run(show);
		const json = await cli.json(show);

		expect(text.stdout).toBe(`${JSON.stringify(KANBAN_SPEC, null, 2)}\n`);
		expect(text.stderr).toBe("ABC runs the built-in kanban\n");
		expect(json.body).toMatchObject({ version: null, spec: KANBAN_SPEC });
	});

	it("shows the latest stored version by its per-project number", async () => {
		const cli = fresh();
		const other = cli.store.createProject({ prefix: "XYZ", name: "Other" });
		cli.store.addFlowVersion(other.id, JSON.stringify(KANBAN_SPEC));
		cli.store.addFlowVersion(cli.project.id, JSON.stringify(KANBAN_SPEC));

		const json = await cli.json([...show, "--project", "ABC"]);
		const text = await cli.run([...show, "--project", "ABC"]);

		expect(json.body).toMatchObject({ version: 1, spec: KANBAN_SPEC });
		expect(text.stderr).toBe("ABC runs version 1\n");
	});

	it("fails on a corrupt latest version with the recovery hint", async () => {
		const cli = fresh();
		cli.store.addFlowVersion(cli.project.id, "not json");

		const plain = await cli.json(show);
		const given = await cli.json([...show, "--project", "ABC"]);

		expect(plain).toMatchObject({
			exitCode: 1,
			body: { error: { code: "invalid_version", hint: showHint(undefined) } },
		});
		expect(given.body).toMatchObject({ error: { hint: showHint("ABC") } });
		expect(showHint("ABC")).toContain(
			"`bb gaffer-bb flow history --project ABC`",
		);
	});

	it("prints help", async () => {
		const cli = fresh();

		expect((await cli.run([...show, "--help"])).exitCode).toBe(0);
	});
});
