import { busyKeys } from "../project-link/index.js";
import type { Project } from "../store/index.js";
import {
	type ManageDeps,
	ManageRefusal,
	type ProjectChange,
	refuse,
} from "./types.js";

const hasTasks = (deps: ManageDeps, project: Project) =>
	deps.store.listTasks({ projectId: project.id }).length > 0;

// Archives the project: hidden everywhere, new work refused, tasks kept (ADR 0058). Refused while a task is
// at work (the notion of `project link`), unless `force`; archiving twice changes nothing and succeeds.
export const archiveProject = async (
	deps: ManageDeps,
	project: Project,
	force: boolean,
): Promise<ProjectChange> => {
	if (project.archivedAt) {
		return { ok: true, project, changed: false };
	}

	const mark = () => {
		const archived = deps.store.setArchivedAt(
			project.id,
			new Date().toISOString(),
		);

		return archived
			? ({ ok: true, project: archived, changed: true } as const)
			: refuse(ManageRefusal.NotFound, `project ${project.prefix} is gone`);
	};
	const engine = deps.engine();

	if (force) {
		return mark();
	}

	if (!engine) {
		return hasTasks(deps, project)
			? refuse(
					ManageRefusal.EngineStarting,
					"the Gaffer engine is starting; retry in a few seconds",
				)
			: mark();
	}

	return engine.versions.serialize(project.id, async () => {
		const busy = await busyKeys(deps, engine, project.id);

		return busy.length > 0
			? refuse(
					ManageRefusal.Busy,
					`project ${project.prefix} has tasks at work: ${busy.join(", ")}. Stop them or wait until they finish, or archive anyway with --force`,
				)
			: mark();
	});
};

// Restores an archived project; a project that is not archived changes nothing.
export const unarchiveProject = (
	deps: ManageDeps,
	project: Project,
): ProjectChange => {
	if (!project.archivedAt) {
		return { ok: true, project, changed: false };
	}

	const restored = deps.store.setArchivedAt(project.id, null);

	return restored
		? { ok: true, project: restored, changed: true }
		: refuse(ManageRefusal.NotFound, `project ${project.prefix} is gone`);
};
