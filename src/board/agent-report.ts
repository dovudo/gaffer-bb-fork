import type { TaskDetail } from "./schema-detail.js";
import type { BoardPorts } from "./types.js";

type Report = NonNullable<TaskDetail["review"]>["report"];

// The agent's last message in its build thread.
export const agentReport = async (
	ports: BoardPorts,
	threadId: string | undefined,
): Promise<Report> => {
	if (!threadId) {
		return {
			state: "unavailable",
			summary: "",
			json: null,
			error: "no agent thread",
		};
	}

	try {
		const summary = (await ports.threads.output(threadId))?.trim() ?? "";

		return summary
			? { state: "ok", summary, json: null, error: null }
			: { state: "empty", summary: "", json: null, error: null };
	} catch (error) {
		return {
			state: "unavailable",
			summary: "",
			json: null,
			error: error instanceof Error ? error.message : String(error),
		};
	}
};
