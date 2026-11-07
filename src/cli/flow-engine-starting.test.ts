import { describe, expect, it } from "vitest";
import { KANBAN_SPEC } from "../spec/index.js";
import { openStore } from "../store/test-db.js";
import { fakeThreads } from "../threads/index.js";
import { cliSpec } from "./index.js";

// The CLI while the engine starts, over a project with one stored version and a flow.json.
const startingCli = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	store.addFlowVersion(project.id, JSON.stringify(KANBAN_SPEC));
	const registration = cliSpec({
		store,
		engine: () => null,
		threads: fakeThreads().threads,
		readFile: async () => JSON.stringify(KANBAN_SPEC),
		changed: () => {},
		engineStatus: () => ({ ready: false, message: null }),
	});
	const json = async (argv: string[]) => {
		const result = await registration.run([...argv, "--json"], {
			cwd: "/work",
		});

		return JSON.parse(result.stdout ?? "null");
	};

	return { store, project, json };
};

describe("flow commands while the engine starts", () => {
	it.each([
		["apply", ["flow", "apply", "flow.json", "--base", "1"]],
		["migrate", ["flow", "migrate"]],
		["rollback", ["flow", "rollback", "builtin", "--base", "1"]],
	])(
		"%s fails with engine_starting and stores nothing",
		async (_name, argv) => {
			const cli = startingCli();

			expect(await cli.json(argv)).toMatchObject({
				error: { code: "engine_starting" },
			});
			expect(cli.store.listFlowVersions(cli.project.id)).toHaveLength(1);
		},
	);

	it("rollback checks its inputs before the engine", async () => {
		const cli = startingCli();

		expect(
			await cli.json(["flow", "rollback", "x", "--base", "1"]),
		).toMatchObject({ error: { code: "invalid_value" } });
	});

	it("show and history read the store", async () => {
		const cli = startingCli();

		expect(await cli.json(["flow", "show"])).toMatchObject({ version: 1 });
		expect(await cli.json(["flow", "history"])).toMatchObject({
			versions: [{ version: 1 }],
		});
	});
});
