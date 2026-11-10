import { BB_PROJECT_ID } from "../project-link/index.js";
import {
	archiveProject,
	createProject,
	deleteProject,
	type ManageDeps,
	renameProject,
	unarchiveProject,
} from "../project-manage/index.js";
import { bbProjectLister } from "./bb-projects.js";
import type { BoardPorts } from "./types.js";

const refusal = (message: string) => new Error(`Gaffer: ${message}`);

// The RPCs that manage projects (ADR 0058). Refusals throw `Gaffer: <reason>`; writes announce the change.
export const projectHandlers = (ports: BoardPorts) => {
	const deps = (): ManageDeps => ({
		store: ports.store,
		engine: ports.engine,
	});
	const find = (address: string) =>
		ports.store.getProject(address) ??
		ports.store.getProjectByPrefix(address) ??
		(() => {
			throw refusal(`project ${address} not found`);
		})();
	const listBb = bbProjectLister(ports);

	return {
		bbProjects: async () => listBb(),
		projectCreate: async (input: {
			name: string;
			prefix?: string | undefined;
			bbProjectId: string;
		}) => {
			if (!BB_PROJECT_ID.test(input.bbProjectId)) {
				throw refusal(
					`not a bb project id: ${input.bbProjectId} (expected proj_...)`,
				);
			}

			if (ports.sourceHosts) {
				await ports
					.sourceHosts(input.bbProjectId, AbortSignal.timeout(10_000))
					.catch((error: unknown) => {
						throw refusal(
							`bb project ${input.bbProjectId} could not be read: ${error instanceof Error ? error.message : String(error)}`,
						);
					});
			}

			const result = createProject(deps(), input);

			if (!result.ok) {
				throw refusal(result.message);
			}

			ports.changed();

			return {
				id: result.project.id,
				prefix: result.project.prefix,
				name: result.project.name,
			};
		},
		projectArchive: async (input: {
			tracker: string;
			archived: boolean;
			force?: boolean | undefined;
		}) => {
			const project = find(input.tracker);
			const result = input.archived
				? await archiveProject(deps(), project, input.force === true)
				: unarchiveProject(deps(), project);

			if (!result.ok) {
				throw refusal(result.message);
			}

			if (result.changed) {
				ports.changed();
			}

			return { changed: result.changed };
		},
		projectRename: async (input: { tracker: string; name: string }) => {
			const result = renameProject(deps(), find(input.tracker), input.name);

			if (!result.ok) {
				throw refusal(result.message);
			}

			if (result.changed) {
				ports.changed();
			}

			return { changed: result.changed, name: result.project.name };
		},
		projectDelete: async (input: { tracker: string }) => {
			const project = find(input.tracker);
			const result = deleteProject(deps(), project);

			if (!result.ok) {
				throw refusal(result.message);
			}

			ports.changed();

			return { deleted: project.prefix };
		},
	};
};
