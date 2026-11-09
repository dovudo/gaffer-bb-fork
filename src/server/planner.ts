import type { BbPluginApi } from "@get-bb/plugin-sdk";
import type { Plans } from "../effects/index.js";
import { bbCatalog } from "../import/index.js";
import {
	PLANNER_PRESET,
	PLANNER_SETTINGS,
	PROPOSE_TOOL,
	plan,
	plannerMaxTasks,
	plannerModels,
	proposePlan,
} from "../plan/index.js";
import type { Store } from "../store/index.js";

const ROLE_KEY = "gafferRole";

// The plugin's skill for ordinary threads (skills/gaffer-bb); a planner needs none.
const SKILLS = ["gaffer-bb"];

const text = (body: string, isError = false) => ({
	content: [{ type: "text" as const, text: body }],
	isError,
});

// The planner side of bb (ADR 0042): its settings, and the plan tool that exists only in planner threads.
// The tool is registered for the plugin, but `configure` lists it only for a thread whose seeded metadata says
// it is a planner; the tool itself still refuses any thread that is not the one the goal waits on.
export const plannerWiring = (bb: BbPluginApi, store: Store): Plans => {
	const settings = bb.settings.define(PLANNER_SETTINGS);
	const plans: Plans = {
		models: async () => plannerModels((await settings.get()).plannerModels),
		catalog: bbCatalog(bb),
		maxTasks: async () =>
			plannerMaxTasks((await settings.get()).plannerMaxTasks),
	};

	bb.agents.registerTool({
		name: PROPOSE_TOOL,
		description:
			"Hand over the plan for the goal you are decomposing: a summary and a list of tasks with their dependencies. The plan is checked at once; if it is refused, the answer lists what to fix.",
		instructions: `Use ${PROPOSE_TOOL} exactly to hand over the plan; chat text is not read.`,
		parameters: plan,
		execute: async (params, context) => {
			const result = proposePlan(
				store,
				context.threadId,
				params,
				await plans.maxTasks(),
			);

			return result.ok
				? text(
						`Plan accepted: ${result.plan.tasks.length} tasks. A person reviews it now; stop.`,
					)
				: text(result.error, true);
		},
	});

	bb.agents.configure((context) =>
		context.pluginMetadata[ROLE_KEY] === PLANNER_PRESET
			? { tools: [PROPOSE_TOOL], skills: [] }
			: { tools: [], skills: SKILLS },
	);

	return plans;
};
