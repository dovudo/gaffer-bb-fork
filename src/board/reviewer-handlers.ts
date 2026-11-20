import type { BoardPorts } from "./types.js";

const EMPTY = { down: [] };

// Without the service (tests, an old host) nobody is down and a probe does nothing.
export const reviewerHandlers = (ports: BoardPorts) => ({
	reviewers: async () => (ports.reviewers ? ports.reviewers.view() : EMPTY),
	reviewersProbe: async () =>
		ports.reviewers ? ports.reviewers.probe() : EMPTY,
	health: async () => {
		if (!ports.engineHealth) {
			throw new Error("Gaffer: engine health is not available");
		}

		return ports.engineHealth();
	},
});
