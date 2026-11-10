import { describe, expect, it } from "vitest";
import { openStore } from "./test-db.js";

const setup = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });

	return { store, project };
};

describe("interview sessions in the store", () => {
	it("keeps a session and finds it by id and by thread", () => {
		const { store, project } = setup();

		store.createIntakeSession({
			id: "int_1",
			projectId: project.id,
			status: "interviewing",
			text: "do it",
		});
		store.patchIntakeSession("int_1", { threadId: "thr_1", asked: 2 });

		expect(store.getIntakeSession("int_1")).toMatchObject({
			projectId: project.id,
			threadId: "thr_1",
			asked: 2,
			pending: null,
			brief: null,
		});
		expect(store.getIntakeByThread("thr_1")?.id).toBe("int_1");
		expect(store.getIntakeByThread("thr_2")).toBeUndefined();
		expect(store.listIntakeSessions().map((row) => row.id)).toEqual(["int_1"]);
	});

	it("applies a guarded write only while the status is one of the allowed", () => {
		const { store, project } = setup();

		store.createIntakeSession({
			id: "int_1",
			projectId: project.id,
			status: "interviewing",
			text: "x",
		});

		expect(
			store.patchIntakeSession("int_1", { status: "proposed" }, [
				"interviewing",
			]),
		).toBe(true);
		expect(
			store.patchIntakeSession("int_1", { status: "approved" }, [
				"interviewing",
			]),
		).toBe(false);
		expect(store.getIntakeSession("int_1")?.status).toBe("proposed");
	});

	it("clears a column with null and leaves the others alone", () => {
		const { store, project } = setup();

		store.createIntakeSession({
			id: "int_1",
			projectId: project.id,
			status: "interviewing",
			text: "x",
		});
		store.patchIntakeSession("int_1", { pending: "{}", error: "e" });
		store.patchIntakeSession("int_1", { pending: null });

		expect(store.getIntakeSession("int_1")).toMatchObject({
			pending: null,
			error: "e",
		});
	});

	it("gives one thread to one session and goes with its project", () => {
		const { store, project } = setup();

		for (const id of ["int_1", "int_2"]) {
			store.createIntakeSession({
				id,
				projectId: project.id,
				status: "interviewing",
				text: "x",
			});
		}

		store.patchIntakeSession("int_1", { threadId: "thr_1" });

		expect(() =>
			store.patchIntakeSession("int_2", { threadId: "thr_1" }),
		).toThrow();

		store.deleteProject(project.id);

		expect(store.listIntakeSessions()).toEqual([]);
	});
});
