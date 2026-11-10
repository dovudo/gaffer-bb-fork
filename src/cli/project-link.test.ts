import { describe, expect, it } from "vitest";
import { createTestCli } from "../../test/fakes/cli.js";
import { ensureCoreTask } from "../engine/index.js";
import type { MachinePort } from "./types.js";

// A machine port whose bb projects have the sources in `hosts` (an Error value: bb cannot read it).
const machineWith = (hosts: Record<string, string[] | Error>): MachinePort => ({
	check: async () => {
		throw new Error("not used");
	},
	sourcePath: async () => null,
	sourceHosts: async (bbProjectId) => {
		const found = hosts[bbProjectId];

		if (found === undefined || found instanceof Error) {
			throw found ?? new Error(`project ${bbProjectId} not found`);
		}

		return found;
	},
});

const withProject = (machine?: MachinePort) => {
	const cli = createTestCli({}, machine);
	const project = cli.store.createProject({
		prefix: "TPOPS",
		name: "Ops",
		bbProjectId: "proj_personal",
	});

	return { ...cli, project };
};

const link = (cli: ReturnType<typeof withProject>, ...extra: string[]) =>
	cli.json([
		"project",
		"link",
		"--project",
		"TPOPS",
		"--bb-project",
		"proj_server",
		...extra,
	]);

describe("project link", () => {
	it("changes the bb project of the project and tells the board", async () => {
		const cli = withProject();
		const result = await link(cli);

		expect(result.body.project).toMatchObject({
			prefix: "TPOPS",
			bbProjectId: "proj_server",
		});
		expect(result.body).toMatchObject({ changed: true, warning: null });
		expect(cli.store.getProject(cli.project.id)?.bbProjectId).toBe(
			"proj_server",
		);
		expect(cli.changes).toHaveLength(1);
		expect(
			(
				await cli.run([
					"project",
					"link",
					"--project",
					"tpops",
					"--bb-project",
					"proj_x",
				])
			).stdout,
		).toContain("Linked project TPOPS to bb project proj_x (was proj_server)");
	});

	it("repeating the link succeeds, says so and announces nothing", async () => {
		const cli = withProject();

		await link(cli);
		const again = await cli.run([
			"project",
			"link",
			"--project",
			"TPOPS",
			"--bb-project",
			"proj_server",
		]);

		expect(again.exitCode).toBe(0);
		expect(again.stdout).toContain("already linked to bb project proj_server");
		expect(cli.changes).toHaveLength(1);
	});

	it("refuses an unknown project", async () => {
		const cli = withProject();
		const result = await cli.json([
			"project",
			"link",
			"--project",
			"NOPE",
			"--bb-project",
			"proj_server",
		]);

		expect(result.body).toMatchObject({
			ok: false,
			error: { code: "project_not_found" },
		});
	});

	it("refuses something that is not a bb project id", async () => {
		const cli = withProject();
		const result = await cli.json([
			"project",
			"link",
			"--project",
			"TPOPS",
			"--bb-project",
			"personal",
		]);

		expect(result.body).toMatchObject({
			ok: false,
			error: { code: "invalid_bb_project" },
		});
		expect(cli.store.getProject(cli.project.id)?.bbProjectId).toBe(
			"proj_personal",
		);
		expect(cli.changes).toHaveLength(0);
	});

	it("refuses while a task of the project is in a running stage", async () => {
		const cli = withProject();
		const task = cli.store.createTask({
			projectId: cli.project.id,
			title: "running",
		});

		cli.fake.enter(await ensureCoreTask(cli.engine, task.id), "building");
		const result = await link(cli);

		expect(result.body).toMatchObject({
			ok: false,
			error: {
				code: "project_busy",
				message: expect.stringContaining("TPOPS-1"),
			},
		});
		expect(cli.store.getProject(cli.project.id)?.bbProjectId).toBe(
			"proj_personal",
		);
		expect(cli.changes).toHaveLength(0);
	});

	it("refuses a bb project bb cannot read", async () => {
		const cli = withProject(machineWith({}));
		const result = await link(cli);

		expect(result.body).toMatchObject({
			ok: false,
			error: { code: "bb_project_unreadable" },
		});
	});

	it("warns when the machine of the project has no source in the new bb project", async () => {
		const cli = withProject(machineWith({ proj_server: ["host_laptop"] }));

		cli.store.updateSettings(cli.project.id, { machineId: "host_server" });
		const result = await link(cli);

		expect(result.body.changed).toBe(true);
		expect(result.body.warning).toContain("host_server");
		expect(result.body.warning).toContain("project link");
	});
});

describe("settings set --machine", () => {
	const setMachine = (cli: ReturnType<typeof withProject>) =>
		cli.json([
			"settings",
			"set",
			"--project",
			"TPOPS",
			"--reset",
			"--machine",
			"host_server",
		]);

	it("refuses, and changes nothing, when the linked bb project has no source there", async () => {
		const cli = withProject(machineWith({ proj_personal: ["host_laptop"] }));
		const result = await cli.run([
			"settings",
			"set",
			"--project",
			"TPOPS",
			"--reset",
			"--machine",
			"host_server",
		]);

		expect(result.exitCode).not.toBe(0);
		expect(result.stderr).toContain("proj_personal");
		expect(result.stderr).toContain("Nothing was changed");
		expect(result.stderr).toContain("--force");
		expect(cli.changes).toHaveLength(0);
		expect(cli.store.getSettings(cli.project.id)?.machineId ?? null).not.toBe(
			"host_server",
		);
	});

	it("refuses when bb cannot say what the linked bb project has (it may be gone)", async () => {
		const cli = withProject(machineWith({}));
		const result = await cli.run([
			"settings",
			"set",
			"--project",
			"TPOPS",
			"--reset",
			"--machine",
			"host_server",
		]);

		expect(result.exitCode).not.toBe(0);
		expect(result.stderr).toContain("could not read the sources");
	});

	it("--force sets the machine anyway and still warns", async () => {
		const cli = withProject(machineWith({ proj_personal: ["host_laptop"] }));
		const result = await cli.json([
			"settings",
			"set",
			"--project",
			"TPOPS",
			"--reset",
			"--machine",
			"host_server",
			"--force",
		]);

		expect(result.body.settings.machineId).toBe("host_server");
		expect(result.body.warning).toContain("proj_personal");
		expect(result.body.warning).toContain(
			"bb gaffer-bb project link --project TPOPS",
		);
	});

	it("has no warning when the machine has a source", async () => {
		const cli = withProject(machineWith({ proj_personal: ["host_server"] }));

		expect((await setMachine(cli)).body.warning).toBeNull();
	});

	it("does not look at bb when the machine is not touched", async () => {
		const cli = withProject(machineWith({}));
		const result = await cli.json([
			"settings",
			"set",
			"--project",
			"TPOPS",
			"--reset",
			"--max-attempts",
			"3",
		]);

		expect(result.body.warning).toBeNull();
	});
});
