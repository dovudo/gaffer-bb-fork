import type { Project } from "../store/index.js";
import {
	type ManageDeps,
	ManageRefusal,
	type Refused,
	refuse,
} from "./types.js";

export type ProjectDeleted = { ok: true } | Refused;

// Deletes an archived project that has no task at all. Only Gaffer's own rows go (settings, flow versions,
// labels); the bb project is never touched.
export const deleteProject = (
	deps: ManageDeps,
	project: Project,
): ProjectDeleted => {
	if (!project.archivedAt) {
		return refuse(
			ManageRefusal.NotArchived,
			`project ${project.prefix} is not archived; archive it first`,
		);
	}

	const count = deps.store.listTasks({ projectId: project.id }).length;

	if (count > 0) {
		return refuse(
			ManageRefusal.HasTasks,
			`project ${project.prefix} still has ${count} task${count === 1 ? "" : "s"}; only a project with no tasks can be deleted`,
		);
	}

	return deps.store.deleteProject(project.id)
		? { ok: true }
		: refuse(ManageRefusal.NotFound, `project ${project.prefix} is gone`);
};
