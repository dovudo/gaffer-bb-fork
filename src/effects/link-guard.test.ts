import { describe, expect, it, vi } from "vitest";
import { fakeAgentPorts } from "../../test/fakes/agent-ports.js";
import { fakeContext } from "../../test/fakes/context.js";
import { fakeSettings } from "../../test/fakes/ports.js";
import { type BoardData, StageName } from "../flow/index.js";
import {
	newRecord,
	PlanStatus,
	readRecord,
	writeRecord,
} from "../plan/index.js";
import { buildEffect } from "./build.js";
import { claimEffect } from "./claim.js";
import { linkProblem } from "./link-guard.js";
import { planEffect } from "./plan.js";
import { storeProjects } from "./projects.js";
import { workdirEffect } from "./workdir.js";

const SERVER = "host_server";

// Ports of a project that runs on SERVER whose linked bb project has sources on `hostIds`.
const onServer = (hostIds: string[] | Error) => {
	const setup = fakeAgentPorts();
	const lookup = vi.fn(async () => {
		if (hostIds instanceof Error) {
			throw hostIds;
		}

		return hostIds;
	});

	setup.ports.settings = () => ({ ...fakeSettings, machineId: SERVER });
	setup.ports.projects = storeProjects(
		setup.store,
		async () => "/repo",
		lookup,
	);

	return { ...setup, lookup };
};

const data = (taskId: string): BoardData => ({
	taskId,
	worktreePath: "/work/abc-1",
	branch: "abc-1",
});

describe("linkProblem", () => {
	it("names the project, the machine, the bb project and the project link command", async () => {
		const setup = onServer(["host_laptop"]);
		const problem = await linkProblem(
			setup.ports,
			fakeContext(data(setup.task.id)),
			{ ...fakeSettings, machineId: SERVER },
		);

		expect(problem).toBe(
			`project ABC runs on machine ${SERVER}, but its linked bb project bb-project-1 has no source on that machine, so no agent can start there. Link the project to a bb project that has a source on ${SERVER}: bb gaffer-bb project link --project ABC --bb-project <proj_id>`,
		);
	});

	it("passes when the linked bb project has a source on the machine", async () => {
		const setup = onServer(["host_laptop", SERVER]);

		expect(
			await linkProblem(setup.ports, fakeContext(data(setup.task.id)), {
				...fakeSettings,
				machineId: SERVER,
			}),
		).toBeNull();
	});

	it("does not ask bb for a project that runs on this machine", async () => {
		const setup = onServer([]);

		expect(
			await linkProblem(setup.ports, fakeContext(data(setup.task.id)), {
				...fakeSettings,
				machineId: null,
			}),
		).toBeNull();
		expect(setup.lookup).not.toHaveBeenCalled();
	});

	it("is off when the host lookup is not wired", async () => {
		const setup = fakeAgentPorts();

		expect(
			await linkProblem(setup.ports, fakeContext(data(setup.task.id)), {
				...fakeSettings,
				machineId: SERVER,
			}),
		).toBeNull();
	});

	it("says so when the project has no bb project at all", async () => {
		const setup = onServer([]);

		setup.ports.projects = storeProjects(
			{
				getTaskById: setup.store.getTaskById,
				getProject: () => ({ ...setup.project, bbProjectId: null }),
			},
			async () => null,
			setup.lookup,
		);

		expect(
			await linkProblem(setup.ports, fakeContext(data(setup.task.id)), {
				...fakeSettings,
				machineId: SERVER,
			}),
		).toContain("not linked to a bb project");
	});

	it("reports an unreadable bb project as a reason, not an exception", async () => {
		const setup = onServer(new Error("HTTP 404"));
		const problem = await linkProblem(
			setup.ports,
			fakeContext(data(setup.task.id)),
			{ ...fakeSettings, machineId: SERVER },
		);

		expect(problem).toContain("HTTP 404");
		expect(problem).toContain(SERVER);
	});
});

describe("launches behind the guard", () => {
	it("claim parks the task before touching git", async () => {
		const setup = onServer([]);
		const result = await claimEffect(setup.ports, {
			next: StageName.Building,
		}).run(fakeContext({ taskId: setup.task.id }));
		const next = result.data?.({ taskId: setup.task.id });

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(next?.reason).toContain("bb gaffer-bb project link --project ABC");
		expect(setup.git.ensureWorktree).not.toHaveBeenCalled();
		expect(setup.comments.join("\n")).toContain("project link");
	});

	it("claim goes on when the machine has a source", async () => {
		const setup = onServer([SERVER]);
		const result = await claimEffect(setup.ports, {
			next: StageName.Building,
		}).run(fakeContext({ taskId: setup.task.id }));

		expect(result.goto).toBe(StageName.Building);
		expect(setup.git.ensureWorktree).toHaveBeenCalled();
	});

	it("workdir parks the task before making the directory", async () => {
		const setup = onServer([]);
		const run = vi.fn();

		setup.ports.git.run = run;

		const result = await workdirEffect(setup.ports, { next: "working" }).run(
			fakeContext({ taskId: setup.task.id }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.({ taskId: setup.task.id }).reason).toContain(
			"project link",
		);
		expect(run).not.toHaveBeenCalled();
	});

	it("build parks the task and spawns no agent", async () => {
		const setup = onServer([]);
		const result = await buildEffect(setup.ports, {
			finished: StageName.Verifying,
		}).run(fakeContext(data(setup.task.id)));

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(result.data?.(data(setup.task.id)).reason).toContain(
			"build: could not spawn the agent: project ABC runs on machine",
		);
		expect(setup.spawned).toHaveLength(0);
	});

	it("the planner records the reason and parks the goal", async () => {
		const setup = onServer([]);

		writeRecord(setup.store, setup.task.id, newRecord("Do the thing", ""));

		const result = await planEffect(setup.ports, { review: "review" }).run(
			fakeContext({ taskId: setup.task.id }),
		);

		expect(result.goto).toBe(StageName.NeedsHuman);
		expect(readRecord(setup.store, setup.task.id)).toMatchObject({
			status: PlanStatus.Failed,
			error: expect.stringContaining("project link"),
		});
		expect(setup.spawned).toHaveLength(0);
	});
});
