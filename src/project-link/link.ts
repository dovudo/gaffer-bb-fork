import { noSourceReason } from "../effects/index.js";
import type { Project } from "../store/index.js";
import { busyKeys } from "./busy.js";
import { type LinkDeps, LinkRefusal, type LinkResult } from "./types.js";

// What bb calls its project ids; anything else cannot be a bb project.
export const BB_PROJECT_ID = /^proj_[A-Za-z0-9_-]+$/;

const refuse = (code: LinkRefusal, message: string): LinkResult => ({
	ok: false,
	code,
	message,
});

const machineOf = (deps: LinkDeps, project: Project) => {
	try {
		return deps.store.getSettings(project.id).machineId;
	} catch {
		return null;
	}
};

const relink = (
	deps: LinkDeps,
	project: Project,
	bbProjectId: string,
	warning: string | null,
): LinkResult => {
	const updated = deps.store.setBbProjectId(project.id, bbProjectId);

	return updated
		? { ok: true, project: updated, changed: true, warning }
		: refuse(
				LinkRefusal.NotFound,
				`project ${project.prefix} no longer exists`,
			);
};

// Re-points the project at another bb project (ADR 0049). Refuses a malformed id, a bb project bb cannot
// read, and a project with tasks at work; a repeat of the current link changes nothing and succeeds.
export const linkProject = async (
	deps: LinkDeps,
	project: Project,
	bbProjectId: string,
): Promise<LinkResult> => {
	if (!BB_PROJECT_ID.test(bbProjectId)) {
		return refuse(
			LinkRefusal.BadId,
			`not a bb project id: ${bbProjectId} (expected proj_...)`,
		);
	}

	if (project.bbProjectId === bbProjectId) {
		return { ok: true, project, changed: false, warning: null };
	}

	let hostIds: string[] | null = null;

	if (deps.sourceHosts) {
		try {
			hostIds = await deps.sourceHosts(
				bbProjectId,
				AbortSignal.timeout(10_000),
			);
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error);

			return refuse(
				LinkRefusal.Unreadable,
				`bb project ${bbProjectId} could not be read: ${reason}`,
			);
		}
	}

	const machineId = machineOf(deps, project);
	const warning =
		hostIds && machineId && !hostIds.includes(machineId)
			? noSourceReason(project.prefix, machineId, bbProjectId)
			: null;
	const engine = deps.engine();

	if (!engine) {
		return deps.store.listTasks({ projectId: project.id }).length === 0
			? relink(deps, project, bbProjectId, warning)
			: refuse(
					LinkRefusal.EngineStarting,
					"the Gaffer engine is starting; retry in a few seconds",
				);
	}

	return engine.versions.serialize(project.id, async () => {
		const busy = await busyKeys(deps, engine, project.id);

		return busy.length > 0
			? refuse(
					LinkRefusal.Busy,
					`project ${project.prefix} has tasks at work: ${busy.join(", ")}. Stop them or wait until they finish, then link again`,
				)
			: relink(deps, project, bbProjectId, warning);
	});
};
