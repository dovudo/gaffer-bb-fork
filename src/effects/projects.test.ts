import { describe, expect, it } from "vitest";
import { openStore } from "../store/test-db.js";
import { storeProjects } from "./projects.js";

const signal = new AbortController().signal;

const setup = (bbProjectId?: string) => {
	const store = openStore();
	const project = store.createProject({
		prefix: "ABC",
		name: "Abc",
		...(bbProjectId ? { bbProjectId } : {}),
	});
	const task = store.createTask({ projectId: project.id, title: "one" });

	return { store, task };
};

describe("storeProjects", () => {
	it("asks bb for the linked project's path", async () => {
		const { store, task } = setup("bb1");
		const projects = storeProjects(store, async (id) => `/src/${id}`);

		expect(await projects.locate(task.id, signal)).toEqual({
			key: "ABC-1",
			prefix: "ABC",
			repoPath: "/src/bb1",
		});
	});

	it("returns no path without a linked project", async () => {
		const { store, task } = setup();
		const projects = storeProjects(store, async () => "/never");

		expect((await projects.locate(task.id, signal)).repoPath).toBeNull();
	});

	it("throws for an unknown task", async () => {
		const projects = storeProjects(openStore(), async () => null);

		await expect(projects.locate("gone", signal)).rejects.toThrow(
			"task gone not found",
		);
	});

	it("throws when the task's project is gone", async () => {
		const { store, task } = setup();
		const projects = storeProjects(
			{ getTaskById: store.getTaskById, getProject: () => undefined },
			async () => null,
		);

		await expect(projects.locate(task.id, signal)).rejects.toThrow(
			`project of task ${task.id} not found`,
		);
	});

	it("lists the hosts of the linked project's sources, none without a link", async () => {
		const linked = setup("bb1");
		const asked: string[] = [];
		const hosts = async (id: string) => {
			asked.push(id);

			return ["host-a", "host-b"];
		};
		const projects = storeProjects(linked.store, async () => null, hosts);

		expect(await projects.sourceHosts?.(linked.task.id, signal)).toEqual({
			prefix: "ABC",
			bbProjectId: "bb1",
			hostIds: ["host-a", "host-b"],
		});
		expect(asked).toEqual(["bb1"]);

		const bare = setup();
		const unlinked = storeProjects(bare.store, async () => null, hosts);

		expect(await unlinked.sourceHosts?.(bare.task.id, signal)).toEqual({
			prefix: "ABC",
			bbProjectId: null,
			hostIds: [],
		});
		expect(asked).toEqual(["bb1"]);
	});

	it("has no sourceHosts without a host lookup", () => {
		expect(
			storeProjects(openStore(), async () => null).sourceHosts,
		).toBeUndefined();
	});
});
