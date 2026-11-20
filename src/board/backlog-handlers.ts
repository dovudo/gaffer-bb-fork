import type { BacklogReviewService } from "../backlog-review/index.js";
import type { BoardPorts } from "./types.js";

const need = (ports: BoardPorts): BacklogReviewService => {
	if (!ports.backlogReview) {
		throw new Error("Gaffer: проверка бэклога недоступна");
	}

	return ports.backlogReview;
};

export const backlogHandlers = (ports: BoardPorts) => ({
	backlogReview: async () => need(ports).card(),
	backlogReviewRun: async () => need(ports).runNow(),
	backlogReviewClose: async (input: { taskIds: string[] }) =>
		need(ports).close(input.taskIds),
	backlogReviewKeep: async (input: { taskIds: string[] }) => ({
		kept: need(ports).keep(input.taskIds),
	}),
});
