import type { BbPluginApi } from "@get-bb/plugin-sdk";
import { submitVerdict, VERDICT_TOOL, verdict } from "../evaluator/index.js";
import type { Store } from "../store/index.js";

const text = (body: string, isError = false) => ({
	content: [{ type: "text" as const, text: body }],
	isError,
});

// The evaluator's tool (ADR 0052). Registered for the plugin; `configure` (agent-config.ts) lists it only for a
// thread whose seeded metadata says it is an evaluator, and the tool itself refuses every thread that is not the
// one the task is waiting on. The effect reads what the tool stored and applies it.
export const evaluatorWiring = (
	bb: BbPluginApi,
	store: Store,
	now: () => number = Date.now,
) => {
	bb.agents.registerTool({
		name: VERDICT_TOOL,
		description:
			"Report your verdict on the task: the status and evidence of every criterion, then done, continue, wait or owner. The report is checked at once; if it is refused, the answer lists what to fix.",
		instructions: `Use ${VERDICT_TOOL} exactly to report; chat text is not read.`,
		parameters: verdict,
		execute: async (params, context) => {
			const result = submitVerdict(store, context.threadId, params, now());

			return result.ok
				? text("Verdict recorded. The task moves on; stop.")
				: text(result.error, true);
		},
	});
};
