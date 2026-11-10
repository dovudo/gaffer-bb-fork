import type { Project } from "../store/index.js";
import {
	type ManageDeps,
	ManageRefusal,
	type ProjectChange,
	refuse,
} from "./types.js";

const MAX_NAME = 100;

// Renames the project; the key prefix and the bb project stay as they are.
export const renameProject = (
	deps: ManageDeps,
	project: Project,
	name: string,
): ProjectChange => {
	const next = name.trim();

	if (next === "" || next.length > MAX_NAME) {
		return refuse(
			ManageRefusal.BadName,
			`the project name must be 1 to ${MAX_NAME} characters`,
		);
	}

	if (next === project.name) {
		return { ok: true, project, changed: false };
	}

	const renamed = deps.store.renameProject(project.id, next);

	return renamed
		? { ok: true, project: renamed, changed: true }
		: refuse(ManageRefusal.NotFound, `project ${project.prefix} is gone`);
};
