import { linkProject } from "../project-link/index.js";
import type { BoardPorts } from "./types.js";

// Throws `Gaffer: project <x> not found` and `Gaffer: <refusal>`; announces the change like other writes.
export const linkHandlers = (ports: BoardPorts) => ({
	projectLink: async (input: { tracker: string; bbProjectId: string }) => {
		const project =
			ports.store.getProject(input.tracker) ??
			ports.store.getProjectByPrefix(input.tracker);

		if (!project) {
			throw new Error(`Gaffer: project ${input.tracker} not found`);
		}

		const result = await linkProject(
			{
				store: ports.store,
				engine: ports.engine,
				...(ports.sourceHosts ? { sourceHosts: ports.sourceHosts } : {}),
			},
			project,
			input.bbProjectId,
		);

		if (!result.ok) {
			throw new Error(`Gaffer: ${result.message}`);
		}

		if (result.changed) {
			ports.changed();
		}

		return {
			bbProjectId: input.bbProjectId,
			changed: result.changed,
			warning: result.warning,
		};
	},
});
