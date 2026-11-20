import { runsHermesFlow } from "../hermes/index.js";
import type { SyncService } from "../sync/index.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): SyncService => {
	if (!ports.sync) {
		throw new Error("Gaffer: синхронизация с Linear недоступна");
	}

	return ports.sync;
};

// The Inbox with the projects a suggestion can go to (open ones; the Hermes project takes only Hermes cards).
const inboxOf = async (ports: BoardPorts) => ({
	...(await need(ports).inbox()),
	projects: ports.store
		.listProjects()
		.filter(
			(project) =>
				project.archivedAt === null && !runsHermesFlow(ports.store, project.id),
		)
		.map((project) => ({
			id: project.id,
			prefix: project.prefix,
			name: project.name,
		})),
});

export const syncHandlers = (ports: BoardPorts) => ({
	inbox: async () => inboxOf(ports),
	inboxSync: async () => {
		await need(ports).run();

		return inboxOf(ports);
	},
	inboxAccept: async (input: {
		identifiers: string[];
		projectId: string | null;
	}) => need(ports).accept(input.identifiers, input.projectId),
	inboxAcceptStarted: async (input: { projectId: string | null }) =>
		need(ports).acceptStarted(input.projectId),
	inboxDismiss: async (input: { identifiers: string[] }) =>
		need(ports).dismiss(input.identifiers),
});
