import type { BbPluginApi } from "@get-bb/plugin-sdk";
import {
	BRIEF_TOOL,
	type BrieferDeps,
	brief,
	createBriefer,
	submitBrief,
} from "../briefer/index.js";
import type { Store } from "../store/index.js";

const text = (body: string, isError = false) => ({
	content: [{ type: "text" as const, text: body }],
	isError,
});

// The briefer (ADR 0069): its tool, registered for the plugin and granted by `configure` (agent-config.ts) only
// to a thread seeded as a briefer; the tool itself refuses every thread that is not writing a running brief.
// Returns the runner the projection pass drives.
export const brieferWiring = (
	bb: BbPluginApi,
	store: Store,
	deps: Omit<BrieferDeps, "store">,
) => {
	bb.agents.registerTool({
		name: BRIEF_TOOL,
		description:
			"Hand over the decision card for the task you are briefing: goal, what happened, the one question, 2-3 options with the stage action and the agent's message each, the recommendation. It is checked at once; if it is refused, the answer lists what to fix.",
		instructions: `Use ${BRIEF_TOOL} exactly once to hand over the brief; chat text is not read.`,
		parameters: brief,
		execute: async (params, context) => {
			const handed = submitBrief(store, context.threadId, params);

			return text(handed.text, !handed.ok);
		},
	});

	return createBriefer({ ...deps, store });
};
