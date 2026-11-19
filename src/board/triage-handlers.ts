import { ProposalStatus } from "../store/index.js";
import type { TriageService } from "../triage/index.js";
import { acceptProposal, dismissProposal, proposalView } from "./proposal.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): TriageService => {
	if (!ports.triage) {
		throw new Error("Gaffer: triage of unfinished work is unavailable");
	}

	return ports.triage;
};

export const triageHandlers = (ports: BoardPorts) => ({
	triagePreview: async () => need(ports).preview(),
	triageStart: async () => {
		const started = await need(ports).start();

		ports.changed();

		return started;
	},
	// The run as saved, each proposal with the status it has now.
	triageRun: async () => {
		const run = await need(ports).last();

		if (!run) {
			return null;
		}

		const status = new Map(
			ports.store
				.listRunProposals(run.runId)
				.map((row) => [row.id, row.status] as const),
		);

		return {
			...run,
			proposals: run.proposals.map((item) => ({
				...item,
				status: status.get(item.proposalId) ?? ProposalStatus.Pending,
			})),
		};
	},
	proposalGet: async (input: { key: string }) => proposalView(ports, input.key),
	proposalAccept: async (input: { key: string; brief?: unknown }) =>
		acceptProposal(ports, input.key, input.brief),
	proposalDismiss: async (input: { key: string }) =>
		dismissProposal(ports, input.key),
});
