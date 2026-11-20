import { ThreadsMode } from "../settings/index.js";
import type { Ports } from "./ports.js";

// Whether a service thread of the task (AI review, evaluator, planner, investigator) starts hidden in bb: the
// project's `threads` setting is tidy, its default (ADR 0072). Settings that cannot be read count as the default.
export const serviceHidden = (
	ports: Pick<Ports, "settings">,
	taskId: string,
): boolean => {
	try {
		return ports.settings(taskId).threads === ThreadsMode.Tidy;
	} catch {
		return true;
	}
};
