import { openStore } from "../store/test-db.js";

// An in-memory store with one project and a way to make tasks.
export const contractWorld = () => {
	const store = openStore();
	const project = store.createProject({ prefix: "ABC", name: "Demo" });
	const task = (title = "task") =>
		store.createTask({ projectId: project.id, title });

	return { store, task };
};
